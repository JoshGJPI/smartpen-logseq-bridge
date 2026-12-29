<!--
  SheetOverlay.svelte: what is drawn over the paper and never printed: the selection and its handles, the box being drawn,
  the guides of a snap with their lengths, and the size or place while something moves. In px and in an svg of its own, so
  following the pointer repaints no ink.
-->
<script>
  import { selectedItems } from '$stores/sheets.js';
  import { placedItems } from '$stores/sheet-ink.js';
  import { hidingPlaced } from '$stores/sheet-hide.js';
  import { measuring } from '$stores/sheet-measure.js';
  import { moving, selectedMovable, carried } from '$stores/sheet-move.js';
  import { shiftBox, unionBox, onSheet } from '$lib/sheets/layout.js';
  import { scaleOf, scaleText, knownPoints, formatFeet } from '$lib/sheets/drawing-scale.js';
  import { formatInches, formatPercent } from '$lib/sheets/inches.js';
  import { isWords } from '$lib/sheets/words.js';
  import { CORNERS, sizeText } from '$lib/sheets/view.js';

  export let view;
  export let width;
  export let height;
  /** The box round the selection, inches, or null. */
  export let picked = null;
  /** Where a page carried over from Add would land, or null. */
  export let visit = null;
  /** `{ at, to }`: two corners of the box being drawn, inches, or null. */
  export let rubber = null;

  const px = (b, v) => ({ x: v.x + b.x * v.z, y: v.y + b.y * v.z, width: b.w * v.z, height: b.h * v.z });
  $: X = (x) => view.x + x * view.z;
  $: Y = (y) => view.y + y * view.z;

  // Nothing lies over the ink whose ends are being picked.
  $: chosen = $measuring ? [] : $placedItems.filter((p) => $selectedItems.has(p.item.id));
  $: now = visit || $moving;
  $: box = visit ? shiftBox($carried.placed.box, visit) : $moving ? unionBox($selectedMovable.filter((p) => $moving.ids.has(p.item.id)).map((p) => shiftBox(p.box, $moving))) : null;
  $: grip = !$hidingPlaced && !$measuring && !visit && $selectedMovable.length ? box || unionBox($selectedMovable.map((p) => p.box)) : null;
  $: says = !box ? '' : $moving?.kind === 'size'
    ? `${sizeText(box)}${$selectedMovable.length === 1 && !isWords($selectedMovable[0].item) ? ` · ${enlarged($selectedMovable[0].item, $moving.k)}` : ''}`
    : `${formatInches(box.x)}, ${formatInches(box.y)}`;
  $: guides = (now?.guides || []).map((g) => ({ ...g, path: g.type === 'line' ? line(g, X, Y) : gap(g, X, Y), label: g.type === 'gap' ? formatInches(g.to - g.from) : '' }));

  const enlarged = (item, k) => (item.known ? scaleText(scaleOf(item) * k) : formatPercent(item.scale * k));

  // The length marked on the one item selected, while it lies still.
  $: marked = !$moving && !visit && !$hidingPlaced && chosen.length === 1 && chosen[0].geo && chosen[0].item.known ? markOf(chosen[0], X, Y) : null;
  function markOf(p, X, Y) {
    const [a, b] = knownPoints(p.item.known, p.geo.rotation).map((q) => onSheet(p.item, p.geo, q)).map((q) => ({ x: X(q.x), y: Y(q.y) }));
    return { a, b, text: formatFeet(p.item.known.feet, 1 / 16) };
  }

  const line = (g, X, Y) => (g.axis === 'x' ? `M${X(g.at)} ${Y(g.from)}V${Y(g.to)}` : `M${X(g.from)} ${Y(g.at)}H${X(g.to)}`);
  /** A length with a tick at each end. */
  const gap = (g, X, Y) => (g.axis === 'x'
    ? `M${X(g.from)} ${Y(g.at)}H${X(g.to)}M${X(g.from)} ${Y(g.at) - 5}v10M${X(g.to)} ${Y(g.at) - 5}v10`
    : `M${X(g.at)} ${Y(g.from)}V${Y(g.to)}M${X(g.at) - 5} ${Y(g.from)}h10M${X(g.at) - 5} ${Y(g.to)}h10`);
  /** Beside the middle of the length, kept in the pane. */
  const labelAt = (g, X, Y) => (g.axis === 'x'
    ? { x: (X(g.from) + X(g.to)) / 2, y: Y(g.at) - 14 }
    : { x: X(g.at) + 24, y: (Y(g.from) + Y(g.to)) / 2 });
  const inPane = (p, w, h) => ({ x: Math.min(w - 50, Math.max(50, p.x)), y: Math.min(h - 12, Math.max(12, p.y)) });
