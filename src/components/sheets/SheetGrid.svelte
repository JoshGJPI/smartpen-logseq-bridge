<!-- SheetGrid.svelte: the grid items snap to, on screen only. Too fine to see at this zoom, it is left out. -->
<script>
  import { SHEET_UNITS as U } from '$lib/sheets/layout.js';

  export let dims;
  /** Inches. */
  export let step;
  export let z;

  $: d = step * z < 5 ? '' : lines(dims.w, (at) => `M${at} 0V${dims.h * U}`) + lines(dims.h, (at) => `M0 ${at}H${dims.w * U}`);
  const lines = (length, line) => {
    let out = '';
    for (let n = 1; n * step < length - 1e-6; n++) out += line(Math.round(n * step * U));
    return out;
  };
</script>

<path {d} />

<style>
  path { fill: none; stroke: var(--rule-soft); stroke-width: 1; vector-effect: non-scaling-stroke; }
</style>
