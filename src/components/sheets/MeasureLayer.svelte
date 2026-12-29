<!--
  MeasureLayer.svelte: over the paper while two points are picked (stores/sheet-measure.js): a cross on what the next click
  would take, a ring round it when that is on the ink, and the line with its length. As in HideLayer, the wheel, the middle
  button and Space go on to SheetStage. Nothing here is ever printed.
-->
<script>
  import { measuring, points, movePoint, takePoint, dropPoints, scaleItem } from '$stores/sheet-measure.js';
  import { distanceText } from '$lib/sheets/measure.js';
  import { toSheet } from '$lib/sheets/view.js';
  import { SNAP_PX } from '$lib/sheets/snap.js';

  export let view;
  export let width;
  export let height;
  export let space = false;

  let el;
  let pointer = null;
  let frame = 0;

  const at = (e) => {
    const r = el.getBoundingClientRect();
    return toSheet(view, e.clientX - r.left, e.clientY - r.top);
  };
  const how = (e) => ({ reach: (SNAP_PX * 1.5) / view.z, flip: e.ctrlKey || e.metaKey, straight: e.shiftKey });

  function onDown(e) {
    if (e.button !== 0 || space) return;
    e.preventDefault();
    e.stopPropagation(); // the paper stays put
    document.activeElement?.blur?.();
    takePoint(at(e), how(e));
  }
  function look(e = pointer) {
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      if (pointer && el) movePoint(at(pointer), how(e));
    });
  }
  function onMove(e) {
    pointer = e;
    look();
  }
  function leave() {
    pointer = null;
    movePoint(null);
  }
  const onKey = (e) => { if (pointer && (e.key === 'Shift' || e.key === 'Control')) look({ ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }); };

  /** Take back the points. @returns {boolean} whether there were any */
  export const drop = () => dropPoints();

  $: px = (p) => ({ x: view.x + p.x * view.z, y: view.y + p.y * view.z });
  $: ({ a, b, to } = $points);
  $: far = b || to;
  $: line = a && far && { a: px(a), b: px(far) };
  $: long = line && Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y) > 6;
  $: says = long && distanceText(a, far, $measuring?.kind === 'known' ? null : scaleItem(a, far)).length;
  $: label = long && { x: Math.min(width - 90, Math.max(90, (line.a.x + line.b.x) / 2)), y: Math.min(height - 14, Math.max(70, (line.a.y + line.b.y) / 2 - 14)) };
  const cross = (p) => `M${p.x - 6} ${p.y}h12M${p.x} ${p.y - 6}v12`;
</script>

<svelte:window on:keydown={onKey} on:keyup={onKey} />

<div class="layer" class:space role="presentation" bind:this={el} on:pointerdown={onDown} on:pointermove={onMove} on:pointerleave={leave}>
  <svg {width} {height} aria-hidden="true">
    {#if line}<path d="M{line.a.x} {line.a.y}L{line.b.x} {line.b.y}" />{/if}
    {#each [a, b].filter(Boolean) as p}<path d={cross(px(p))} />{/each}
    {#if to && !space}
      <path class="next" d={cross(px(to))} />
      {#if to.ink}<circle cx={px(to).x} cy={px(to).y} r="7" />{/if}
    {/if}
    {#if says}<text x={label.x} y={label.y}>{says}</text>{/if}
  </svg>
</div>

<style>
  .layer { position: absolute; inset: 0; cursor: crosshair; touch-action: none; }
  .layer.space { cursor: grab; }
  svg { position: absolute; inset: 0; display: block; will-change: transform; }
  path, circle { fill: none; stroke: var(--link); stroke-width: 1.8; }
  .next { stroke-width: 1.2; }
  text { fill: var(--link); font-family: var(--font-body); font-size: 13px; font-weight: 600; text-anchor: middle; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--paper); stroke-width: 4; stroke-linejoin: round; }
</style>
