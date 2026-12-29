<!--
  TranscriptStrokePreview.svelte — read-only stroke render for the transcription
  editor modal.

  Purpose: confirm a transcribed line against the handwriting that produced it
  without closing the modal. The focused line's strokes are drawn in ink; the
  rest of the page is dimmed, and a band marks the line's Y range so a line with
  no stroke association is still locatable on the page.

  Stroke source, in order:
    1. the canvas (`strokes` store) — the page being transcribed is normally
       loaded there, and this is the copy the user is editing;
    2. the PageDoc on disk (via the reader's LRU page cache) — for a saved page opened
       from the Pages tab that isn't on the canvas.
  Both are normalised to the storage shape `{ id, points, sketch, lineId }` so
  the existing `page-svg` helpers render them unchanged.
-->
<script>
  import { onMount, tick } from 'svelte';
  import { NCODE_SCALE, computeStrokeBounds } from '$lib/viewer/page-svg.js';
  import { fromCanvasStroke, computeHighlightIds, bandFor } from '$lib/stroke-preview.js';
  import TranscriptPreviewToolbar from './TranscriptPreviewToolbar.svelte';
  import TranscriptPreviewPaper from './TranscriptPreviewPaper.svelte';
  import { getStrokesSnapshot } from '$stores/strokes.js';
  import { getCachedPage } from '$lib/viewer/page-cache.js';
  import { yBoundsToNcode } from '$lib/myscript-api.js';
  import { pageOrientations } from '$stores/orientation.js';
  import { canvasOrientations } from '$stores/canvas-orientations.js';
  import { rotationFor, rotateStoredPoints } from '$lib/page-orientation.js';

  /** Book key (string, may carry a volume suffix — e.g. "388v2"). */
  export let book;
  /** Unique-within-book page id, letter suffix included. */
  export let pageId;
  /** The line currently being edited, or null. Drives the highlight. */
  export let highlightLine = null;
  /**
   * Ncode Y this modal's incoming MyScript batch was anchored at, or null when
   * there isn't one (editing a saved transcript). Only lines carrying
   * `fromBatch` may use it — a line loaded from disk was measured against an
   * origin nothing records, so it falls back to the page.
   */
  export let batchOriginY = null;
  /** Bump to force a re-resolve (modal reopened). */
  export let reloadKey = 0;

  let rawStrokes = [];
  let loading = false;
  let error = '';
  let source = '';           // 'canvas' | 'disk' | ''
  let zoom = 1;
  let containerEl;
  let lastResolveKey = '';

  $: resolveKey = `${book}/${pageId}/${reloadKey}`;
  $: if (resolveKey !== lastResolveKey) {
    lastResolveKey = resolveKey;
    resolveStrokes(book, pageId, resolveKey);
  }

  // A page shown rotated is previewed upright, and everything below (bounds,
  // band, Y-overlap) works in that frame — the frame its transcription was sent
  // to MyScript in (ActionBar). The canvas copy is keyed by its integer page,
  // as the Editor does. Turned copies are made once per resolve or rotation
  // change, not per render.
  $: rotation = source === 'canvas' ? rotationFor($canvasOrientations, book, parseInt(String(pageId), 10)) : rotationFor($pageOrientations, book, pageId);
  $: previewStrokes = rotation
    ? rawStrokes.map((s) => ({ ...s, points: rotateStoredPoints(s.points, rotation) }))
    : rawStrokes;
  $: bounds = computeStrokeBounds(previewStrokes);
  $: if (baseWidth) fitToWidth();
  $: baseWidth = bounds ? (bounds.maxX - bounds.minX) * NCODE_SCALE : 0;
  $: baseHeight = bounds ? (bounds.maxY - bounds.minY) * NCODE_SCALE : 0;

  // A transcript line's yBounds are MyScript millimetres, not Ncode — the two
  // only look comparable. Everything below works in Ncode, so convert once here
  // and let both the highlight and the band read from it.
  //
  // Which origin to undo depends on the line: one from the batch being confirmed
  // was measured from that batch's top, which sits partway down the page when
  // only untranscribed strokes were sent. Anything else gets the page, which is
  // right for a whole-page transcription and the best guess otherwise.
  $: lineOrigin =
    highlightLine?.fromBatch && Number.isFinite(batchOriginY)
      ? batchOriginY
      : (bounds ? bounds.minY : null);
  $: lineNcodeY = lineOrigin === null ? null : yBoundsToNcode(highlightLine?.yBounds, lineOrigin);

  // Which strokes belong to the focused line. Prefer the explicit stroke→line
  // link; fall back to Y-overlap for freshly recognised lines that have no id
  // yet (the common case when confirming a new transcription).
  $: highlightIds = computeHighlightIds(previewStrokes, highlightLine, lineNcodeY);
  $: band = bandFor(lineNcodeY, bounds, baseHeight);

  // Recentre whenever the focused line moves.
  $: if (band) scrollBandIntoView(band);

  async function resolveStrokes(bookKey, id, key) {
    rawStrokes = [];
    error = '';
    source = '';
    if (bookKey == null || id == null) return;

    // 1. Canvas. Matched on the integer page number, which is what canvas
    //    strokes carry in pageInfo (the letter suffix is a file-level identity).
    const pageNum = parseInt(String(id), 10);
    const canvas = getStrokesSnapshot().filter(
      (s) => s.pageInfo?.book === bookKey && s.pageInfo?.page === pageNum && !s.deleted
    );
    if (canvas.length > 0) {
      rawStrokes = canvas.map(fromCanvasStroke).filter((s) => s.points.length > 1);
      source = 'canvas';
      await tick();
      fitToWidth();
      return;
    }

    // 2. Disk.
    loading = true;
    try {
      const doc = await getCachedPage(bookKey, id);
      if (lastResolveKey !== key) return; // a newer resolve superseded this one
      rawStrokes = (doc && doc.strokes) || [];
      source = rawStrokes.length > 0 ? 'disk' : '';
    } catch (err) {
      if (lastResolveKey === key) error = err?.message || String(err);
    } finally {
      if (lastResolveKey === key) {
        loading = false;
        await tick();
        fitToWidth();
      }
    }
  }

  onMount(() => {
    // The initial resolve may run before the pane has a measurable width.
    fitToWidth();
  });

  function fitToWidth() {
    if (!containerEl || !baseWidth) return;
    const avail = containerEl.clientWidth - 24;
    if (avail <= 0) return;
    zoom = Math.min(avail / baseWidth, 3);
  }

  function scrollBandIntoView(b) {
    if (!containerEl) return;
    const top = b.top * zoom;
    const height = b.height * zoom;
    const target = top + height / 2 - containerEl.clientHeight / 2;
    containerEl.scrollTo({ top: Math.max(target, 0), behavior: 'smooth' });
  }

  function zoomBy(factor) {
    zoom = Math.min(Math.max(zoom * factor, 0.1), 6);
  }
</script>

<svelte:window on:resize={fitToWidth} />

<div class="preview">
  <TranscriptPreviewToolbar {source} {zoom} on:zoom={(e) => zoomBy(e.detail)} on:fit={fitToWidth} />

  <div class="preview-scroll" bind:this={containerEl}>
    {#if loading}
      <div class="preview-empty">Loading strokes&hellip;</div>
    {:else if error}
      <div class="preview-empty error">Could not load strokes: {error}</div>
    {:else if !bounds}
      <div class="preview-empty">
        No strokes available for this page.
        <span class="hint">Open the page in the Editor to preview it here.</span>
      </div>
    {:else}
      <TranscriptPreviewPaper {baseWidth} {baseHeight} {zoom} {band} {previewStrokes} {bounds} {highlightIds} />
    {/if}
  </div>
</div>

<style>
  .preview {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    border-left: 1px solid var(--border);
    background: var(--bg-secondary);
  }

  .preview-scroll {
    flex: 1;
    overflow: auto;
    padding: 12px;
    display: flex;
    justify-content: center;
    align-items: flex-start;
  }

  .preview-empty {
    margin: auto;
    text-align: center;
    font-size: 0.8rem;
    color: var(--text-tertiary);
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 24px 16px;
  }

  .preview-empty.error { color: var(--error); }

  .preview-empty .hint {
    font-size: 12px;
    opacity: 0.8;
  }
</style>
