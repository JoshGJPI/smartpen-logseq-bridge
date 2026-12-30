<!--
  SheetPaper.svelte: the paper with its margins, grid and ink, and what the template and the titles print, all in SHEET_UNITS. It
  is moved and stretched as one, so looking around redraws no ink. The PDF (lib/sheets/html.js) draws the same paths with the same transforms.

  The ink is pictures drawn in the background (SheetInk), one an item, so the window never waits for it: two pages of 4,665
  strokes held it up for seconds at every zoom step. The rest is a few lines and words in an svg.
-->
<script>
  import { onDestroy } from 'svelte';
  import { sheet } from '$stores/sheets.js';
  import { placedItems } from '$stores/sheet-ink.js';
  import { itemName } from '$stores/sheet-actions.js';
  import { hidingPlaced } from '$stores/sheet-hide.js';
  import { snaps, moving, carried } from '$stores/sheet-move.js';
  import { sheetDims, drawArea } from '$lib/sheets/sizes.js';
  import { visibleStrokes } from '$lib/sheets/ink.js';
  import { sourceProblem } from '$lib/sheets/source.js';
  import { SHEET_UNITS as U, shiftCss } from '$lib/sheets/layout.js';
  import { frameSvg } from '$lib/sheets/frame.js';
  import { isWords, itemWordsSvg } from '$lib/sheets/words.js';
  import SheetInk from './SheetInk.svelte';
  import ItemTitle from './ItemTitle.svelte';
  import SheetGrid from './SheetGrid.svelte';
  import HiddenInk from './HiddenInk.svelte';

  export let view;
  export let width;
  export let height;
  /** Where a page carried over from Add would land, or null. */
  export let visit = null;

  $: dims = sheetDims($sheet);
  $: area = drawArea($sheet);
  $: frame = frameSvg($sheet);
  $: shift = $moving ? shiftCss($moving) : '';

  const RESTS_MS = 160;
  /** The zoom the ink is drawn at, px per inch: the view's, once that rests. */
  let z = view.z;
  let resting = null;
  $: look(view.z);
  function look() {
    clearTimeout(resting);
    if (view.z !== z) resting = setTimeout(() => { z = view.z; }, RESTS_MS);
  }
  onDestroy(() => clearTimeout(resting));
  $: k = view.z / z;
  // Whole px at rest, or the ink is blurred by half of one.
  $: place = k === 1 ? `translate(${Math.round(view.x)}px, ${Math.round(view.y)}px)` : `translate(${view.x}px, ${view.y}px) scale(${k})`;
  $: size = { width: dims.w * z, height: dims.h * z };
  $: scale = `scale(${z / U})`;

  // Pictures take memory: with the pane covered many times over they hold only what shows.
  $: paneArea = width * height || 1;
  $: cover = $placedItems.reduce((sum, { box }) => sum + Math.min(paneArea, box.w * box.h * z * z), 0) / paneArea;
  $: shared = { view, z, pane: { w: width, h: height }, margin: cover > 4 ? 0 : 0.4, lineWidthMm: $sheet.lineWidthMm };

  const isBlank = (p) => (isWords(p.item) ? !p.item.source.text.trim() : !!p.ink && !visibleStrokes(p.ink, p.item).length);
</script>

<div class="look" style:transform={place} aria-hidden="true">
  <svg {...size}><g transform={scale}>
    <rect class="paper" width={dims.w * U} height={dims.h * U} />
    {#if $snaps.grid}<SheetGrid {dims} step={$sheet.grid} {z} />{/if}
    <rect class="margin" x={area.x0 * U} y={area.y0 * U} width={(area.x1 - area.x0) * U} height={(area.y1 - area.y0) * U} />
  </g></svg>
  {#each $placedItems as p (p.item.id)}
    {#if p.ink && !isWords(p.item)}
      {@const hiding = $hidingPlaced?.item.id === p.item.id}
      {#if hiding}<svg {...size}><g transform={scale}><HiddenInk ink={p.ink} item={p.item} geo={p.geo} /></g></svg>{/if}
      <SheetInk {...shared} ink={p.ink} item={p.item} geo={p.geo} faded={$hidingPlaced && !hiding} shift={$moving?.ids.has(p.item.id) ? shiftCss($moving, z) : ''} />
    {/if}
  {/each}
  {#if $carried?.placed && visit}
    <SheetInk {...shared} ink={$carried.placed.ink} item={$carried.placed.item} geo={$carried.placed.geo} shift={shiftCss(visit, z)} />
  {/if}
  <svg {...size}><g transform={scale}>
    <!-- Made by the app from the sheet's fields, and a title block cleaned by lib/sheets/svg-clean.js. -->
    <g class:faded={$hidingPlaced}>
      {@html frame}
      {#each $placedItems as p (p.item.id)}{#if p.item.under && p.ink}<ItemTitle {p} moving={$moving} />{/if}{/each}
      {#each $placedItems as p (p.item.id)}
        {#if isWords(p.item)}<g style:transform={$moving?.ids.has(p.item.id) ? shift : null}>{@html itemWordsSvg(p.item, p.ink, p.box, $sheet)}</g>{/if}
      {/each}
    </g>
    {#each $placedItems as p (p.item.id)}
      {#if !p.ink || isBlank(p)}
        <g style:transform={$moving?.ids.has(p.item.id) ? shift : null}>
          <rect class="empty" x={p.box.x * U} y={p.box.y * U} width={p.box.w * U} height={p.box.h * U} />
          <text class="note" x={(p.box.x + p.box.w / 2) * U} y={(p.box.y + p.box.h / 2) * U} font-size={(13 / z) * U}>{isWords(p.item) ? sourceProblem(p, p.item.source) || itemName(p.item) : `${itemName(p.item)}: ${sourceProblem(p, p.item.source) || 'None of its ink shows'}`}</text>
        </g>
      {/if}
    {/each}
  </g></svg>
</div>

<style>
  .look { position: absolute; top: 0; left: 0; will-change: transform; }
  .look, svg { transform-origin: 0 0; }
  svg { position: absolute; top: 0; left: 0; display: block; overflow: visible; }
  .paper { fill: var(--paper); }
  rect:not(.paper) { fill: none; stroke-width: 1; vector-effect: non-scaling-stroke; }
  .margin { stroke: var(--rule); stroke-dasharray: 6 5; }
  .faded { opacity: 0.16; }
  rect.empty { stroke: var(--attention); stroke-dasharray: 5 4; }
  .note { fill: var(--attention); font-family: var(--font-body); text-anchor: middle; }
</style>
