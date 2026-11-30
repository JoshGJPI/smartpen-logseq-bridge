<!--
  SketchActions.svelte — the bar below the Editor's canvas: one Pressure ink
  checkbox for the selected strokes (v3.32.0; ticking marks them, unticking
  unmarks them, indeterminate when mixed), then Pressure ink style… to tune
  how marked strokes are drawn (SketchStylePopover). Split out of StrokeCanvas
  (v3.20.0); `onChanged` asks the canvas to repaint, since $strokes changing
  does not by itself schedule one there.
-->
<script>
  import { strokes } from '$stores/strokes.js';
  import { selectedIndices, hasSelection } from '$stores/selection.js';
  import { tick } from 'svelte';
  import { log, sketchProfileSummary, markStrokesAsSketch, unmarkStrokesAsSketch, selectionCount } from '$stores';
  import SketchStylePopover from './SketchStylePopover.svelte';

  export let onChanged = () => {};

  // How many of the selected strokes are already flagged. Drives whether the
  // bar offers Mark, Unmark, or both for a mixed selection. Computed from
  // $strokes directly so it recomputes when the flags change, not just when the
  // selection does.
  $: selectedSketchCount = $hasSelection
    ? Array.from($selectedIndices).reduce((n, i) => n + ($strokes[i]?.sketch ? 1 : 0), 0)
    : 0;
  $: selectedPlainCount = $selectionCount - selectedSketchCount;
  $: allPressure = $hasSelection && selectedSketchCount > 0 && selectedPlainCount === 0;
  $: mixed = selectedSketchCount > 0 && selectedPlainCount > 0;

  let boxEl;

  // Ticking (also from indeterminate) marks, unticking unmarks. The box then
  // shows the strokes' state again, also when nothing changed.
  async function onToggle(event) {
    applySketchFlag(event.currentTarget.checked);
    await tick();
    if (boxEl) {
      boxEl.checked = allPressure;
      boxEl.indeterminate = mixed;
    }
  }

  /**
   * Flag or unflag the current selection as sketch strokes.
   * @param {boolean} sketch
   */
  function applySketchFlag(sketch) {
    const indices = $selectedIndices;
    if (!indices || indices.size === 0) return;

    const changed = sketch ? markStrokesAsSketch(indices) : unmarkStrokesAsSketch(indices);
    if (changed === 0) {
      log(`No change — ${$selectionCount} stroke${$selectionCount !== 1 ? 's' : ''} already ${sketch ? 'marked' : 'unmarked'}`, 'info');
      return;
    }

    const noun = `stroke${changed !== 1 ? 's' : ''}`;
    log(
      sketch
        ? `Marked ${changed} ${noun} as Pressure ink (${$sketchProfileSummary})`
        : `Cleared Pressure ink on ${changed} ${noun}: back to uniform width`,
      'success'
    );
    onChanged();
  }
</script>

<!-- Pressure ink (the stroke flag stored as `sketch: true`; its UI name since
     v3.24.0, spec E.9, so it isn't confused with sketch lines): mark strokes,
     then tune how marked strokes are drawn.
     Grouped here rather than in the top bar so the style popover opens
     beside the controls that produce the strokes it restyles. -->
<div class="sketch-actions" role="group" aria-label="Pressure ink">
  <label
    class="pi-check"
    class:disabled={!$hasSelection}
    title={!$hasSelection
      ? 'Select strokes to mark them as Pressure ink'
      : allPressure
        ? `Untick to return ${selectedSketchCount} selected stroke${selectedSketchCount !== 1 ? 's' : ''} to a uniform width`
        : `Tick to draw ${selectedPlainCount} selected stroke${selectedPlainCount !== 1 ? 's' : ''} with pressure-varying thickness (${$sketchProfileSummary})${mixed ? `; ${selectedSketchCount} already are` : ''}`}
  >
    <input
      type="checkbox"
      bind:this={boxEl}
      checked={allPressure}
      indeterminate={mixed}
      disabled={!$hasSelection}
      on:change={onToggle}
    />
    Pressure ink
  </label>
  <SketchStylePopover />
</div>

<style>
  .sketch-actions {
    display: flex;
    gap: 4px;
    flex-shrink: 0;
    align-items: center;
  }

  /* Pressure ink. Tinted apart from the neutral toolbar actions because it
     changes how strokes render and is a saved, page-level annotation. */
  .pi-check {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    font-size: 0.75rem;
    border: 1px solid rgba(139, 92, 246, 0.55);
    border-radius: 4px;
    color: #c4b5fd;
    cursor: pointer;
    user-select: none;
  }

  .pi-check input {
    margin: 0;
    accent-color: #7c5cff;
    cursor: inherit;
  }

  .pi-check.disabled {
    border-color: var(--border);
    color: var(--text-secondary);
    opacity: 0.6;
    cursor: not-allowed;
  }
</style>
