<!-- SheetRuler.svelte: inches along the top (axis x) or the left (y), from the paper's corner, with the selection marked. -->
<script>
  import { rulerTicks } from '$lib/sheets/ruler.js';

  export let axis;
  /** px an inch, and where the paper's corner is (px). */
  export let z = 0;
  export let start = 0;
  export let length = 0;
  export let inches;
  /** `[from, length]` in inches, or null. */
  export let picked = null;

  const THICK = 22;
  $: ticks = z && length ? rulerTicks({ z, start, length, inches }) : null;
  // Drawn along the top; down the side the same drawing is turned a quarter, and its numbers read upwards.
  $: turn = axis === 'y' ? `matrix(0 1 1 0 0 0)` : undefined;
</script>

<svg width={axis === 'x' ? length : THICK} height={axis === 'x' ? THICK : length} class={axis} aria-hidden="true">
  {#if ticks}
    <g transform={turn}>
      <rect class="paper" x={start} width={inches * z} height={THICK} />
      {#if picked}
        <rect class="picked" x={start + picked[0] * z} width={picked[1] * z} height={THICK} />
        <path class="ends" d="M{start + picked[0] * z} 0v{THICK}M{start + (picked[0] + picked[1]) * z} 0v{THICK}" />
      {/if}
      <path class="ticks" d={ticks.d} transform="translate(0 {THICK})" />
    </g>
    {#each ticks.labels as l (l.text)}
      {#if axis === 'x'}<text x={l.at + 3} y="10">{l.text}</text>{:else}<text x={-l.at - 3} y="10" transform="rotate(-90)" text-anchor="end">{l.text}</text>{/if}
    {/each}
  {/if}
</svg>

<style>
  svg { display: block; overflow: hidden; background: var(--page); }
  .x { border-bottom: 1px solid var(--rule); }
  .y { border-right: 1px solid var(--rule); }
  .paper { fill: var(--paper); }
  .picked { fill: var(--select); }
  .ends { stroke: var(--link); stroke-width: 1.5; }
  .ticks { fill: none; stroke: var(--text-soft); stroke-width: 1; }
  text { fill: var(--text-soft); font-family: var(--font-body); font-size: 10.5px; font-variant-numeric: tabular-nums; }
</style>
