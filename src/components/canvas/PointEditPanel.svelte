<!--
  PointEditPanel.svelte — the floating control panel for canvas point-edit mode.

  The canvas handles let the user pick a point spatially; this panel is the
  numeric half of the same job. A stray point is usually at the Ncode origin,
  which is off in the page's top-left corner and easy to miss at fit-to-page
  zoom — so the panel lists each suspect point with its coordinates and jumps
  the view to it on click.

  Snap (move the point onto its neighbour) is the default, loudest action: it fixes
  every origin dot, including a pen tap's, where deletion would leave one point
  and is refused. Delete stays as the quieter alternative.

  Edit actions live here rather than in the canvas header: they are modal
  (they only mean anything while point editing) and the header is already at its
  width limit.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { log } from '$stores';
  import {
    pointEditStrokes,
    pointEditPointCount,
    strayPoints,
    selectedPointCount,
    clearPointSelection,
    selectPoint,
    selectStrayPoints,
    deleteSelectedPoints,
    deleteStrayPoints,
    snapSelectedPoints,
    snapStrayPoints,
    exitPointEditMode
  } from '$stores/point-edit.js';
  import PointEditStrays from './PointEditStrays.svelte';

  const dispatch = createEventDispatcher();

  $: strokeCountLabel = `${$pointEditStrokes.length} stroke${$pointEditStrokes.length !== 1 ? 's' : ''}`;

  /** Select a listed stray and centre the view on it. */
  function focusStray(entry) {
    selectPoint(entry.strokeIndex, entry.pointIndex, 'replace');
    dispatch('focus', entry);
  }

  /**
   * Report the outcome of a removal. `refused` strokes are the ones that would
   * have been left with fewer than two points — nothing to draw — so they are
   * left alone and the user is pointed at whole-stroke deletion instead.
   */
  function report(result, what) {
    if (result.removedPoints === 0 && result.refused.length === 0) {
      log('No points removed', 'info');
      return;
    }

    if (result.removedPoints > 0) {
      const pts = `${result.removedPoints} point${result.removedPoints !== 1 ? 's' : ''}`;
      const strokesTouched = `${result.editedStrokes} stroke${result.editedStrokes !== 1 ? 's' : ''}`;
      log(`Deleted ${pts} from ${strokesTouched}${what ? ` (${what})` : ''} — save to write it to disk`, 'success');
    }

    if (result.refused.length > 0) {
      log(
        `${result.refused.length} stroke(s) left untouched — removing those points would leave fewer than 2, ` +
        `so there would be no line left. Use Snap to move the point onto its neighbour, or delete the whole stroke.`,
        'warning'
      );
    }

    dispatch('edited', result);
  }

  function handleDeleteSelected() {
    report(deleteSelectedPoints(), null);
  }

  function handleDeleteStrays() {
    report(deleteStrayPoints(), 'suspect points');
  }

  function reportSnap(result, what) {
    if (result.movedPoints === 0 && result.refused.length === 0) {
      log('No points snapped', 'info');
      return;
    }
    if (result.movedPoints > 0) {
      const pts = `${result.movedPoints} point${result.movedPoints !== 1 ? 's' : ''}`;
      const strokesTouched = `${result.editedStrokes} stroke${result.editedStrokes !== 1 ? 's' : ''}`;
      log(`Snapped ${pts} on ${strokesTouched}${what ? ` (${what})` : ''} to a neighbour — save to write it to disk`, 'success');
    }
    if (result.refused.length > 0) {
      log(`${result.refused.length} stroke(s) left untouched — every point was selected, so none was left to snap to`, 'warning');
    }
    dispatch('edited', result);
  }

  function handleSnapSelected() {
    reportSnap(snapSelectedPoints(), null);
  }

  function handleSnapStrays() {
    reportSnap(snapStrayPoints(), 'suspect points');
  }

  function handleSelectStrays() {
    const n = selectStrayPoints();
    log(`Selected ${n} suspect point${n !== 1 ? 's' : ''}`, 'info');
  }
