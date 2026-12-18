<!--
  CanvasStatusLine.svelte - the Editor header's count: copies, Pressure ink,
  selection and strokes shown. Display only; StrokeCanvas passes the numbers.
-->
<script>
  export let pastedCount = 0;
  export let pastedSelected = 0;
  export let sketchCount = 0;
  export let selectionCount = 0;
  export let strokeCount = 0;
  export let visibleCount = 0;
</script>

<!-- data-fold="0": the very last to fold, only when the find box is open on a narrow Editor. -->
<span class="stroke-count" data-fold="0">
  <!-- The extras fold away first on a narrow Editor (lib/fold-to-fit.js); the count stays. -->
  {#if pastedCount > 0 && pastedSelected > 0}
    <span data-fold="10"><span class="pasted-indicator">{pastedSelected} of {pastedCount} copies selected</span> •</span>
  {:else if pastedCount > 0}
    <span data-fold="10"><span class="pasted-indicator">{pastedCount} {pastedCount === 1 ? 'copy' : 'copies'}</span> •</span>
  {/if}
  {#if sketchCount > 0}
    <span data-fold="10"><span class="sketch-indicator" title="Strokes drawn with pen pressure (Pressure ink)">{sketchCount} with Pressure ink</span> •</span>
  {/if}
  {#if selectionCount > 0}
    <span class="selection-indicator">{selectionCount} of {strokeCount} selected</span>
  {:else if visibleCount < strokeCount}
    {visibleCount} of {strokeCount} strokes shown
  {:else}
    {strokeCount} strokes
  {/if}
</span>

<style>
  .stroke-count {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    color: var(--text-soft);
    font-weight: normal;
    white-space: nowrap;
  }

  .selection-indicator {
    color: var(--text);
    font-weight: 600;
  }

  .sketch-indicator {
    color: var(--sketch);
    font-weight: 600;
  }

  .pasted-indicator {
    color: var(--success);
    font-weight: 600;
  }
</style>
