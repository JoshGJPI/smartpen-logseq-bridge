/**
 * Hiding strokes on one item of the open sheet: which item, which tool, and what a loop, a box or a click does. The rules are
 * lib/sheets/hide.js, the hit tests lib/sheets/pick.js. Each of them is one step of the sheet's undo stack.
 *
 * The mode ends by itself as soon as it can't go on: another item or sheet, another view, a freeze, the item locked,
 * removed (Undo does that too) or its page gone.
 */
import { writable, derived, get } from 'svelte/store';
import { sheet, selectedItems, selectItem, editSheet, undoSheet, noteUndoToast } from './sheets.js';
import { placedItems } from './sheet-ink.js';
import { itemName } from './sheet-actions.js';
import { viewerMode } from './viewer.js';
import { showToast } from './toast.js';
import { canEditItem, setShown } from '$lib/sheets/edits.js';
import { visibleStrokes } from '$lib/sheets/ink.js';
import { toInk, inkLength } from '$lib/sheets/layout.js';
import { strokesInLoop, strokeNear, halfWidths } from '$lib/sheets/pick.js';
import { hideStrokes, bringBack, keepOnly, showAll, hiddenStrokes, hasRule } from '$lib/sheets/hide.js';
import { plural } from '$lib/plural.js';

const wanted = writable(null);

/** 'hide' | 'show' (Bring back) | 'only' (Keep only) */
export const hideTool = writable('hide');

/** What the last loop or box came to when it changed nothing, or ''. */
export const hideNote = writable('');

/** A box was begun with a click; the next click is its other corner. */
export const hideBoxing = writable(false);

export const canHide = (s, placed) => !!placed?.ink?.strokes.length && canEditItem(s, placed.item);

/** The item strokes are being hidden on, as in placedItems, or null outside the mode. */
export const hidingPlaced = derived([wanted, placedItems, selectedItems, sheet, viewerMode], ([id, $placed, $sel, s, mode]) => {
  if (id === null || mode !== 'sheets' || !$sel.has(id) || $sel.size !== 1) return null;
  const p = $placed.find((x) => x.item.id === id);
  return canHide(s, p) ? p : null;
});
// Ended for good: Undo bringing the item back must not start it again.
hidingPlaced.subscribe((p) => { if (!p) wanted.set(null); });

export function startHiding(id) {
  const p = get(placedItems).find((x) => x.item.id === id);
  if (!p) return;
  if (!canHide(get(sheet), p)) {
    const why = get(sheet).frozen ? 'The sheet is frozen. Unfreeze it to hide strokes.'
      : p.item.locked ? `${itemName(p.item)} is locked. Unlock it to hide strokes.` : '';
    if (why) showToast({ text: why });
    return;
  }
  selectItem(id);
  setHideTool('hide');
  wanted.set(id);
}

export const stopHiding = () => wanted.set(null);

export function setHideTool(tool) {
  hideTool.set(tool);
  hideNote.set('');
}

/** The strokes the tool can take: hidden ones for Bring back, else those that show. */
const takeable = ({ ink, item }, tool) => (tool === 'show' ? hiddenStrokes(ink, item) : visibleStrokes(ink, item));

const LAST = 'That is all that shows. Use Remove instead.';

function apply({ ink, item }, tool, ids) {
  const fn = { hide: hideStrokes, show: bringBack, only: keepOnly }[tool];
  const changed = editSheet((s) => setShown(s, item.id, ink, (i) => fn(ink, i, ids)));
  hideNote.set(!changed && tool === 'hide' ? LAST : '');
  return changed;
}

/** A loop or a box was drawn. @param {Array<{x: number, y: number}>} points  sheet inches  @param {'loop'|'box'} [what] */
export function takeLoop(points, what = 'loop') {
  const p = get(hidingPlaced);
  if (!p) return false;
  const tool = get(hideTool);
  const strokes = strokesInLoop(takeable(p, tool), points.map((q) => toInk(p.item, p.geo, q.x, q.y)));
  if (strokes.length) return apply(p, tool, strokes.map((s) => s.id));
  hideNote.set(`${tool === 'show' ? 'No hidden strokes' : 'No strokes'} in that ${what}.`);
  return false;
}

let widths = { of: null, mm: 0, half: null };
/** The stroke a click there would take, or null. `x`, `y`, `reach`: sheet inches. Keep only takes loops and boxes only. */
export function strokeUnder(x, y, reach) {
  const p = get(hidingPlaced);
  const tool = get(hideTool);
  if (!p || tool === 'only') return null;
  const mm = get(sheet).lineWidthMm;
  if (widths.of !== p.item || widths.mm !== mm) widths = { of: p.item, mm, half: halfWidths(p.item, mm) };
  const q = toInk(p.item, p.geo, x, y);
  return strokeNear(takeable(p, tool), q.x, q.y, inkLength(p.item, reach), widths.half);
}

/** @returns {boolean} whether there was a stroke to take; a click beside the ink begins a box (HideLayer) */
export function takeClick(x, y, reach) {
  const stroke = strokeUnder(x, y, reach);
  if (stroke) apply(get(hidingPlaced), get(hideTool), [stroke.id]);
  else hideNote.set('');
  return !!stroke;
}

/** How many strokes that show are linked to written lines (0 when the page's links can't be trusted). */
export function writtenShowing({ ink, item, written }) {
  if (!written?.length) return 0;
  const ids = new Set(written);
  return visibleStrokes(ink, item).filter((s) => ids.has(s.id)).length;
}
export const hideWritten = () => {
  const p = get(hidingPlaced);
  return !!p && apply(p, 'hide', p.written || []);
};

/** Every stroke of an item shows again, now and when its page gets more. */
export function showAllStrokes(id) {
  const p = get(placedItems).find((x) => x.item.id === id);
  if (!p?.ink || !hasRule(p.item)) return;
  const n = hiddenStrokes(p.ink, p.item).length;
  if (!editSheet((s) => setShown(s, id, p.ink, (i) => showAll(p.ink, i)))) return;
  hideNote.set('');
  if (n) noteUndoToast(showToast({ text: `Brought back ${n.toLocaleString()} ${plural(n, 'stroke')} on ${itemName(p.item)}.`, undo: undoSheet }));
}