</script>

<div class="point-panel">
  <div class="pp-header">
    <span class="pp-title">Edit points</span>
    <button class="pp-done" on:click={exitPointEditMode} title="Leave point editing (Esc)">Done</button>
  </div>

  <div class="pp-meta">
    {$pointEditPointCount} point{$pointEditPointCount !== 1 ? 's' : ''} · {strokeCountLabel}
  </div>

  {#if $strayPoints.length > 0}
    <PointEditStrays
      on:select={handleSelectStrays}
      on:snap={handleSnapStrays}
      on:delete={handleDeleteStrays}
      on:focus={(e) => focusStray(e.detail)}
    />
  {:else}
    <div class="pp-section pp-clean">No suspect points detected</div>
  {/if}

  <div class="pp-actions">
    <button
      class="pp-btn primary wide"
      on:click={handleSnapSelected}
      disabled={$selectedPointCount === 0}
      title={$selectedPointCount > 0 ? 'Move the selected points onto their nearest unselected neighbour' : 'Click a point handle to select it'}
    >
      Snap {$selectedPointCount > 0 ? `${$selectedPointCount} selected` : 'selected'}
    </button>
    <button
      class="pp-btn danger"
      on:click={handleDeleteSelected}
      disabled={$selectedPointCount === 0}
      title="Delete the selected points instead (Del)"
    >
      Delete {$selectedPointCount > 0 ? `${$selectedPointCount} selected` : 'selected'}
    </button>
    <button
      class="pp-btn"
      on:click={clearPointSelection}
      disabled={$selectedPointCount === 0}
      title="Clear the point selection"
    >
      Select none
    </button>
  </div>

  <div class="pp-hint">
    Click a handle to select · Ctrl+click toggles · drag a box to select many ·
    <strong>Del</strong> deletes · <strong>Esc</strong> leaves. Kept until Save · <strong>Ctrl Z</strong> undoes
  </div>
</div>

<style>
  /* Sits over the canvas, top-left, clear of the page labels drawn at the top of
     each page's border. Fixed width so the coordinate rows don't reflow as the
     stray list changes. */
  .point-panel {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 12;
    width: 268px;
    padding: 10px 12px;
    border: 1px solid rgba(0, 0, 0, 0.15);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.97);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
    font-size: 0.75rem;
    color: #1f2937;
  }

  .pp-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .pp-title {
    font-weight: 600;
    font-size: 0.8rem;
  }

  .pp-done {
    border: 1px solid #d1d5db;
    background: transparent;
    color: #374151;
    font-size: 0.75rem;
    line-height: 1;
    padding: 2px 4px;
    border-radius: 4px;
    cursor: pointer;
  }

  .pp-done:hover {
    background: #f3f4f6;
    color: #111827;
  }

  .pp-meta {
    margin-top: 2px;
    color: #6b7280;
  }

  .pp-section {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #e5e7eb;
  }

  .pp-clean {
    color: #6b7280;
  }


  .pp-actions {
    display: flex;
    gap: 6px;
    margin-top: 10px;
  }


  .pp-btn {
    padding: 4px 8px;
    border: 1px solid #d1d5db;
    border-radius: 5px;
    background: #f9fafb;
    color: #1f2937;
    font-family: inherit;
    font-size: 0.7rem;
    cursor: pointer;
    white-space: nowrap;
  }

  .pp-btn.wide {
    flex: 1;
  }

  .pp-btn:hover:not(:disabled) {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .pp-btn.primary {
    background: #16a34a;
    border-color: #16a34a;
    color: white;
    font-weight: 600;
  }

  .pp-btn.primary:hover:not(:disabled) {
    background: #15803d;
    border-color: #15803d;
  }

  .pp-btn.danger:hover:not(:disabled) {
    background: #e94560;
    border-color: #e94560;
    color: white;
  }

  .pp-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .pp-hint {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #e5e7eb;
    color: #6b7280;
    font-size: 0.68rem;
    line-height: 1.45;
  }
</style>