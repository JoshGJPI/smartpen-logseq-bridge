<!--
  SheetPaper.svelte: the paper with its margins, grid and ink, and what the template and the titles print, all in SHEET_UNITS inside one transform, so looking
  around redraws no ink. The PDF (lib/sheets/html.js) draws the same paths with the same transforms.

  Each item has a layer of its own, so nothing but its own ink is painted again when it changes, and a drag (a CSS
  transform; stores/sheet-move.js says how far) or a pan paints none at all. With two pages of 4,665 strokes and more on the
  sheet, letting go went from about 290 ms to 16 and a pan from 475 to 42 (docs/CHANGELOG.md, slice 3). A layer
  takes memory, so on a sheet of many items only those being moved have one.
-->
<script>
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
  import { isWords, wordsSvg } from '$lib/sheets/words.js';
  import SheetItem from './SheetItem.svelte';
  import ItemTitle from './ItemTitle.svelte';
  import SheetGrid from './SheetGrid.svelte';
  import HiddenInk from './HiddenInk.svelte';

  export let view;
  export let width;
  export let height;
  /** Ids of the items being moved, or about to be, or null. */
  export let lifted = null;
  /** Where a page carried over from Add would land, or null. */
  export let visit = null;

  $: dims = sheetDims($sheet);
  $: area = drawArea($sheet);
  $: frame = frameSvg($sheet);
  $: shift = $moving ? shiftCss($moving) : '';

  const MAX_LAYERS = 12;
  $: layers = !$hidingPlaced && $placedItems.length <= MAX_LAYERS;

  const isBlank = (p) => (isWords(p.item) ? !p.item.source.text.trim() : !!p.ink && !visibleStrokes(p.ink, p.item).length);
</script>

<svg {width} {height} aria-hidden="true">
  <g transform="translate({view.x} {view.y}) scale({view.z / U})">
    <rect class="paper" width={dims.w * U} height={dims.h * U} />
    {#if $snaps.grid}<SheetGrid {dims} step={$sheet.grid} z={view.z} />{/if}
    <rect class="margin" x={area.x0 * U} y={area.y0 * U} width={(area.x1 - area.x0) * U} height={(area.y1 - area.y0) * U} />
    <g class="ink">
      {#each $placedItems as p (p.item.id)}
        {#if p.ink && !isWords(p.item)}
          <g class:faded={$hidingPlaced && $hidingPlaced.item.id !== p.item.id} class:layer={layers || lifted?.has(p.item.id)} style:transform={$moving?.ids.has(p.item.id) ? shift : null}>
            {#if $hidingPlaced && $hidingPlaced.item.id === p.item.id}<HiddenInk ink={p.ink} item={p.item} geo={p.geo} />{/if}
            <SheetItem ink={p.ink} item={p.item} geo={p.geo} lineWidthMm={$sheet.lineWidthMm} />
          </g>
        {/if}
      {/each}
      {#if $carried?.placed && visit}
        <g class="layer" style:transform={shiftCss(visit)}><SheetItem ink={$carried.placed.ink} item={$carried.placed.item} geo={$carried.placed.geo} lineWidthMm={$sheet.lineWidthMm} /></g>
      {/if}
    </g>
    <!-- Made by the app from the sheet's fields, and a title block cleaned by lib/sheets/svg-clean.js. -->
    <g class:faded={$hidingPlaced}>
      {@html frame}
      {#each $placedItems as p (p.item.id)}{#if p.item.under && p.ink}<ItemTitle {p} moving={$moving} />{/if}{/each}
      {#each $placedItems as p (p.item.id)}
        {#if isWords(p.item)}<g style:transform={$moving?.ids.has(p.item.id) ? shift : null}>{@html wordsSvg(p.item.source, { ...p.box, scale: p.item.scale })}</g>{/if}
      {/each}
    </g>
    {#each $placedItems as p (p.item.id)}
      {#if !p.ink || isBlank(p)}
        <g style:transform={$moving?.ids.has(p.item.id) ? shift : null}>
          <rect class="empty" x={p.box.x * U} y={p.box.y * U} width={p.box.w * U} height={p.box.h * U} />
          <text class="note" x={(p.box.x + p.box.w / 2) * U} y={(p.box.y + p.box.h / 2) * U} font-size={(13 / view.z) * U}>{isWords(p.item) ? itemName(p.item) : `${itemName(p.item)}: ${sourceProblem(p, p.item.source) || 'None of its ink shows'}`}</text>
        </g>
      {/if}
    {/each}
  </g>
</svg>

<style>
  svg { position: absolute; inset: 0; display: block; }
  .paper { fill: var(--paper); }
  rect:not(.paper) { fill: none; stroke-width: 1; vector-effect: non-scaling-stroke; }
  .margin { stroke: var(--rule); stroke-dasharray: 6 5; }
  .ink { fill: none; stroke: var(--ink); stroke-linecap: round; stroke-linejoin: round; }
  /* In layers of their own, or every loop repaints them too (58 ms instead of 158 on a page of 4,665 strokes over another). */
  .faded { opacity: 0.16; will-change: opacity; }
  .layer { will-change: transform; }
  rect.empty { stroke: var(--attention); stroke-dasharray: 5 4; }
  .note { fill: var(--attention); font-family: var(--font-body); text-anchor: middle; }
</style>
