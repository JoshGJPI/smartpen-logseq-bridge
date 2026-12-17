<!--
  CanvasControls.svelte: zoom and Fit, at the left end of the bar under the canvas. The percent is a button: it puts the
  zoom back to 100% and recentres (the Reset view button until Field Book; also in Layout). The page order is in Layout.
-->
<script>
  import { createEventDispatcher } from 'svelte';

  export let zoom = 1;

  const dispatch = createEventDispatcher();

  $: zoomPercent = Math.round(zoom * 100);
</script>

<div class="zoom" role="group" aria-label="Zoom">
  <button class="eb-btn icon sign" on:click={() => dispatch('zoomOut')} disabled={zoom <= 0.25} title="Zoom out" aria-label="Zoom out">−</button>
  <button class="eb-btn level" on:click={() => dispatch('reset')} title="Reset zoom to 100% and recentre" aria-label="Reset view, zoom is {zoomPercent}%">{zoomPercent}%</button>
  <button class="eb-btn icon sign" on:click={() => dispatch('zoomIn')} disabled={zoom >= 10} title="Zoom in" aria-label="Zoom in">+</button>
</div>
<button class="eb-btn" on:click={() => dispatch('fit')} title="Zoom to fit all content">Fit</button>

<style>
  .zoom { display: flex; align-items: center; }
  .sign { font-size: 18px; line-height: 1; }
  .level { justify-content: center; min-width: 50px; padding: 3px 2px; font-family: var(--font-mono); font-size: 13px; }
</style>
