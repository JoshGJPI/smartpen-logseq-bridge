<!--
  SheetStage.svelte: the paper on the desk. Drag or the wheel moves it, Ctrl and the wheel zooms, a click selects the
  topmost item under the pointer (the On this sheet list does the same for the keyboard), a double-click hides strokes on it.
  While strokes are hidden HideLayer lies on top and takes the left button; the rest still comes here.

  Everything on the paper is drawn in SHEET_UNITS inside one transform, so looking around redraws no ink. The PDF
  (lib/sheets/html.js) draws the same paths with the same transforms.
-->
<script>
  import { sheet, selectedItems, selectItem } from '$stores/sheets.js';
  import { placedItems } from '$stores/sheet-ink.js';
  import { itemName } from '$stores/sheet-actions.js';
  import { hidingPlaced, startHiding } from '$stores/sheet-hide.js';
  import { sheetDims, drawArea } from '$lib/sheets/sizes.js';
  import { visibleStrokes } from '$lib/sheets/ink.js';
  import { SHEET_UNITS as U, itemAt } from '$lib/sheets/layout.js';
  import { fitView, zoomAt, panBy, toSheet, isDoublePress } from '$lib/sheets/view.js';
  import { captionPlace, CAPTION_FONT } from '$lib/sheets/html.js';
  import SheetItem from './SheetItem.svelte';
  import HiddenInk from './HiddenInk.svelte';
  import HideLayer from './HideLayer.svelte';
  import HideBar from './HideBar.svelte';

  /** Out: 1 = the size it prints (96 px an inch). */
  export let zoom = 1;

  let el;
  let w = 0;
  let h = 0;
  let view = null;
  let fitted = true;
  let drag = null;
  let press = null; // the last click, for isDoublePress
  let layer;

  $: dims = sheetDims($sheet);
  $: area = drawArea($sheet);
  $: caption = captionPlace($sheet);
  // Until it is moved by hand, the paper stays fitted: another size, the window, a panel folded.
  $: refit(dims.w, dims.h, w, h);
  $: if (view) zoom = view.z / 96;

  const pane = () => ({ w, h });
  function refit() {
    if (w && h && (fitted || !view)) view = fitView(dims, pane());
  }

  export function fit() {
    fitted = true;
    refit();
  }
  export function zoomBy(f) {
    look(zoomAt(view, f, w / 2, h / 2));
  }
  /** Escape in the middle of a loop drops only the loop. */
  export const dropLoop = () => !!layer?.drop();
  function look(next, dx = 0, dy = 0) {
    fitted = false;
    view = panBy(next, dx, dy, dims, pane());
  }

  function onWheel(e) {
    if (!view) return;
    const r = el.getBoundingClientRect();
    const px = e.deltaMode === 1 ? 16 : 1;
    if (e.ctrlKey || e.metaKey) look(zoomAt(view, Math.exp(-e.deltaY * px * 0.0016), e.clientX - r.left, e.clientY - r.top));
    else look(view, -(e.shiftKey ? e.deltaY : e.deltaX) * px, e.shiftKey ? 0 : -e.deltaY * px);
  }

  function onDown(e) {
    if (!view || e.button > 1) return;
    e.preventDefault(); // no text selection, no middle-button scrolling
    document.activeElement?.blur?.(); // a box being typed in takes its value
    el.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, from: view, moved: false, click: e.button === 0 && !$hidingPlaced, t: e.timeStamp };
  }
  function onMove(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    look(drag.from, dx, dy);
  }
  function onUp(e) {
    const d = drag;
    drag = null;
    if (!d || d.moved || !d.click) return;
    const r = el.getBoundingClientRect();
    const at = toSheet(view, e.clientX - r.left, e.clientY - r.top);
    const hit = itemAt($placedItems, (p) => p.box, at.x, at.y, 4 / view.z);
    const now = { id: hit ? hit.item.id : null, t: d.t, x: d.x, y: d.y };
    const twice = hit && $selectedItems.has(now.id) && isDoublePress(press, now);
    press = twice ? null : now;
    if (twice) startHiding(now.id);
    else selectItem(now.id);
  }

  const isBlank = (p) => !!p.ink && !visibleStrokes(p.ink, p.item).length;
  const NOTE = { ok: 'None of its ink shows', loading: 'Loading…', missing: 'Its page is gone', failed: 'Its page can’t be read', unknown: 'Needs a newer version of the app' };
