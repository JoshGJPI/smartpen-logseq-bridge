<!--
  StrokeCanvas.svelte - The Editor: the canvas, its mouse handling and the
  wiring of its bars. The top row is EditorToolbar (selection actions, the
  More ▾ / right-click menu, page tools), the bottom EditorViewBar (view
  controls, Pages ▾); keys are lib/editor-keys.js; save-later edits go through
  stores/editor-edits.js onto the one undo stack (stores/edit-history.js).
-->
<script>
  import { debug } from '$lib/debug.js';
  import { onMount, onDestroy, tick } from 'svelte';
  import { strokes, strokeCount, pages, batchMode } from '$stores';
  import { selectedIndices, selectedStrokes, clearSelection, selectionCount, selectFromBox } from '$stores';
  import { deletedIndices, pendingChanges } from '$stores';
  import { plural } from '$lib/plural.js';
  import { pastedStrokes, pastedSelection, pastedCount, duplicateStrokes, movePastedStrokes, clearPastedStrokes, deleteSelectedPasted, selectPastedStroke, clearPastedSelection } from '$stores';
  import { canvasZoom, setCanvasZoom, log, penConnected } from '$stores';
  import { pagePositions, useCustomPositions, setPagePosition, clearPagePositions } from '$stores';
  import { pageScales, setPageScale, getPageScale, resetAllPageScales, hasScaledPages } from '$stores';
  import { deselectIndices } from '$stores/selection.js';
  import { detectDecorativeIndices } from '$lib/stroke-filter.js';
  import { pageTranscriptionsArray } from '$stores';
  import { savedPages } from '$stores';
  import { bookAliases } from '$stores';
  import { formatBookName, filterTranscriptionProperties } from '$utils/formatting.js';
  import { openTranscriptSearch } from '$stores';
  import { isTypingTarget, modalOpen } from '$lib/left-panel.js';
  import { hasSelection } from '$stores/selection.js';
  import { pageNameNow } from '$stores/book-aliases.js';
  import { sketchProfile, sketchStrokeCount } from '$stores';
  import { collectVisibleTranscriptions, findPageKey } from '$lib/canvas-text-view.js';
  import { contextInk } from '$stores/context-ink.js';
  import { canvasPageOrder } from '$stores/timeline.js';
  import { pageOrientations } from '$stores/orientation.js';
  import { selectionPageIds as pageIdsOfSelection, shownPageIds as pageIdsShown, singlePageTarget, pageIdFromCanvasKey } from '$lib/canvas-page-targets.js';
  import { pagesToLogseqMarkdown, textToTranscriptLines, reviewLinesForCopy } from '$lib/viewer/transcript-markdown.js';
  import { getCachedPage } from '$lib/viewer/page-cache.js';
  import {
    pointEditMode,
    pointEditStrokes,
    selectedPoints,
    selectedPointCount,
    strayPointKeys,
    strayPoints,
    selectPoint,
    selectPoints,
    clearPointSelection,
    deleteSelectedPoints,
    togglePointEditMode,
    exitPointEditMode,
    MAX_POINT_EDIT_STROKES
  } from '$stores/point-edit.js';
  import PointEditPanel from './PointEditPanel.svelte';
  import EditorToolbar from './EditorToolbar.svelte';
  import EditorViewBar from './EditorViewBar.svelte';
  import { openMakeSketchFromSelection } from '$stores/sketch-lines.js';
  import { openRelinkSelection } from '$stores/relink.js';
  import { shownPages } from '$stores/canvas-pages.js';
  import { deleteSelection, setSelectionPressure, setSelectionNotText, moveSelectionToVolume } from '$stores/editor-edits.js';
  import { undoEdit, redoEdit, lastEdit } from '$stores/edit-history.js';
  import { requestSaveDialog } from '$stores/editor-actions.js';
  import { toast } from '$stores/toast.js';
  import { editorKeyAction, editorHint } from '$lib/editor-keys.js';
  import CanvasSearch from './CanvasSearch.svelte';
  import EditorEmptyState from './EditorEmptyState.svelte';
  import { editorActionsHost } from '$stores/editor-actions.js';
  import CreatePageDialog from '../dialog/CreatePageDialog.svelte';
  import ExportSvgDialog from '../dialog/ExportSvgDialog.svelte';
  import RetimeDialog from './RetimeDialog.svelte';
  
  let canvasElement;
  let containerElement;
  let renderer = null;
  
  // Decorative detection state
  let isDetecting = false;

  // Text view toggle state
  let showTextView = false;

  // Copy-transcript state (text view). `textPageOverlays` positions a small
  // "Copy" button over each page that actually rendered text, recomputed on
  // every paint so it tracks pan/zoom/layout.
  let textPageOverlays = [];
  let isCopyingTranscript = false;
  let copiedPageKey = null;
  let copiedResetTimer = null;

  // The pages shown (the On canvas tab's ticks and Pages ▾, v4.0.0: one store).
  $: selectedPages = $shownPages;
  
  // Visible strokes based on page selection (empty set = show all)
  // Also track mapping from visible index to full stroke array index
  let visibleStrokes = [];
  let visibleToFullIndexMap = [];
  
  $: {
    // Always filter by selectedPages - if all are selected, all strokes show
    // If none are selected, no strokes show
    visibleStrokes = [];
    visibleToFullIndexMap = [];
    $strokes.forEach((stroke, fullIndex) => {
      const pageInfo = stroke.pageInfo || {};
      const pageKey = `S${pageInfo.section || 0}/O${pageInfo.owner || 0}/B${pageInfo.book || 0}/P${pageInfo.page || 0}`;
      if (selectedPages.has(pageKey)) {
        visibleStrokes.push(stroke);
        visibleToFullIndexMap.push(fullIndex);
      }
    });
  }

  // Context ink for the pages currently shown. Filtered by the SAME page
  // selection as real strokes — otherwise hiding a page with the filter would
  // leave its grey ghost behind. No index map: context ink is never selected,
  // deleted or saved, so nothing needs a position into it.
  $: visibleContextInk = $contextInk.length === 0 ? [] : $contextInk.filter(stroke => {
    const pageInfo = stroke.pageInfo || {};
    const pageKey = `S${pageInfo.section || 0}/O${pageInfo.owner || 0}/B${pageInfo.book || 0}/P${pageInfo.page || 0}`;
    return selectedPages.has(pageKey);
  });

  // Page order is layout, so a change has to re-run the bounds pass.
  $: if (renderer && $canvasPageOrder) {
    renderer.setPageOrder($canvasPageOrder);
    renderStrokes(true);
  }

  // Context ink arrives and leaves in whole pages (a range load, a page unload,
  // Clear), and it feeds the bounds pass, so a change in how much there is needs
  // a full reset. Compared as counts rather than by identity because
  // `visibleContextInk` is a fresh array on every page-filter change, which
  // already has its own render path.
  let lastContextInkSignature = '0:0';
  $: if (renderer) {
    const contextSignature = `${$contextInk.length}:${visibleContextInk.length}`;
    if (contextSignature !== lastContextInkSignature) {
      lastContextInkSignature = contextSignature;
      renderStrokes(true);
    }
  }

  // Track previous stroke count for auto-fit
  let previousStrokeCount = 0;
  // Whether the strokes store had anything in it on the last render pass — used
  // to detect the canvas being emptied (Clear), which needs a layout reset.
  let hadCanvasStrokes = false;
  // Set to true once setLiveWritingView() has been called for the current live session.
  // Reset to false when the pen disconnects so the next session gets the initial zoom.
  let liveWritingViewSet = false;
  
  // Track previous batch mode state for transition detection
  let wasBatchMode = false;
  
  // Panning state
  let isPanning = false;
  let panStartX = 0;
  let panStartY = 0;
  let didPan = false; // Track if we actually panned (to distinguish from click)
  
  // Box selection state
  let isBoxSelecting = false;
  let boxSelectPending = false; // Waiting to see if drag exceeds threshold
  let didBoxSelect = false; // Track if we completed a box selection (to prevent click handler)
  let boxStartX = 0;
  let boxStartY = 0;
  let boxCurrentX = 0;
  let boxCurrentY = 0;
  let dragThreshold = 5; // pixels before activating box selection
  
  // Page dragging state
  let isDraggingPage = false;
  let draggedPageKey = null;
  let pageDragStartX = 0;
  let pageDragStartY = 0;
  let pageOriginalNcodeX = 0; // Store original Ncode position at drag start
  let pageOriginalNcodeY = 0; // Store original Ncode position at drag start
  
  // Page resize state
  let isResizingPage = false;
  let resizePageKey = null;
  let resizeCorner = null;
  let resizeStartX = 0;
  let resizeStartY = 0;
  let resizeOriginalBounds = null;
  let resizeOriginalScale = 1.0;
  let resizePreviewScale = 1.0;
  let resizeOriginalOffset = null; // Store original Ncode offset
  
  // Pasted stroke dragging state
  let isDraggingPasted = false;
  let pastedDragStartX = 0;
  let pastedDragStartY = 0;
  
  // Create page dialog state
  let showCreatePageDialog = false;
  let showRetimeDialog = false;
  
  // Import renderer dynamically to avoid SSR issues
  onMount(async () => {
    const { CanvasRenderer } = await import('$lib/canvas-renderer.js');
    renderer = new CanvasRenderer(canvasElement);

    // Initial render: the shown pages live in a store (stores/canvas-pages.js),
    // already filled when strokes were loaded before the canvas mounted.
    await tick();
    renderStrokes(true);
    if (visibleStrokes.length > 0) {
      previousStrokeCount = visibleStrokes.length; // avoid a redundant auto-fit
      setTimeout(() => fitContent(), 100);
    }

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      if (renderer) {
        renderer.resize();
        renderStrokes();
      }
    });
    resizeObserver.observe(containerElement);
    
    // Keyboard shortcuts (lib/editor-keys.js says what a key means here).
    const handleKeyDown = (e) => {
      const action = editorKeyAction(e, {
        modal: modalOpen(),
        typing: isTypingTarget(e.target),
        pointEditMode: $pointEditMode,
        selectedPointCount: $selectedPointCount,
        toastUndo: !!$toast?.undo
      });
      if (action && runKey(action)) e.preventDefault();
    };
    
    window.addEventListener('keydown', handleKeyDown);
    
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      if (rafId) cancelAnimationFrame(rafId);
    };
  });
  
  // Explicitly handle batch mode transitions
  // This ensures canvas updates when batch mode ends, even if Svelte's reactivity has timing issues
  $: {
    const batchModeJustEnded = wasBatchMode && !$batchMode;
    wasBatchMode = $batchMode;
    
    if (batchModeJustEnded && renderer && visibleStrokes.length > 0) {
      debug('🎨 Batch mode ended - forcing canvas update with', visibleStrokes.length, 'strokes');
      // Schedule the update to happen after this reactive block completes
      setTimeout(() => {
        renderStrokes(true);
        fitContent();
        previousStrokeCount = visibleStrokes.length;
      }, 50);
    }
  }
  
  // Re-render when strokes change and auto-fit if new strokes added
  // Skip updates when in batch mode (during offline import)
  $: if (renderer && visibleStrokes && !$batchMode) {
    const currentCount = visibleStrokes.length;
    const strokesAdded = currentCount > previousStrokeCount;

    // Canvas emptied (Clear button, or every stroke removed). Only a full-reset
    // render recomputes page layout, so without this the renderer kept the
    // cleared pages' offsets AND previousStrokeCount stayed high — so the next
    // import, if it brought fewer strokes than were cleared, didn't count as
    // "strokes added" and never got a layout pass: its page rendered with no
    // offset of its own, piled at the origin with anything else loaded after,
    // until the user hit Reset Layout. Reset the tracking state here so a
    // post-clear import is treated as a first load again.
    const canvasEmptied = hadCanvasStrokes && $strokeCount === 0;
    hadCanvasStrokes = $strokeCount > 0;

    if (canvasEmptied) {
      previousStrokeCount = 0;
      // A fresh canvas deserves a fresh writing view on the next live stroke.
      liveWritingViewSet = false;
      renderStrokes(true);
    } else if (strokesAdded) {
      debug('📊 Strokes changed:', previousStrokeCount, '->', currentCount);
      // Full reset when new strokes added
      renderStrokes(true);

      if ($penConnected) {
        // Live writing: set a comfortable writing zoom once on the first stroke,
        // then leave the view alone so it doesn't jump while the user writes.
        if (!liveWritingViewSet) {
          setTimeout(() => {
            const newZoom = renderer.setLiveWritingView();
            renderStrokes();
            if (newZoom) setCanvasZoom(newZoom);
            liveWritingViewSet = true;
          }, 100);
        }
      } else {
        // Offline import / manual load: auto-fit to show all content on first load only.
        if (previousStrokeCount === 0) {
          setTimeout(() => {
            fitContent();
          }, 100);
        }
      }

      previousStrokeCount = currentCount;
    }
  }

  // Reset liveWritingViewSet when pen disconnects so the next session starts fresh
  $: if (!$penConnected) {
    liveWritingViewSet = false;
  }
  
  // Re-render when selection changes (don't reset bounds)
  $: if (renderer && $selectedIndices !== undefined) {
    renderStrokes(false);
  }
  
  // Re-render when deleted indices change
  $: if (renderer && $deletedIndices !== undefined) {
    renderStrokes(false);
  }
  
  // Re-render when pasted strokes change
  $: if (renderer && $pastedStrokes !== undefined && !$batchMode) {
    renderStrokes(false);
  }
  
  // Re-render when pasted selection changes
  $: if (renderer && $pastedSelection !== undefined) {
    renderStrokes(false);
  }
  
  // Track previous page selection for change detection
  let previousPageSelection = null;
  
  // Re-render when page filter changes (not on initial load)
  $: {
    const currentSelection = selectedPages.size > 0 ? Array.from(selectedPages).sort().join(',') : '';
    if (renderer && previousPageSelection !== null && currentSelection !== previousPageSelection && !$batchMode) {
      debug('📄 Page filter changed, re-rendering', visibleStrokes.length, 'strokes');
      // Update renderer with visible page keys
      renderer.setVisiblePageKeys(selectedPages);
      // Use false to avoid recalculating bounds/zoom - just redraw with current view
      renderStrokes(false);
    }
    previousPageSelection = currentSelection;
  }
  
  // Update renderer with pending changes when they change
  $: if (renderer && $pendingChanges) {
    renderer.setPendingChanges($pendingChanges);
    // Re-render to update page labels (without resetting view)
    renderStrokes(false);
  }
  
  // Update renderer zoom when store changes and re-render
  $: if (renderer && $canvasZoom) {
    const changed = renderer.setZoom($canvasZoom);
    if (changed) {
      renderStrokes(false);
    }
  }
  
  // Update renderer with page scales when they change
  $: if (renderer && $pageScales) {
    renderer.setPageScales($pageScales);
    renderStrokes(false);
  }

  // Push the sketch thickness profile into the renderer and repaint. Cached
  // per-stroke width arrays are tagged with the profile key, so they invalidate
  // themselves — dragging a slider restyles every sketch on the canvas live.
  $: if (renderer && $sketchProfile) {
    renderer.setSketchProfile($sketchProfile);
    renderStrokes(false);
  }


  /** The top row; its More ▾ menu also opens on right-click. */
  let toolbar;

  // Notebook names on the page labels ("JPI Dotted · Vol 2 · P12"), redrawn on a rename.
  $: if (renderer) {
    renderer.setPageNames($bookAliases);
    renderStrokes(false);
  }

  // An edit, undo or redo changed strokes (stores/edit-history.js). A volume
  // move changes which page a stroke is on, so it needs a layout pass and a
  // fit; a point edit's handles index points that may have moved.
  $: if (renderer && $lastEdit) onEdited($lastEdit);

  let seenEditTick = $lastEdit?.tick || 0;
  function onEdited(e) {
    if (e.tick <= seenEditTick) return;   // already drawn (or from before this canvas mounted)
    seenEditTick = e.tick;
    if (e.direction !== 'do' && $pointEditMode) clearPointSelection();
    if (e.kind === 'volume') {
      previousStrokeCount = 0;   // treat the new page group as a first load
      renderStrokes(true);
      fitContent();
    } else {
      renderStrokes(true);
    }
  }

  /** Every selection action, from the toolbar, its menu and the keys. */
  function handleAction(id, arg) {
    switch (id) {
      case 'delete':
        if ($pastedSelection.size > 0) handleDeletePasted();
        deleteSelection();
        break;
      case 'duplicate': handleDuplicate(); break;
      case 'set-time': if ($selectionCount > 0) showRetimeDialog = true; break;
      case 'volume': moveSelectionToVolume(arg); break;
      case 'make-sketch': openMakeSketchFromSelection(); break;
      case 'relink': openRelinkSelection(); break;
      case 'not-text-on': setSelectionNotText(true); break;
      case 'not-text-off': setSelectionNotText(false); break;
      case 'pressure': setSelectionPressure(!!arg); break;
      case 'point-edit': handleTogglePointEdit(); break;
      case 'decorative': handleDeselectDecorative(); break;
      case 'save-copies': showCreatePageDialog = true; break;
      case 'delete-copies': handleDeletePasted(); break;
      case 'discard-copies': {
        const count = $pastedCount;
        clearPastedStrokes();
        log(`Discarded ${count} ${count === 1 ? 'copy' : 'copies'}`, 'info');
        break;
      }
      default: break;
    }
  }

  /** A key's action (lib/editor-keys.js). true when it did something. */
  function runKey(action) {
    switch (action) {
      case 'find': canvasSearch?.focus(); return true;
      case 'find-all': openTranscriptSearch(); return true;
      case 'save': requestSaveDialog(); return true;
      case 'undo': return undoEdit() || true;
      case 'redo': return redoEdit() || true;
      case 'points-deselect': clearPointSelection(); renderStrokes(false); return true;
      case 'points-exit': exitPointEditMode(); renderStrokes(false); return true;
      case 'points-delete': handleDeletePoints(); return true;
      case 'duplicate':
        if ($selectionCount === 0) return false;
        handleDuplicate();
        return true;
      case 'select-all':
        if (visibleStrokes.length === 0) return false;
        selectAllVisible();
        return true;
      case 'delete':
        if ($pastedSelection.size === 0 && $selectionCount === 0) return false;
        handleAction('delete');
        return true;
      case 'escape': return escapeStep();
      default: return false;
    }
  }

  /** Escape steps out one level: a drag, then copies, then the stroke selection. */
  function escapeStep() {
    if (isBoxSelecting || boxSelectPending) { cancelBoxSelect(); return true; }
    if (isResizingPage) { cancelPageResize(); return true; }
    if (isDraggingPage) { cancelPageDrag(); return true; }
    if ($pastedSelection.size > 0) { clearPastedSelection(); renderStrokes(false); return true; }
    if ($selectionCount > 0) { clearSelection(); return true; }
    return false;
  }

  /* ---------------------------------------------------------------
   *  Page orientation — show a page written sideways upright
   * --------------------------------------------------------------- */

  // The renderer turns each rotated page as part of its one per-page projection
  // (canvas-renderer.js pageProjection), so selection, lasso, point edit and
  // culling all see the page as drawn. A turn changes the page's layout box, so
  // it needs a full-reset render; the view itself stays where it is.
  $: applyPageRotations(renderer, $pageOrientations);

  /** A canvas page key as a page name for the log; the raw key when it doesn't parse (v3.32.0). */
  function canvasKeyName(key) {
    const id = pageIdFromCanvasKey(key);
    return id ? pageNameNow(...id.split('/')) : String(key);
  }

  function applyPageRotations(r, map) {
    if (!r) return;
    r.setPageRotations(map);
    if ($strokeCount > 0) renderStrokes(true);
  }

  // The page the toolbar's orientation control acts on: the selection's page
  // when every selected stroke is on one page, else the only page shown.
  // The Tags popover lists the same pages, as a list (lib/canvas-page-targets.js).
  $: selectionPageIds = $hasSelection ? pageIdsOfSelection($strokes, $selectedIndices) : [];
  $: shownPageIds = pageIdsShown(selectedPages, $pages);
  $: orientationTargetId = singlePageTarget(selectionPageIds, shownPageIds, selectionPageIds.length > 0);
  $: orientationTarget = orientationTargetId ? orientationTargetId.split('/') : [null, null];

  /* ---------------------------------------------------------------
   *  Point editing
   *
   *  A mode over the existing stroke selection: the selected strokes' individual
   *  captured points become clickable handles so a single bad sample (typically
   *  one at the Ncode origin, drawing a line out to the page corner) can be
   *  removed without discarding the stroke.
   * --------------------------------------------------------------- */

  function handleTogglePointEdit() {
    const result = togglePointEditMode();

    if (!result.ok) {
      if (result.reason === 'no-selection') {
        log('Select the stroke(s) you want to edit first', 'warning');
      } else if (result.reason === 'too-many') {
        log(
          `${result.count} strokes selected — point editing is limited to ${MAX_POINT_EDIT_STROKES}. ` +
          `Select a smaller area (every point of every selected stroke gets a handle).`,
          'warning'
        );
      }
      return;
    }

    if (result.entered) {
      const strays = $strayPoints.length;
      const note = strays > 0
        ? `${strays} suspect point${strays !== 1 ? 's' : ''} highlighted in amber`
        : 'no suspect points detected';
      log(`Point editing ${result.count} stroke${result.count !== 1 ? 's' : ''} — ${note}`, 'info');
    } else {
      log('Left point-edit mode', 'info');
    }

    // Handles appear/disappear; nothing else schedules this repaint.
    renderStrokes(false);
  }

  /** Delete the selected points (Del key). On the undo stack, with its toast. */
  function handleDeletePoints() {
    const result = deleteSelectedPoints();

    if (result.refused.length > 0) {
      log(
        `${result.refused.length} stroke(s) left untouched — fewer than 2 points would remain, ` +
        `leaving no line to draw. Snap the point to its neighbour, or delete the whole stroke.`,
        'warning'
      );
    }

    // Geometry changed, so page bounds and layout may have too — a stray point at
    // the origin stretches its page's bounding box all the way to the corner, and
    // removing it should snap the page back to the real content.
    renderStrokes(true);
  }

  /** Panel asked to jump to a point: centre it without changing zoom. */
  function handleFocusPoint(event) {
    const { strokeIndex, dot } = event.detail || {};
    if (!renderer || !dot) return;
    const stroke = $strokes[strokeIndex];
    renderer.centerOnPoint(dot, stroke?.pageInfo || null);
    renderStrokes(false);
  }

  // Repaint when the point selection or the detected strays change (the panel can
  // change both without touching the canvas).
  $: if (renderer && $pointEditMode && ($selectedPoints || $strayPointKeys)) {
    renderStrokes(false);
  }

  // Text view has no handles to click, and leaving the mode on would strand the
  // panel over a page of transcript text.
  $: if (showTextView && $pointEditMode) {
    exitPointEditMode();
  }

  // rAF-coalesced render scheduling.
  // The frequent call sites below (selection/zoom/pan/pendingChanges reactive
  // blocks, and every mousemove during a drag/pan) used to each trigger a full
  // synchronous repaint of all visible strokes. renderStrokes(false) now
  // collapses every request within a frame into a single paint, so a burst of
  // mousemoves or a cascade of reactive updates costs one redraw instead of N.
  //
  // Full-reset renders (new strokes, layout reset) run SYNCHRONOUSLY: they
  // recompute bounds/page layout that callers read immediately afterwards (e.g.
  // fitContent() → fitToContent() reads renderer.bounds), and they're
  // infrequent, so there's nothing to coalesce.
  let renderScheduled = false;
  let rafId = null;

  function renderStrokes(fullReset = false) {
    if (!renderer) return;
    if (fullReset) {
      // Supersede any pending coalesced redraw and render now.
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        renderScheduled = false;
      }
      renderStrokesNow(true);
      return;
    }
    if (renderScheduled) return;
    renderScheduled = true;
    rafId = requestAnimationFrame(() => {
      renderScheduled = false;
      rafId = null;
      renderStrokesNow(false);
    });
  }

  function renderStrokesNow(fullReset = false) {
    if (!renderer) return;

    if (fullReset) {
      renderer.clear(true);
      // Pre-calculate bounds for consistent coordinate transformation
      const allStrokes = visibleStrokes;
      // Context ink goes in as a second argument, not merged into the first:
      // it counts toward a page's BOUNDS (so a partially-loaded page keeps its
      // real size) but must not count toward its capture date, which is what
      // orders pages in date mode.
      renderer.calculateBounds(allStrokes, visibleContextInk);
      
      // Set visible page keys for border rendering
      renderer.setVisiblePageKeys(selectedPages);
      
      // Apply custom positions if enabled
      if ($useCustomPositions && Object.keys($pagePositions).length > 0) {
        renderer.applyCustomPositions($pagePositions);
      }
    } else {
      renderer.clearForRedraw();
    }
    
    // Draw page borders
    renderer.drawPageBorders();
    
    if (showTextView) {
      // Text view mode - render transcribed text inside page boundaries
      renderTranscribedText();
    } else {
      // Stroke view mode - render strokes
      // Context ink first, so live ink always sits on top of it — the point of
      // the halftone is that the loaded strokes read as the foreground.
      visibleContextInk.forEach(stroke => {
        renderer.drawContextStroke(stroke);
      });

      // Draw normal text strokes
      visibleStrokes.forEach((stroke, index) => {
        const fullIndex = visibleToFullIndexMap[index];
        const isSelected = $selectedIndices.has(fullIndex);
        const isDeleted = $deletedIndices.has(fullIndex);
        renderer.drawStroke(stroke, isSelected, false, isDeleted);
      });
      
      // Draw pasted strokes (on top of everything else)
      $pastedStrokes.forEach((stroke, index) => {
        const isSelected = $pastedSelection.has(index);
        renderer.drawPastedStroke(stroke, isSelected);
      });

      // Point-edit handles last of all, so they sit above the strokes they belong
      // to — including the stray line running off to the page corner, which would
      // otherwise cross over the very handle the user is trying to click.
      if ($pointEditMode && $pointEditStrokes.length > 0) {
        renderer.drawPointHandles($pointEditStrokes, $selectedPoints, $strayPointKeys);
      }
    }
  }
  
  // Mouse down - start potential pan, page drag, page resize, pasted stroke drag, or selection
  function handleMouseDown(event) {
    const rect = canvasElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    // Middle mouse button or Alt+left for panning
    if (event.button === 1 || (event.button === 0 && event.altKey)) {
      event.preventDefault();
      isPanning = true;
      didPan = false;
      panStartX = event.clientX;
      panStartY = event.clientY;
      canvasElement.style.cursor = 'grabbing';
      return;
    }

    // Point-edit mode: a click on a handle takes priority over every other
    // target (pasted strokes, page corners, page headers, stroke selection).
    // Those are all page- or stroke-level actions, and while the user is picking
    // individual points they are far more likely to hit one by accident than to
    // want it.
    if (event.button === 0 && $pointEditMode && renderer) {
      const hit = renderer.hitTestPointHandle(x, y, $pointEditStrokes);
      if (hit) {
        event.preventDefault();
        const mode = event.shiftKey ? 'remove' : (event.ctrlKey || event.metaKey) ? 'toggle' : 'replace';
        selectPoint(hit.strokeIndex, hit.pointIndex, mode);
        renderStrokes(false);
        // Suppress the click handler, which would otherwise re-run stroke
        // hit-testing for the same press.
        didBoxSelect = true;
        return;
      }
      // Missed every handle — fall through so a drag still box-selects points and
      // a bare click still clears the point selection (handleCanvasClick).
    }

    // Left button - check for pasted stroke click first (highest priority for selection/drag)
    if (event.button === 0 && !$pointEditMode && renderer && $pastedStrokes.length > 0) {
      const pastedIndex = renderer.hitTestPasted(x, y, $pastedStrokes);
      if (pastedIndex !== -1) {
        event.preventDefault();
        
        // Handle selection with modifiers
        if (event.ctrlKey || event.metaKey) {
          // Toggle selection
          selectPastedStroke(pastedIndex, true);
        } else if (event.shiftKey) {
          // Remove from selection
          pastedSelection.update(sel => {
            const newSel = new Set(sel);
            newSel.delete(pastedIndex);
            return newSel;
          });
        } else if (!$pastedSelection.has(pastedIndex)) {
          // Replace selection if this stroke isn't already selected
          pastedSelection.set(new Set([pastedIndex]));
        }
        // If already selected and no modifiers, keep selection for drag
        
        // Start drag if any pasted strokes are selected
        if ($pastedSelection.size > 0) {
          isDraggingPasted = true;
          pastedDragStartX = event.clientX;
          pastedDragStartY = event.clientY;
          canvasElement.style.cursor = 'move';
        }
        
        return;
      }
    }
    
    // Left button - check for corner handle (unless Ctrl/Shift held)
    if (event.button === 0 && !$pointEditMode && !event.ctrlKey && !event.metaKey && !event.shiftKey && renderer) {
      const cornerHit = renderer.hitTestCorner(x, y);
      if (cornerHit) {
        event.preventDefault();
        isResizingPage = true;
        resizePageKey = cornerHit.pageKey;
        resizeCorner = cornerHit.corner;
        resizeStartX = event.clientX;
        resizeStartY = event.clientY;
        resizeOriginalBounds = renderer.getPageBoundsScreen(resizePageKey);
        resizeOriginalScale = getPageScale(resizePageKey);
        resizePreviewScale = resizeOriginalScale;
        
        // Store original Ncode offset for anchor calculation
        const pageOffset = renderer.pageOffsets.get(resizePageKey);
        if (pageOffset) {
          // Check if custom position exists
          const customPos = $pagePositions[resizePageKey];
          if (customPos) {
            resizeOriginalOffset = { x: customPos.x, y: customPos.y };
          } else {
            resizeOriginalOffset = { x: pageOffset.offsetX, y: pageOffset.offsetY };
          }
        }
        
        canvasElement.style.cursor = cornerHit.cursor;
        return;
      }
    }
    
    // Left button - check for page header click (unless Ctrl/Shift held)
    if (event.button === 0 && !$pointEditMode && !event.ctrlKey && !event.metaKey && !event.shiftKey && renderer) {
      const pageKey = renderer.hitTestPageHeader(x, y);
      if (pageKey) {
        event.preventDefault();
        isDraggingPage = true;
        draggedPageKey = pageKey;
        pageDragStartX = event.clientX;
        pageDragStartY = event.clientY;
        
        // Store the ORIGINAL Ncode position at drag start
        const offset = renderer.pageOffsets.get(pageKey);
        if (offset) {
          // If page has custom position, use that; otherwise use current offset
          const customPos = $pagePositions[pageKey];
          if (customPos) {
            pageOriginalNcodeX = customPos.x;
            pageOriginalNcodeY = customPos.y;
          } else {
            pageOriginalNcodeX = offset.offsetX;
            pageOriginalNcodeY = offset.offsetY;
          }
        }
        
        canvasElement.style.cursor = 'grabbing';
        return;
      }
    }
    
    // Left button - start potential box selection or direct stroke selection
    if (event.button === 0) {
      event.preventDefault();
      const rect = canvasElement.getBoundingClientRect();
      boxStartX = event.clientX - rect.left;
      boxStartY = event.clientY - rect.top;
      boxCurrentX = boxStartX;
      boxCurrentY = boxStartY;
      
      // Check if clicking directly on a stroke for Ctrl/Shift
      // (not in point-edit mode: there the modifiers apply to points, and
      // changing the stroke selection would pull the handles out from under the
      // user mid-edit.)
      if (renderer && !$pointEditMode && (event.ctrlKey || event.metaKey || event.shiftKey)) {
        const visibleIndex = renderer.hitTest(boxStartX, boxStartY, visibleStrokes);
        if (visibleIndex !== -1) {
          applyStrokeClick(visibleToFullIndexMap[visibleIndex], event);
          boxStartX = 0;
          boxStartY = 0;
          return;
        }
      }
      
      // Otherwise, prepare for potential box selection
      boxSelectPending = true;
      isBoxSelecting = false;
    }
  }
  
  // Mouse move - page resize, page drag, pasted stroke drag, pan, or update box selection
  function handleMouseMove(event) {
    const rect = canvasElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    // Handle dragging pasted strokes
    if (isDraggingPasted && $pastedSelection.size > 0 && renderer) {
      const deltaX = event.clientX - pastedDragStartX;
      const deltaY = event.clientY - pastedDragStartY;
      
      // Convert screen delta to Ncode delta
      const ncodeDeltaX = deltaX / (renderer.scale * renderer.zoom);
      const ncodeDeltaY = deltaY / (renderer.scale * renderer.zoom);
      
      movePastedStrokes(ncodeDeltaX, ncodeDeltaY);
      
      pastedDragStartX = event.clientX;
      pastedDragStartY = event.clientY;
      
      renderStrokes(false);
      return;
    }
    
    // Handle page resizing
    if (isResizingPage && renderer && resizePageKey && resizeOriginalOffset) {
      const deltaX = event.clientX - resizeStartX;
      const deltaY = event.clientY - resizeStartY;
      
      // Calculate new scale based on corner and delta
      const newScale = calculateScaleFromDrag(
        resizeCorner,
        deltaX,
        deltaY,
        resizeOriginalBounds,
        resizeOriginalScale,
        event.shiftKey  // Maintain aspect ratio
      );
      
      // Calculate adjusted offset to keep top-left corner anchored
      // As scale changes, we need to adjust offset proportionally to keep
      // the top-left corner at the same screen position
      const scaleRatio = resizeOriginalScale / newScale;
      const adjustedOffset = {
        x: resizeOriginalOffset.x * scaleRatio,
        y: resizeOriginalOffset.y * scaleRatio
      };
      
      // Update preview with new scale and adjusted position
      resizePreviewScale = newScale;
      renderer.setTempPageScale(resizePageKey, newScale);
      
      // Apply temporary custom position for preview
      renderer.applyCustomPositions({
        ...$pagePositions,
        [resizePageKey]: adjustedOffset
      });
      
      renderStrokes();
      return;
    }
    
    // Handle page dragging
    if (isDraggingPage && renderer && draggedPageKey) {
      const deltaX = event.clientX - pageDragStartX;
      const deltaY = event.clientY - pageDragStartY;
      
      // Get current page scale to account for scaled coordinate space
      const pageScale = getPageScale(draggedPageKey);
      
      // Convert screen delta to Ncode delta (accounting for scale and page scale)
      const ncodeDeltaX = deltaX / (renderer.scale * pageScale * renderer.zoom);
      const ncodeDeltaY = deltaY / (renderer.scale * pageScale * renderer.zoom);
      
      // Calculate new position from ORIGINAL position + delta
      const newNcodeX = pageOriginalNcodeX + ncodeDeltaX;
      const newNcodeY = pageOriginalNcodeY + ncodeDeltaY;
      
      // Update page position in renderer for visual feedback
      renderer.applyCustomPositions({
        ...$pagePositions,
        [draggedPageKey]: {
          x: newNcodeX,
          y: newNcodeY
        }
      });
      renderStrokes();
      
      return;
    }
    
    if (isPanning && renderer) {
      const deltaX = event.clientX - panStartX;
      const deltaY = event.clientY - panStartY;
      
      if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
        didPan = true;
        renderer.pan(deltaX, deltaY);
        renderStrokes();
        panStartX = event.clientX;
        panStartY = event.clientY;
      }
      return;
    }
    
    // Update box selection if we're in selection mode or pending
    if (boxSelectPending || isBoxSelecting) {
      const rect = canvasElement.getBoundingClientRect();
      boxCurrentX = event.clientX - rect.left;
      boxCurrentY = event.clientY - rect.top;
      
      const dx = boxCurrentX - boxStartX;
      const dy = boxCurrentY - boxStartY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      // Activate box selection once drag exceeds threshold
      if (boxSelectPending && distance > dragThreshold) {
        isBoxSelecting = true;
        boxSelectPending = false;
        canvasElement.style.cursor = 'crosshair';
      }
      return;
    }
    
    // Point-edit mode: the only hover affordance that matters is "there is a
    // handle here". Page corners and headers aren't actionable in this mode, so
    // their cursors would be lying.
    if ($pointEditMode && !isPanning && !isBoxSelecting && !boxSelectPending && renderer) {
      const hit = renderer.hitTestPointHandle(x, y, $pointEditStrokes);
      canvasElement.style.cursor = hit ? 'pointer' : 'crosshair';
      return;
    }

    // Update cursor based on what's under the mouse (when not actively doing something)
    if (!isPanning && !isDraggingPage && !isResizingPage && !isBoxSelecting && !boxSelectPending && renderer) {
      // Check for corner handle hover first
      const cornerHit = renderer.hitTestCorner(x, y);
      if (cornerHit && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        canvasElement.style.cursor = cornerHit.cursor;
      } else {
        // Check for selected pasted stroke hover (show move cursor)
        const pastedIndex = renderer.hitTestPasted(x, y, $pastedStrokes);
        if (pastedIndex !== -1 && $pastedSelection.has(pastedIndex)) {
          canvasElement.style.cursor = 'move';
        } else {
          // Check if hovering over a page header (draggable area)
          const pageKey = renderer.hitTestPageHeader(x, y);
          if (pageKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
            canvasElement.style.cursor = 'grab';
          } else if (canvasElement.style.cursor === 'grab' || canvasElement.style.cursor === 'move' || canvasElement.style.cursor.includes('resize')) {
            // Reset if it was set to grab, move, or resize (don't override other cursors)
            canvasElement.style.cursor = 'default';
          }
        }
      }
    }
  }
  
  // Mouse up - end page resize, page drag, pasted stroke drag, pan, or complete box selection
  function handleMouseUp(event) {
    // Handle pasted stroke drag completion
    if (isDraggingPasted) {
      endPastedDrag();
      return;
    }
    
    // Handle page resize completion
    if (isResizingPage && resizePageKey && renderer && resizeOriginalOffset) {
      const deltaX = event.clientX - resizeStartX;
      const deltaY = event.clientY - resizeStartY;
      
      // Only commit if there was actual movement
      if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
        // Calculate final adjusted offset to keep top-left anchored
        const scaleRatio = resizeOriginalScale / resizePreviewScale;
        const adjustedOffset = {
          x: resizeOriginalOffset.x * scaleRatio,
          y: resizeOriginalOffset.y * scaleRatio
        };
        
        // Save both scale and adjusted position
        setPageScale(resizePageKey, resizePreviewScale);
        setPagePosition(resizePageKey, adjustedOffset.x, adjustedOffset.y);
        
        log(`Resized ${canvasKeyName(resizePageKey)} to ${Math.round(resizePreviewScale * 100)}%`, 'info');
      }
      
      endPageResize();
      renderStrokes(false);  // Redraw without resetting view
      return;
    }
    
    // Handle page drag completion
    if (isDraggingPage && draggedPageKey && renderer) {
      const deltaX = event.clientX - pageDragStartX;
      const deltaY = event.clientY - pageDragStartY;
      
      if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
        // Get current page scale to account for scaled coordinate space
        const pageScale = getPageScale(draggedPageKey);
        
        // Convert screen delta to Ncode delta (accounting for scale and page scale)
        const ncodeDeltaX = deltaX / (renderer.scale * pageScale * renderer.zoom);
        const ncodeDeltaY = deltaY / (renderer.scale * pageScale * renderer.zoom);
        
        // Save final position = original + delta
        const newNcodeX = pageOriginalNcodeX + ncodeDeltaX;
        const newNcodeY = pageOriginalNcodeY + ncodeDeltaY;
        
        setPagePosition(draggedPageKey, newNcodeX, newNcodeY);
        log(`Moved ${canvasKeyName(draggedPageKey)} to a new position`, 'info');
      }

      endPageDrag();
      return;
    }

    if (isPanning) {
      isPanning = false;
      setCursor();
      return;
    }
    
    if (isBoxSelecting && renderer) {
      // Complete box selection
      const rect = {
        left: Math.min(boxStartX, boxCurrentX),
        top: Math.min(boxStartY, boxCurrentY),
        right: Math.max(boxStartX, boxCurrentX),
        bottom: Math.max(boxStartY, boxCurrentY)
      };

      // In point-edit mode the box selects POINTS, not strokes — the stroke
      // selection is the fixed scope of the edit and must not shift underfoot.
      if ($pointEditMode) {
        const hits = renderer.findPointHandlesInRect($pointEditStrokes, rect);
        const mode = (event.ctrlKey || event.metaKey) ? 'add' : event.shiftKey ? 'remove' : 'replace';
        if (hits.length > 0 || mode === 'replace') {
          selectPoints(hits, mode);
        }
        didBoxSelect = true;
        endBoxSelect();
        renderStrokes(false);
        return;
      }

      // Find regular strokes in box
      const visibleIndices = renderer.findStrokesInRect(visibleStrokes, rect);
      const fullIndices = visibleIndices.map(visIdx => visibleToFullIndexMap[visIdx]);
      
      // Find pasted strokes in box
      const pastedIndices = renderer.findPastedStrokesInRect($pastedStrokes, rect);
      
      // Determine selection mode
      const mode = (event.ctrlKey || event.metaKey) ? 'add' : event.shiftKey ? 'remove' : 'replace';
      
      // Handle regular strokes
      if (fullIndices.length > 0) {
        if (mode === 'replace') {
          selectFromBox(fullIndices, 'replace');
        } else if (mode === 'add') {
          selectFromBox(fullIndices, 'add');
        } else if (mode === 'remove') {
          deselectIndices(fullIndices);
        }
        didBoxSelect = true;
      } else if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
        // Empty box with no modifiers - clear regular selection
        clearSelection();
        didBoxSelect = true;
      }
      
      // Handle pasted strokes
      if (pastedIndices.length > 0) {
        if (mode === 'replace') {
          // Replace pasted selection
          pastedSelection.set(new Set(pastedIndices));
        } else if (mode === 'add') {
          // Add to pasted selection
          pastedSelection.update(sel => {
            const newSel = new Set(sel);
            pastedIndices.forEach(i => newSel.add(i));
            return newSel;
          });
        } else if (mode === 'remove') {
          // Remove from pasted selection
          pastedSelection.update(sel => {
            const newSel = new Set(sel);
            pastedIndices.forEach(i => newSel.delete(i));
            return newSel;
          });
        }
        didBoxSelect = true;
      } else if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
        // Empty box with no modifiers - clear pasted selection
        clearPastedSelection();
        didBoxSelect = true;
      }
      
      endBoxSelect();
      return;
    }
    
    // If we had a pending selection but didn't drag enough, treat as click
    if (boxSelectPending) {
      boxSelectPending = false;
      boxStartX = 0;
      boxStartY = 0;
      // Let the click handler deal with it
    }
  }
  
  // Mouse leave - cancel page resize, page drag, pasted stroke drag, pan, or box selection
  function handleMouseLeave() {
    if (isDraggingPasted) endPastedDrag();
    if (isResizingPage) cancelPageResize();
    if (isDraggingPage) cancelPageDrag();
    if (isPanning) {
      isPanning = false;
      setCursor();
    }
    if (isBoxSelecting || boxSelectPending) cancelBoxSelect();
  }

  /* ---------------------------------------------------------------
   *  Gesture teardown, shared by mouseup, mouseleave and Escape
   * --------------------------------------------------------------- */

  function setCursor(cursor = 'default') {
    if (canvasElement) canvasElement.style.cursor = cursor;
  }

  function endBoxSelect() {
    isBoxSelecting = false;
    boxSelectPending = false;
    boxStartX = 0;
    boxStartY = 0;
    boxCurrentX = 0;
    boxCurrentY = 0;
    setCursor();
  }

  /** Abandon a box selection without selecting anything. */
  function cancelBoxSelect() {
    endBoxSelect();
    didBoxSelect = false;
  }

  function endPastedDrag() {
    isDraggingPasted = false;
    pastedDragStartX = 0;
    pastedDragStartY = 0;
    setCursor();
  }

  function endPageResize() {
    isResizingPage = false;
    resizePageKey = null;
    resizeCorner = null;
    resizeOriginalOffset = null;
    renderer?.clearTempPageScale();
    setCursor();
  }

  /**
   * Abandon a page resize. The preview moved the page as well as scaling it, and
   * only a full-reset render re-applies the stored positions, so a plain redraw
   * would leave the page at the preview's anchored offset.
   */
  function cancelPageResize() {
    endPageResize();
    renderStrokes(true);
  }

  function endPageDrag() {
    isDraggingPage = false;
    draggedPageKey = null;
    pageOriginalNcodeX = 0;
    pageOriginalNcodeY = 0;
    setCursor();
  }

  /** Abandon a page drag: a full reset puts the page back where it was stored. */
  function cancelPageDrag() {
    endPageDrag();
    renderStrokes(true);
  }
  
  // Duplicate selected strokes (copy + paste in one action)
  function handleDuplicate() {
    if ($selectionCount === 0) return;
    
    // Calculate offset based on current view (slight offset from original)
    const offsetX = 50 / (renderer.scale * renderer.zoom);
    const offsetY = 50 / (renderer.scale * renderer.zoom);
    
    const count = duplicateStrokes($selectedStrokes, { x: offsetX, y: offsetY });
    log(`Made ${count} ${count === 1 ? 'copy' : 'copies'} (green): move them, then Save copies as page…`, 'success');
    
    // Auto-select the newly duplicated strokes
    const startIndex = $pastedStrokes.length - count;
    const newSelection = new Set();
    for (let i = startIndex; i < $pastedStrokes.length; i++) {
      newSelection.add(i);
    }
    pastedSelection.set(newSelection);
    
    // Clear original selection
    clearSelection();
    
    renderStrokes(false);
  }
  
  // Delete selected pasted strokes (Delete key and the toolbar's Delete)
  function handleDeletePasted() {
    if ($pastedSelection.size === 0) return;
    
    const count = deleteSelectedPasted();
    if (count > 0) {
      log(`Deleted ${count} ${count === 1 ? 'copy' : 'copies'}`, 'info');
      renderStrokes(false);
    }
  }
  
  // Canvas click - select stroke (only if we didn't pan or box select)
  // Helper to calculate scale from drag delta
  // Only handles SE (bottom-right) corner since top-left is anchor
  function calculateScaleFromDrag(corner, deltaX, deltaY, originalBounds, originalScale, maintainAspectRatio) {
    const { width, height } = originalBounds;
    
    // Calculate scale change based on drag distance
    let scaleChange = 0;
    
    if (maintainAspectRatio) {
      // Use diagonal distance for proportional scaling
      const diagonal = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      // SE corner: positive diagonal = grow
      const sign = (deltaX + deltaY) > 0 ? 1 : -1;
      scaleChange = (diagonal * sign) / Math.max(width, height);
    } else {
      // Free resize - use the larger dimension change
      const xChange = deltaX / width;
      const yChange = deltaY / height;
      // SE corner: both positive = grow
      scaleChange = Math.max(xChange, yChange);
    }
    
    const newScale = originalScale + scaleChange;
    
    // Clamp to reasonable range (25% to 500%)
    return Math.max(0.25, Math.min(5.0, newScale));
  }
  
  function handleCanvasClick(event) {
    if (didPan || didBoxSelect) {
      didPan = false;
      didBoxSelect = false;
      return;
    }

    if (!renderer) return;

    // Point-edit mode: handle clicks were consumed in mousedown, so reaching here
    // means the user clicked empty space — deselect points rather than changing
    // the stroke selection (which would swap out the strokes being edited).
    if ($pointEditMode) {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && $selectedPointCount > 0) {
        clearPointSelection();
        renderStrokes(false);
      }
      return;
    }


    const rect = canvasElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    const visibleIndex = renderer.hitTest(x, y, visibleStrokes);
    
    if (visibleIndex !== -1) {
      applyStrokeClick(visibleToFullIndexMap[visibleIndex], event);
    } else if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
      clearSelection();
    }
  }

  /** A click on a stroke (FULL index): Shift removes, Ctrl/Cmd toggles (as in point edit, v4.0.0), neither replaces. */
  function applyStrokeClick(fullIndex, event) {
    if (event.shiftKey) deselectIndices([fullIndex]);
    else if (event.ctrlKey || event.metaKey) selectFromBox([fullIndex], 'toggle');
    else selectFromBox([fullIndex], 'replace');
  }
  
  function handleWheel(event) {
    event.preventDefault();
    
    if (event.ctrlKey || event.metaKey) {
      // Zoom - 25% per scroll tick, centered on cursor position
      const delta = event.deltaY > 0 ? -0.25 : 0.25;
      const newZoom = $canvasZoom + delta;
      
      if (renderer) {
        // Get cursor position relative to canvas
        const rect = canvasElement.getBoundingClientRect();
        const cursorX = event.clientX - rect.left;
        const cursorY = event.clientY - rect.top;
        
        // Zoom toward cursor position
        renderer.setZoom(newZoom, { x: cursorX, y: cursorY });
        
        // Update store to keep in sync
        setCanvasZoom(newZoom);
        
        // Re-render with new zoom
        renderStrokes();
      }
    } else {
      // Pan with scroll wheel
      if (renderer) {
        renderer.pan(-event.deltaX, -event.deltaY);
        renderStrokes();
      }
    }
  }
  
  // Zoom controls
  function zoomIn() {
    setCanvasZoom($canvasZoom + 0.5);
  }
  
  function zoomOut() {
    setCanvasZoom($canvasZoom - 0.5);
  }
  
  function fitContent() {
    if (renderer) {
      const newZoom = renderer.fitToContent();
      renderStrokes();
      // Sync zoom back to store
      if (newZoom) {
        setCanvasZoom(newZoom);
      }
    }
  }
  
  function resetView() {
    setCanvasZoom(1);
    if (renderer) {
      renderer.resetView();
      renderStrokes();
    }
  }
  
  // Selection holds FULL indices; with a page hidden, 0..visible-1 would be the wrong strokes
  function selectAllVisible() {
    selectedIndices.set(new Set(visibleToFullIndexMap));
  }

  // Handle deselect decorative strokes
  async function handleDeselectDecorative() {
    isDetecting = true;
    try {
      if (visibleStrokes.length === 0) {
        log('No strokes available for detection', 'warning');
        return;
      }

      // Detect on the visible pages; indices come back visible, selection wants full
      const result = detectDecorativeIndices(visibleStrokes);

      if (result.indices.length === 0) {
        log('No decorative strokes detected', 'info');
        return;
      }

      // If nothing is currently selected, select all first (store writes are synchronous)
      if ($selectionCount === 0) selectAllVisible();

      // Deselect the detected indices
      deselectIndices(result.indices.map(i => visibleToFullIndexMap[i]));
      
      // Log the results
      log(`Deselected ${result.indices.length} decorative strokes (${result.stats.boxes} boxes, ${result.stats.underlines} underlines, ${result.stats.circles} circles)`, 'success');
      
    } catch (error) {
      log(`Failed to detect decorative strokes: ${error.message}`, 'error');
      debug('Decorative detection error:', error);
    } finally {
      isDetecting = false;
    }
  }
  
  /* Canvas search (panel header). Finds a page among those already loaded and
     pans to it — a navigation tool, distinct from the left panel's search over
     everything on disk. */
  let canvasSearch;

  /* The live search term, mirrored out of CanvasSearch so text view can mark it
     on the page. Empty unless the user is actually searching. */
  let canvasSearchTerm = '';

  // Repaint text view when the term changes, so highlights track typing.
  $: if (showTextView && canvasSearchTerm !== undefined) {
    renderStrokes(false);
  }

  /**
   * A page left the canvas. Page layout is only recomputed by a full-reset
   * render, so without this the remaining pages keep the offsets they had when
   * the removed page was still between them — the same stale-layout trap the
   * Clear button hit (see the July 2026 clear-canvas fixes).
   */
  function handlePageUnloaded() {
    previousStrokeCount = $strokeCount;
    if (!renderer) return;
    renderStrokes(true);
    setTimeout(() => fitContent(), 50);
  }

  // A page can leave from the On canvas tab too (v4.0.0), which has no line to
  // this component: re-lay out whenever the canvas holds fewer pages.
  let lastPageCount;
  $: if (renderer) {
    const n = $pages.size;
    if (lastPageCount !== undefined && n < lastPageCount && n > 0) handlePageUnloaded();
    lastPageCount = n;
  }

  /**
   * Jump to a page the search found. A page can be on the canvas but hidden by
   * the page filter, so reveal it first — otherwise the view pans to a page
   * that isn't drawn.
   */
  function handleSearchGoto(event) {
    const { pageKey, label } = event.detail;
    if (!renderer) return;

    if (!selectedPages.has(pageKey)) {
      shownPages.set(new Set([...selectedPages, pageKey]));
    }

    // The page needs a layout offset before it can be centred, and a page just
    // revealed does not have one until the next full render.
    renderStrokes(true);
    requestAnimationFrame(() => {
      if (renderer?.centerOnPage(pageKey)) {
        renderStrokes(false);
        log(`Jumped to ${label}`, 'info');
      } else {
        log(`Could not locate ${label} on the canvas`, 'warning');
      }
    });
  }

  function resetPageLayout() {
    clearPagePositions(); // Clear stored positions, not just disable
    if (renderer) {
      renderStrokes(true);
      setTimeout(() => fitContent(), 50);
    }
    log('Reset to automatic layout', 'info');
  }

  function resetPageSizes() {
    resetAllPageScales();
    if (renderer) {
      renderer.setPageScales({});
      renderStrokes(true);
      setTimeout(() => fitContent(), 50);
    }
    log('Reset all page sizes to 100%', 'info');
  }

  // Strokes | Text: text only when a shown page has a transcript.
  function setTextView(on) {
    if (!on) {
      showTextView = false;
      return;
    }
    
    // Check if any visible pages have transcription data
    const transcriptions = getVisibleTranscriptions();
    
    if (transcriptions.length === 0) {
      log('No transcription data available for selected pages. Transcribe strokes first or open pages that have a transcript.', 'warning');
      return;
    }
    
    // Show text view
    showTextView = true;
    log(`Displaying transcription text for ${transcriptions.length} page(s)`, 'info');
  }
  
  // Transcripts for the pages shown: an unsaved MyScript run, else the saved
  // page's text, ordered by book key then page (lib/canvas-text-view.js).
  function getVisibleTranscriptions() {
    return collectVisibleTranscriptions({
      selectedPages,
      pageTranscriptions: $pageTranscriptionsArray,
      savedPages: $savedPages
    });
  }
  
  // Render transcribed text on canvas within page boundaries
  function renderTranscribedText() {
    if (!renderer) return;

    const visibleTranscriptions = getVisibleTranscriptions();
    const overlays = [];

    debug('📝 Rendering transcribed text for', visibleTranscriptions.length, 'pages');

    visibleTranscriptions.forEach(pageData => {
      if (!pageData.text || !pageData.text.trim()) {
        debug('  ⚠️ No text for', pageData.pageKey);
        return;
      }
      
      // Filter out property lines before displaying
      const filteredText = filterTranscriptionProperties(pageData.text);
      
      if (!filteredText || !filteredText.trim()) {
        debug('  ⚠️ No text after filtering properties for', pageData.pageKey);
        return;
      }
      
      // A saved page's key (S0/O0/...) need not be the renderer's (the pen's
      // real section / owner), so find the renderer's page by book and page.
      const { book, page } = pageData.pageInfo;
      const matchingPageKey = findPageKey(renderer.pageOffsets.keys(), book, page);

      if (!matchingPageKey) {
        debug('  ❌ No matching page in renderer for B', book, 'P', page);
        return;
      }
      
      debug('  ✅ Rendering text for', matchingPageKey, '(', filteredText.length, 'chars )');

      // Render filtered text inside the page boundaries using the correct pageKey.
      // The canvas-search term is marked wherever it appears, so a text-view
      // search shows *where on the page* the hit is, not just which page.
      renderer.drawPageText(matchingPageKey, filteredText, canvasSearchTerm);

      // Place a copy button over this page (screen coords, so it follows pan/zoom)
      const rect = renderer.getPageBoundsScreen(matchingPageKey);
      if (rect) {
        overlays.push({
          key: matchingPageKey,
          entry: pageData,
          left: rect.left,
          top: rect.top,
          width: rect.width
        });
      }
    });

    textPageOverlays = overlays;
  }

  /**
   * Resolve a transcription entry to structured transcript lines for the
   * LogSeq-format copy. MyScript results already carry `lines`; saved pages are
   * metadata-only records, so read the PageDoc (cached, suffix-safe by pageId).
   * Falls back to parsing the rendered text if neither is available.
   */
  async function resolveTranscriptLines(entry) {
    // An unsaved run's task boxes are still in its text: read them as the save will.
    if (Array.isArray(entry.lines) && entry.lines.length > 0) return reviewLinesForCopy(entry.lines);

    try {
      const doc = await getCachedPage(entry.pageInfo.book, entry.pageId);
      const lines = doc && doc.transcript && doc.transcript.lines;
      if (Array.isArray(lines) && lines.length > 0) return lines;
    } catch (err) {
      debug('Could not read PageDoc transcript for copy:', err);
    }

    return textToTranscriptLines(filterTranscriptionProperties(entry.text));
  }

  /**
   * Copy one or more pages' transcripts to the clipboard as LogSeq-pasteable
   * outliner markdown (same format as Book View's Copy).
   */
  async function copyTranscripts(entries, overlayKey = null) {
    if (isCopyingTranscript) return;

    if (!entries || entries.length === 0) {
      log('No transcription data available to copy', 'warning');
      return;
    }

    isCopyingTranscript = true;
    try {
      const pageBlocks = [];
      for (const entry of entries) {
        const lines = await resolveTranscriptLines(entry);
        pageBlocks.push({
          label: `${formatBookName(entry.pageInfo.book, $bookAliases)} · P${entry.pageId}`,
          lines
        });
      }

      const md = pagesToLogseqMarkdown(pageBlocks);
      if (!md) {
        log('Nothing to copy — transcript is empty', 'warning');
        return;
      }

      await navigator.clipboard.writeText(md);

      const what = entries.length === 1
        ? `the transcript of ${pageNameNow(entries[0].pageInfo.book, entries[0].pageId)}`
        : `${entries.length} page transcripts`;
      log(`Copied ${what} to clipboard (LogSeq format)`, 'success');

      // Brief on-button confirmation
      copiedPageKey = overlayKey || 'all';
      if (copiedResetTimer) clearTimeout(copiedResetTimer);
      copiedResetTimer = setTimeout(() => { copiedPageKey = null; }, 1500);
    } catch (err) {
      log(`Failed to copy transcript: ${err.message}`, 'error');
    } finally {
      isCopyingTranscript = false;
    }
  }

  // Copies exactly what the canvas is showing: the pages whose text actually
  // rendered (an entry with no matching page in the renderer draws nothing).
  function copyAllVisibleTranscripts() {
    const rendered = textPageOverlays.map(o => o.entry);
    copyTranscripts(rendered.length > 0 ? rendered : getVisibleTranscriptions());
  }

  onDestroy(() => {
    if (copiedResetTimer) clearTimeout(copiedResetTimer);
  });

  // Drop the copy overlays when leaving text view
  $: if (!showTextView && textPageOverlays.length > 0) {
    textPageOverlays = [];
  }

  // Nothing loaded: the tool rows hide and EditorEmptyState says how to load (v3.14.0).
  $: canvasEmpty = $strokeCount === 0 && $pastedCount === 0;

  // Re-render when text view toggle changes
  $: if (renderer && showTextView !== undefined) {
    renderStrokes(false);
  }
