<!--
  TranscriptPreviewPaper.svelte - the stroke preview's page: the white paper,
  the focused line's Y band and the ink as one SVG. Strokes not in
  `highlightIds` are dimmed (null = none dimmed). Draws only what it is given;
  the preview (TranscriptStrokePreview) resolves strokes, bounds and the band.
-->
<script>
  import { DEFAULT_STROKE_WIDTH, strokeToPathD, strokeToWidthRuns } from '$lib/viewer/page-svg.js';
  import { sketchProfile } from '$stores';

  export let baseWidth;
  export let baseHeight;
  export let zoom = 1;
  /** `{ top, height }` in unzoomed paper pixels, or null. */
  export let band = null;
  export let previewStrokes = [];
  export let bounds;
  /** Set of stroke ids drawn in full ink, or null. */
  export let highlightIds = null;
</script>

<div
  class="paper"
  style="width: {(baseWidth * zoom).toFixed(2)}px; height: {(baseHeight * zoom).toFixed(2)}px;"
>
  {#if band}
    <div
      class="band"
      style="top: {(band.top * zoom).toFixed(2)}px; height: {(band.height * zoom).toFixed(2)}px;"
    ></div>
  {/if}
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 {baseWidth.toFixed(2)} {baseHeight.toFixed(2)}"
    width={(baseWidth * zoom).toFixed(2)}
    height={(baseHeight * zoom).toFixed(2)}
  >
    {#each previewStrokes as stroke (stroke.id)}
      {@const ink = highlightIds !== null && !highlightIds.has(stroke.id) ? 'var(--ink-context)' : 'var(--ink)'}
      {#if stroke.sketch}
        {#each strokeToWidthRuns(stroke, bounds, $sketchProfile) as run, i (i)}
          <path d={run.d} stroke={ink} stroke-width={run.width} fill="none" stroke-linecap="round" stroke-linejoin="round" />
        {/each}
      {:else}
        <path d={strokeToPathD(stroke, bounds)} stroke={ink} stroke-width={DEFAULT_STROKE_WIDTH} fill="none" stroke-linecap="round" stroke-linejoin="round" />
      {/if}
    {/each}
  </svg>
</div>

<style>
  .paper {
    position: relative;
    /* Nothing may paint outside the page — a band from a mis-estimated origin
       floating in the pane reads as a rendering bug. */
    overflow: hidden;
    background: var(--paper);
    border-radius: var(--radius);
    outline: 1px solid var(--rule);
    flex-shrink: 0;
  }

  .band {
    position: absolute;
    left: 0;
    right: 0;
    background: color-mix(in srgb, var(--attention) 16%, transparent);
    border-top: 1px solid color-mix(in srgb, var(--attention) 45%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--attention) 45%, transparent);
    pointer-events: none;
  }

  .paper :global(svg) {
    display: block;
    position: relative;
  }
</style>