</script>

<div class="stage" class:dragging={drag?.moved} role="group" aria-label="The sheet" bind:this={el} bind:clientWidth={w} bind:clientHeight={h}
  on:wheel|preventDefault|nonpassive={onWheel} on:pointerdown={onDown} on:pointermove={onMove} on:pointerup={onUp} on:pointercancel={() => { drag = null; }}>
  {#if view}
    <svg width={w} height={h} aria-hidden="true">
      <g transform="translate({view.x} {view.y}) scale({view.z / U})">
        <rect class="paper" width={dims.w * U} height={dims.h * U} />
        <rect class="margin" x={area.x0 * U} y={area.y0 * U} width={(area.x1 - area.x0) * U} height={(area.y1 - area.y0) * U} />
        <g class="ink">
          {#each $placedItems as p (p.item.id)}
            {#if p.ink}
              <g class:faded={$hidingPlaced && $hidingPlaced.item.id !== p.item.id}>
                {#if $hidingPlaced && $hidingPlaced.item.id === p.item.id}<HiddenInk ink={p.ink} item={p.item} geo={p.geo} />{/if}
                <SheetItem ink={p.ink} item={p.item} geo={p.geo} lineWidthMm={$sheet.lineWidthMm} />
              </g>
            {/if}
          {/each}
        </g>
        {#if caption}
          <text class="caption" x={caption.x} y={caption.y} font-size={caption.size} style:font-family={CAPTION_FONT}>{caption.text}</text>
        {/if}
        {#each $placedItems as p (p.item.id)}
          {#if !p.ink || isBlank(p)}
            <rect class="empty" x={p.box.x * U} y={p.box.y * U} width={p.box.w * U} height={p.box.h * U} />
            <text class="note" x={(p.box.x + p.box.w / 2) * U} y={(p.box.y + p.box.h / 2) * U} font-size={(13 / view.z) * U}>{itemName(p.item)}: {NOTE[p.state]}</text>
          {/if}
          {#if $selectedItems.has(p.item.id)}
            <rect class="picked" class:locked={p.item.locked} x={p.box.x * U} y={p.box.y * U} width={p.box.w * U} height={p.box.h * U} />
          {/if}
        {/each}
      </g>
    </svg>
    {#if $hidingPlaced}
      <HideLayer bind:this={layer} {view} width={w} height={h} />
      <HideBar />
    {/if}
  {/if}
</div>

<style>
  .stage { position: relative; flex: 1; min-width: 0; overflow: hidden; background: var(--desk); touch-action: none; user-select: none; cursor: default; }
  .dragging { cursor: grabbing; }
  svg { position: absolute; inset: 0; display: block; }
  .paper { fill: var(--paper); }
  rect:not(.paper) { fill: none; stroke-width: 1; vector-effect: non-scaling-stroke; }
  .margin { stroke: var(--rule); stroke-dasharray: 6 5; }
  .ink { fill: none; stroke: var(--ink); stroke-linecap: round; stroke-linejoin: round; }
  /* In layers of their own, or every loop repaints them too (58 ms instead of 158 on a page of 4,665 strokes over another). */
  .faded { opacity: 0.16; will-change: opacity; }
  .caption { fill: var(--ink); font-style: italic; text-anchor: middle; }
  rect.empty { stroke: var(--attention); stroke-dasharray: 5 4; }
  .note { fill: var(--attention); font-family: var(--font-body); text-anchor: middle; }
  rect.picked { stroke: var(--link); stroke-width: 1.8; }
  rect.locked { stroke-dasharray: 9 4; }
</style>