</script>

<div class="canvas-panel panel">
  <div class="panel-header">
    <span class="header-title">Editor</span>

    <!-- Selection lives beside the count it changes. -->
    <div class="header-selection" role="group" aria-label="Selection">
      <button
        class="hdr-btn"
        on:click={selectAllVisible}
        disabled={visibleStrokes.length === 0}
        title={visibleStrokes.length > 0
          ? `Select all ${visibleStrokes.length} visible strokes (Ctrl+A)`
          : 'No strokes on the canvas'}
      >
        Select all
      </button>
      <button
        class="hdr-btn"
        on:click={() => clearSelection()}
        disabled={$selectionCount === 0}
        title={$selectionCount > 0 ? 'Clear the stroke selection (Esc)' : 'Nothing selected'}
      >
        Select none
      </button>

      <CanvasSearch
        bind:this={canvasSearch}
        bind:term={canvasSearchTerm}
        on:goto={handleSearchGoto}
      />
    </div>

    <span class="stroke-count">
      {#if $pastedCount > 0 && $pastedSelection.size > 0}
        <span class="pasted-indicator">{$pastedSelection.size} of {$pastedCount} copies selected</span> •
      {:else if $pastedCount > 0}
        <span class="pasted-indicator">{$pastedCount} {$pastedCount === 1 ? 'copy' : 'copies'}</span> •
      {/if}
      {#if $sketchStrokeCount > 0}
        <span class="sketch-indicator" title="Strokes drawn with pen pressure (Pressure ink)">{$sketchStrokeCount} with Pressure ink</span> •
      {/if}
      {#if $selectionCount > 0}
        <span class="selection-indicator">{$selectionCount} of {$strokeCount} selected</span>
      {:else if visibleStrokes.length < $strokeCount}
        {visibleStrokes.length} of {$strokeCount} strokes shown
      {:else}
        {$strokeCount} strokes
      {/if}
    </span>

    <!-- Undo, Redo, Transcribe, Save: ActionBar's row, moved here (v3.14.0). -->
    <div class="editor-actions" use:editorActionsHost></div>
  </div>

  <EditorToolbar
    bind:this={toolbar}
    hidden={canvasEmpty}
    onAction={handleAction}
    {isDetecting}
    {selectionPageIds}
    {shownPageIds}
    {orientationTarget}
    {visibleStrokes}
  />

  <div class="canvas-container" bind:this={containerElement}>
    <canvas
      bind:this={canvasElement}
      on:mousedown={handleMouseDown}
      on:mousemove={handleMouseMove}
      on:mouseup={handleMouseUp}
      on:mouseleave={handleMouseLeave}
      on:click={handleCanvasClick}
      on:wheel={handleWheel}
      on:contextmenu={(e) => toolbar?.openMenuAt(e)}
    ></canvas>

    {#if canvasEmpty}
      <EditorEmptyState />
    {/if}

    {#if $pointEditMode}
      <PointEditPanel on:focus={handleFocusPoint} on:edited={() => renderStrokes(true)} />
    {/if}

    <!-- Per-page copy buttons (text view only). Positioned in screen coords from
         the renderer, so they follow pan/zoom/page layout. -->
    {#each textPageOverlays as overlay (overlay.key)}
      <button
        class="page-copy-btn"
        class:copied={copiedPageKey === overlay.key}
        style="left: {overlay.left + overlay.width - 8}px; top: {overlay.top + 6}px;"
        on:click|stopPropagation={() => copyTranscripts([overlay.entry], overlay.key)}
        disabled={isCopyingTranscript}
        title={`Copy the transcript of ${pageNameNow(overlay.entry.pageInfo.book, overlay.entry.pageId)} as LogSeq markdown`}
      >
        {copiedPageKey === overlay.key ? 'Copied' : 'Copy'}
      </button>
    {/each}

    {#if isBoxSelecting}
      <div
        class="selection-box"
        style="
          left: {Math.min(boxStartX, boxCurrentX)}px;
          top: {Math.min(boxStartY, boxCurrentY)}px;
          width: {Math.abs(boxCurrentX - boxStartX)}px;
          height: {Math.abs(boxCurrentY - boxStartY)}px;
        "
      ></div>
    {/if}

    <!-- One line for the current mode (v4.0.0, lib/editor-keys.js editorHint). -->
    <div class="canvas-hint" class:empty-hide={canvasEmpty}>
      {editorHint({ pointEditMode: $pointEditMode, textView: showTextView, copies: $pastedCount > 0 })}
    </div>
  </div>

  <EditorViewBar
    hidden={canvasEmpty}
    zoom={$canvasZoom}
    {showTextView}
    hasStrokes={$strokeCount > 0}
    copyDisabled={isCopyingTranscript || textPageOverlays.length === 0}
    copyLabel={copiedPageKey === 'all' ? 'Copied' : 'Copy'}
    copyTitle={textPageOverlays.length > 1
      ? `Copy ${textPageOverlays.length} page transcripts as LogSeq markdown`
      : 'Copy the transcript as LogSeq markdown'}
    onZoomIn={zoomIn}
    onZoomOut={zoomOut}
    onFit={fitContent}
    onReset={resetView}
    onView={setTextView}
    onCopy={copyAllVisibleTranscripts}
    onResetLayout={resetPageLayout}
    onResetSizes={resetPageSizes}
  />

  <!-- Create Page Dialog -->
  <CreatePageDialog bind:isOpen={showCreatePageDialog} />

  <!-- Export SVG Dialog -->
  <ExportSvgDialog {renderer} />
  <!-- Times change, ids change; a full reset re-derives page order and day colours. -->
  <RetimeDialog bind:open={showRetimeDialog} on:applied={() => renderStrokes(true)} />
</div>

<style>
  .canvas-panel {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }

  /* Title + status only. The controls moved to their own full-width row below
     so they no longer compete with the status line for horizontal space. */
  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    flex-wrap: nowrap;
    padding-bottom: 6px;
  }

  .header-title {
    font-size: 1rem;
    font-weight: 600;
    color: var(--text-primary);
    flex-shrink: 0;
  }

  /* Selection controls, beside the title. `margin-right: auto` pushes the
     stroke count to the far right — the header is baseline-aligned, so these
     get their own alignment. */
  .header-selection {
    display: flex;
    gap: 4px;
    flex-shrink: 0;
    margin-right: auto;
    align-self: center;
  }

  .hdr-btn {
    padding: 4px 10px;
    font-size: 0.72rem;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--text-primary);
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s;
  }

  .hdr-btn:hover:not(:disabled) {
    background: var(--bg-tertiary);
    border-color: var(--accent);
  }

  .hdr-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .editor-actions { display: flex; align-items: center; align-self: center; margin-left: 12px; }
  .empty-hide { display: none !important; }

  .stroke-count {
    font-size: 0.85rem;
    color: var(--text-secondary);
    font-weight: normal;
    white-space: nowrap;
  }
  
  .selection-indicator {
    color: var(--accent);
    font-weight: 600;
  }
  
  .sketch-indicator {
    color: #7c5cff;
    font-weight: 600;
  }

  .pasted-indicator {
    color: #4ade80;
    font-weight: 600;
  }

  .canvas-container {
    flex: 1;
    background: white;
    border-radius: 8px;
    position: relative;
    min-height: 400px;
    overflow: hidden;
  }

  canvas {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    cursor: default;
  }
  
  .selection-box {
    position: absolute;
    border: 2px dashed var(--accent);
    background: rgba(233, 69, 96, 0.1);
    pointer-events: none;
    z-index: 10;
  }

  /* Per-page copy button in text view — sits in the page's top-right corner.
     Faint at rest so it doesn't compete with the transcript, solid on hover. */
  .page-copy-btn {
    position: absolute;
    transform: translateX(-100%);
    z-index: 11;
    padding: 3px 8px;
    font-size: 0.7rem;
    font-family: inherit;
    line-height: 1.4;
    border: 1px solid rgba(0, 0, 0, 0.15);
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.85);
    color: #333;
    cursor: pointer;
    opacity: 0.5;
    transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease;
    white-space: nowrap;
  }

  .canvas-container:hover .page-copy-btn {
    opacity: 0.85;
  }

  .page-copy-btn:hover:not(:disabled) {
    opacity: 1;
    background: var(--accent);
    color: white;
    border-color: var(--accent);
  }

  .page-copy-btn:disabled {
    cursor: default;
    opacity: 0.4;
  }

  .page-copy-btn.copied {
    opacity: 1;
    background: #16a34a;
    border-color: #16a34a;
    color: white;
  }

  .canvas-hint {
    position: absolute;
    bottom: 8px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 0.7rem;
    color: #000000;
    pointer-events: none;
    white-space: nowrap;
    opacity: 0.5;
  }

  /* No additional text view styles needed - rendering on canvas */
</style>
