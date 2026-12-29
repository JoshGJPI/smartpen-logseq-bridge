<!--
  SheetStage.svelte: the paper on the desk, between its rulers. The left button selects (click, Shift-click, a box drawn on
  empty paper), moves items and resizes them by a corner; a double-click hides strokes. Space with a drag, the middle button
  and the wheel move the paper, Ctrl and the wheel zooms. While strokes are hidden, or something is measured,
  HideLayer or MeasureLayer lies on top and takes the left button; the rest still comes here.

  SheetPaper draws the paper, SheetOverlay what follows the pointer, each in an svg of its own.
-->
<script>
  import { get } from 'svelte/store';
  import { sheet, selectedItems, selectItem, selectItems, toggleItem } from '$stores/sheets.js';
  import { placedItems } from '$stores/sheet-ink.js';
  import { hidingPlaced, startHiding } from '$stores/sheet-hide.js';
  import { measuring } from '$stores/sheet-measure.js';
  import { moving, selectedMovable, startMove, startResize, dragBy, finishDrag, cancelDrag, endNudge, carried, carryTo, cancelCarry, carriedAt, dropCarried } from '$stores/sheet-move.js';
  import { isTypingTarget, modalOpen } from '$lib/left-panel.js';
  import { sheetDims } from '$lib/sheets/sizes.js';
  import { canEditItem } from '$lib/sheets/edits.js';
  import { itemAt, unionBox, holdsBox, shiftBox } from '$lib/sheets/layout.js';
  import { fitView, zoomAt, panBy, toSheet, isDoublePress, cornerAt } from '$lib/sheets/view.js';
  import { SNAP_PX } from '$lib/sheets/snap.js';
  import SheetPaper from './SheetPaper.svelte';
  import SheetOverlay from './SheetOverlay.svelte';
  import SheetRuler from './SheetRuler.svelte';
  import SheetTools from './SheetTools.svelte';
  import HideLayer from './HideLayer.svelte';
  import HideBar from './HideBar.svelte';
  import MeasureLayer from './MeasureLayer.svelte';
  import MeasureBar from './MeasureBar.svelte';

  /** Out: 1 = the size it prints (96 px an inch). */
  export let zoom = 1;

  /** A press that moved less than this is a click, px. */
  const CLICK = 4;

  let el;
  let w = 0;
  let h = 0;
  let view = null;
  let fitted = true;
  let act = null; // what the button that is down is doing: { kind: 'pan' | 'press' | 'box' | 'drag', … }
  let press = null; // the last click, for isDoublePress
  let last = null; // the last pointer event of a drag or a carry; its Ctrl and Shift are kept up to date by the keys
  let over = ''; // the cursor for what is under the pointer
  let space = false;
  let inside = false; // the pointer is over the sheet
  let tabbed = false; // the focus was last moved by Tab, not by a click
  let landing = false; // a carried page is over the sheet
  let visit = null; // where it would land
  let layer;

  $: covered = !!$hidingPlaced || !!$measuring;
  $: dims = sheetDims($sheet);
  // Until it is moved by hand, the paper stays fitted: another size, the window, a panel folded.
  $: refit(dims.w, dims.h, w, h);
  $: if (view) zoom = view.z / 96;
  // From the press on, so that their layers are ready for the first move.
  $: lifted = $moving?.ids || (act?.kind === 'press' && act.ids) || null;
  $: picked = unionBox($placedItems.filter((p) => $selectedItems.has(p.item.id)).map((p) => ($moving?.ids.has(p.item.id) ? shiftBox(p.box, $moving) : p.box)));
  $: carryOver($carried);
  $: cursor = act?.kind === 'pan' ? 'grabbing' : space ? 'grab' : $moving?.kind === 'move' ? 'move' : landing ? 'copy' : over;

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
  /** Is the pointer in the middle of something other keys must not disturb? */
  export const busy = () => !!act || !!$carried;
  /** Escape: drop only what is going on (a loop, a drag, a page being carried). @returns {boolean} whether there was any */
  export function drop() {
    if ($carried) cancelCarry();
    else if (act) endAct(true);
    else return !!layer?.drop();
    return true;
  }
  function look(next, dx = 0, dy = 0) {
    fitted = false;
    view = panBy(next, dx, dy, dims, pane());
    if (last) follow();
  }

  const local = (e) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onSheet = (e) => {
    const p = local(e);
    return toSheet(view, p.x, p.y);
  };

  function onWheel(e) {
    if (!view) return;
    const p = local(e);
    const px = e.deltaMode === 1 ? 16 : 1;
    if (act?.kind === 'pan') return;
    if (e.ctrlKey || e.metaKey) look(zoomAt(view, Math.exp(-e.deltaY * px * 0.0016), p.x, p.y));
    else look(view, -(e.shiftKey ? e.deltaY : e.deltaX) * px, e.shiftKey ? 0 : -e.deltaY * px);
  }

  /**
   * What the left button would take there: a handle, the selection (even under another item), or the topmost item that may
   * move. A locked one is looked through, so a box can be drawn on it; a click still selects it.
   */
  function grab(e) {
    const p = local(e);
    const at = toSheet(view, p.x, p.y);
    const corner = $selectedMovable.length && cornerAt(view, unionBox($selectedMovable.map((q) => q.box)), p.x, p.y);
    if (corner) return { corner, ids: new Set($selectedMovable.map((q) => q.item.id)) };
    const under = (list) => itemAt(list, (q) => q.box, at.x, at.y, 4 / view.z)?.item.id;
    if (under($selectedMovable)) return { ids: new Set($selectedMovable.map((q) => q.item.id)) };
    const id = under($placedItems.filter((q) => canEditItem($sheet, q.item)));
    return { ids: id ? new Set(e.shiftKey ? [...$selectedItems, id] : [id]) : null };
  }
  function hover(e) {
    if (!view || covered) return;
    const { corner, ids } = grab(e);
    over = corner ? (corner.x === corner.y ? 'nwse-resize' : 'nesw-resize') : ids ? 'move' : '';
  }

  function onDown(e) {
    if (!view || e.button > 1 || act) return;
    e.preventDefault(); // no text selection, no middle-button scrolling
    document.activeElement?.blur?.(); // a box being typed in takes its value
    endNudge();
    el.setPointerCapture(e.pointerId);
    const start = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    // Under a layer the left button gets here only with Space held.
    act = e.button === 1 || space || covered ? { kind: 'pan', ...start, from: view } : { kind: 'press', ...start, at: onSheet(e), ...grab(e) };
  }

  function onMove(e) {
    if (!act) {
      if (!$carried) hover(e);
      return;
    }
    if (act.kind === 'press' && Math.hypot(e.clientX - act.x, e.clientY - act.y) >= CLICK) {
      if (act.ids && !act.corner && ![...act.ids].every((id) => $selectedItems.has(id))) selectItems(act.ids);
      const drags = act.corner ? startResize(act.corner) : act.ids && startMove(act.ids);
      act = drags ? { ...act, kind: 'drag' } : { ...act, kind: 'box', was: $selectedItems, to: act.at };
    }
    if (act.kind === 'pan') look(act.from, e.clientX - act.x, e.clientY - act.y);
    else if (act.kind !== 'press') {
      last = e;
      follow();
    }
  }

  /** Take a drag, a box or a carried page to the last pointer event: it moved, or the view or a key changed under it. */
  function follow({ ctrlKey: flip = false, shiftKey: straight = false } = last) {
    const at = onSheet(last);
    const reach = SNAP_PX / view.z;
    if (act?.kind === 'drag') dragBy(at.x - act.at.x, at.y - act.at.y, { reach, flip, straight });
    else if (act?.kind === 'box') {
      act = { ...act, to: at };
      const box = { x: Math.min(at.x, act.at.x), y: Math.min(at.y, act.at.y), w: Math.abs(at.x - act.at.x), h: Math.abs(at.y - act.at.y) };
      const ids = new Set([...(straight ? act.was : []), ...$placedItems.filter((p) => holdsBox(box, p.box)).map((p) => p.item.id)]);
      if (ids.size !== $selectedItems.size || [...ids].some((id) => !$selectedItems.has(id))) selectItems(ids);
    } else if ($carried) visit = $carried.placed && landing ? carriedAt($carried.placed, at.x, at.y, { reach, flip }) : null;
  }

  function endAct(cancel = false) {
    const a = act;
    act = null;
    last = null;
    if (a.kind === 'drag') (cancel ? cancelDrag : finishDrag)();
    else if (a.kind === 'box' && cancel) selectItems(a.was);
  }
  function onUp(e) {
    if (!act) return;
    if (act.kind === 'press') click(e, act);
    endAct();
  }
  function click(e, d) {
    const at = onSheet(e);
    const id = itemAt($placedItems, (p) => p.box, at.x, at.y, 4 / view.z)?.item.id ?? null;
    if (e.shiftKey) {
      press = null;
      if (id) toggleItem(id);
      return;
    }
    const now = { id, t: d.t, x: d.x, y: d.y };
    const twice = id && $selectedItems.has(id) && isDoublePress(press, now);
    press = twice ? null : now;
    if (twice) startHiding(id);
    else selectItem(id);
  }

  /* A page carried over from Add: the press was in the panel, so its moves are the window's. */
  function carryOver(c) {
    if (!c) {
      visit = null;
      landing = false;
      if (!act) last = null;
    } else if (c.placed && !visit && last) follow(); // read while the pointer was still
  }
  const isOver = (e) => el.contains(document.elementFromPoint(e.clientX, e.clientY));
  function onCarry(e) {
    if (!$carried) return;
    carryTo(e.clientX, e.clientY);
    landing = isOver(e);
    last = e;
    follow();
  }
  function onCarryEnd(e) {
    if (!$carried) return;
    if (!isOver(e)) {
      cancelCarry();
      return;
    }
    const at = onSheet(e);
    const o = { reach: SNAP_PX / view.z, flip: e.ctrlKey || e.metaKey };
    dropCarried((placed) => {
      const by = carriedAt(placed, at.x, at.y, o);
      return { x: placed.box.x + by.dx, y: placed.box.y + by.dy };
    });
  }

  function onKey(e) {
    if (e.key === 'Tab') tabbed = true;
    if (last && (e.key === 'Control' || e.key === 'Shift')) follow(e);
    if (e.code !== 'Space' || e.type !== 'keydown' || e.defaultPrevented || isTypingTarget(e.target) || modalOpen()) return;
    // A button reached by Tab keeps its Space; one only left focused by a click doesn't, with the pointer on the sheet.
    // (Not :focus-visible: the browser turns that on for a clicked button too, at this very key.)
    if (e.target.closest?.('button, a, summary') && (!inside || tabbed)) return;
    e.preventDefault();
    space = true;
  }
  function onKeyUp(e) {
    onKey(e);
    if (e.code === 'Space') space = false;
  }
