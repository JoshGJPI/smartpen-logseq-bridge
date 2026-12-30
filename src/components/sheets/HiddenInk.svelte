<!-- HiddenInk.svelte: an item's hidden strokes in pink, under its ink, while strokes are being hidden. One path. -->
<script>
  import { outlinePath } from '$lib/sheets/ink.js';
  import { hiddenStrokes } from '$lib/sheets/hide.js';
  import { inkTransform } from '$lib/sheets/layout.js';

  export let ink;
  export let item;
  export let geo;

  $: d = outlinePath(hiddenStrokes(ink, item));
</script>

{#if d}<g transform={inkTransform(item, geo)}><path {d} /></g>{/if}

<style>
  path { fill: none; stroke: var(--hidden-ink); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
</style>