</script>

<svg {width} {height} aria-hidden="true">
  {#each chosen as p (p.item.id)}
    <rect class="picked" class:locked={p.item.locked} {...px($moving?.ids.has(p.item.id) ? shiftBox(p.box, $moving) : p.box, view)} />
  {/each}
  {#if picked && chosen.length > 1}<rect class="all" {...px(picked, view)} />{/if}
  {#if visit}<rect class="picked" {...px(box, view)} />{/if}
  {#if marked}
    <path class="known" d="M{marked.a.x} {marked.a.y}L{marked.b.x} {marked.b.y}" />
    <text class="says" x={(marked.a.x + marked.b.x) / 2} y={(marked.a.y + marked.b.y) / 2 - 8}>{marked.text}</text>
  {/if}
  {#if grip}
    {#each CORNERS as c}
      <rect class="handle" x={X(grip.x + (c.x > 0 ? grip.w : 0)) - 4.5} y={Y(grip.y + (c.y > 0 ? grip.h : 0)) - 4.5} width="9" height="9" />
    {/each}
  {/if}
  {#if rubber}
    <rect class="rubber" {...px({ x: Math.min(rubber.at.x, rubber.to.x), y: Math.min(rubber.at.y, rubber.to.y), w: Math.abs(rubber.to.x - rubber.at.x), h: Math.abs(rubber.to.y - rubber.at.y) }, view)} />
  {/if}
  {#each guides as g}<path class="guide" class:sheet={g.sheet} d={g.path} />{/each}
  {#each guides.filter((g) => g.label) as g}
    {@const p = inPane(labelAt(g, X, Y), width, height)}
    <text class="length" x={p.x} y={p.y + 4}>{g.label}</text>
  {/each}
  {#if box}
    {@const p = inPane({ x: X(box.x + box.w / 2), y: Y(box.y + box.h) + 20 }, width, height)}
    <text class="says" x={p.x} y={p.y + 4}>{says}</text>
  {/if}
</svg>

<style>
  svg { position: absolute; inset: 0; display: block; pointer-events: none; will-change: transform; }
  rect { fill: none; }
  .picked { stroke: var(--link); stroke-width: 1.8; }
  .locked { stroke-dasharray: 9 4; }
  .all { stroke: var(--link); stroke-width: 1; stroke-dasharray: 3 3; }
  .handle { fill: var(--paper); stroke: var(--link); stroke-width: 1.6; }
  .rubber { fill: var(--link); fill-opacity: 0.08; stroke: var(--link); stroke-width: 1; }
  .known { fill: none; stroke: var(--link); stroke-width: 1.6; stroke-dasharray: 6 4; }
  .guide { fill: none; stroke: var(--hidden-ink); stroke-width: 1.2; }
  .sheet { stroke-dasharray: 7 4; }
  text { font-family: var(--font-body); font-size: 12px; font-weight: 600; text-anchor: middle; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--paper); stroke-width: 4; stroke-linejoin: round; }
  .length { fill: var(--hidden-ink); }
  .says { fill: var(--link); }
</style>