</script>

<svelte:window on:keydown={onKey} on:keyup={onKeyUp} on:blur={() => { space = false; endNudge(); }}
  on:pointerdown|capture={() => { tabbed = false; }} on:pointermove={onCarry} on:pointerup={onCarryEnd} on:pointercancel={() => { if (get(carried)) cancelCarry(); }} />

<div class="area">
  <SheetTools />
  <span class="corner" aria-hidden="true"></span>
  <SheetRuler axis="x" z={view?.z} start={view?.x} length={w} inches={dims.w} picked={picked && [picked.x, picked.w]} />
  <SheetRuler axis="y" z={view?.z} start={view?.y} length={h} inches={dims.h} picked={picked && [picked.y, picked.h]} />
  <div class="stage" style:cursor role="group" aria-label="The sheet" bind:this={el} bind:clientWidth={w} bind:clientHeight={h}
    on:wheel|preventDefault|nonpassive={onWheel} on:pointerdown={onDown} on:pointermove={onMove} on:pointerup={onUp} on:pointercancel={() => act && endAct(true)}
    on:pointerenter={() => { inside = true; }} on:pointerleave={() => { inside = false; }}>
    {#if view}
      <SheetPaper {view} width={w} height={h} {lifted} {visit} />
      <SheetOverlay {view} width={w} height={h} {picked} {visit} rubber={act?.kind === 'box' ? act : null} />
      {#if $hidingPlaced}
        <HideLayer bind:this={layer} {view} width={w} height={h} {space} />
        <HideBar />
      {:else if $measuring}
        <MeasureLayer bind:this={layer} {view} width={w} height={h} {space} />
        <MeasureBar />
      {/if}
    {/if}
  </div>
</div>

{#if $carried && !visit}<span class="carried" style:left="{$carried.x + 12}px" style:top="{$carried.y + 10}px" aria-hidden="true">{$carried.name}</span>{/if}

<style>
  .area { flex: 1; min-width: 0; display: grid; grid-template: auto 22px minmax(0, 1fr) / 22px minmax(0, 1fr); }
  .corner { border-right: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
  .stage { position: relative; min-width: 0; overflow: hidden; background: var(--desk); touch-action: none; user-select: none; }
  .carried { position: fixed; z-index: 50; padding: 3px 8px; border: 1px solid var(--link); border-radius: var(--radius); background: var(--paper); color: var(--text); font-size: 13px; box-shadow: var(--shadow-menu); pointer-events: none; }
</style>
