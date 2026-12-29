/**
 * Moving things on the open sheet: a drag, a resize, a run of arrow keys, a page carried over from Add.
 *
 * While one goes on the sheet itself is not touched: `moving` says how far, and the stage shifts those items' layers. The
 * end of it is one `editSheet()`, so one undo step and one save. The rules are lib/sheets/snap.js and edits.js.
 */
import { writable, derived, get } from 'svelte/store';
import { sheet, selectedItems, editSheet } from './sheets.js';
import { placedItems, readSheetPage, inkOfPage } from './sheet-ink.js';
import { addPageToSheet } from './sheet-actions.js';
import { pageOrientations } from './orientation.js';
import { rotationFor } from '$lib/page-orientation.js';
import { readJson, write, isPlainObject } from '$lib/safe-storage.js';
import { addPage, editable, shiftItems } from '$lib/sheets/edits.js';
import { inkGeo, itemBox, unionBox, shiftBox, MIN_SCALE, MAX_SCALE } from '$lib/sheets/layout.js';
import { prepareSnap, snapMove, snapResize, flipSnaps, SNAP_KINDS, DEFAULT_SNAPS } from '$lib/sheets/snap.js';
import { sheetDims, drawArea } from '$lib/sheets/sizes.js';

/* ---------- what snaps ---------- */

const SNAPS_KEY = 'smartpen-sheet-snaps';
const saved = readJson(SNAPS_KEY, {}, isPlainObject);
/** `{ objects, spacing, sheet, grid }`, kept between starts. */
export const snaps = writable(Object.fromEntries(SNAP_KINDS.map((k) => [k, typeof saved[k] === 'boolean' ? saved[k] : DEFAULT_SNAPS[k]])));
export function toggleSnap(kind) {
  snaps.update((s) => ({ ...s, [kind]: !s[kind] }));
  write(SNAPS_KEY, get(snaps));
}

/* ---------- under way ---------- */

/** `{ ids: Set, dx, dy, k, ax, ay, guides, kind }` (lib/sheets/layout.js shiftBox), or null. */
export const moving = writable(null);

/** Boxes of the selected items that may move, where they are now. */
export const selectedMovable = derived([sheet, placedItems, selectedItems], ([s, $placed, $sel]) => {
  const ids = s ? new Set(editable(s, $sel).map((i) => i.id)) : new Set();
  return $placed.filter((p) => ids.has(p.item.id));
});

const geoOf = () => {
  const geo = new Map(get(placedItems).map((p) => [p.item.id, p.geo]));
  return (item) => geo.get(item.id) || null;
};
const boxOf = (placed) => unionBox(placed.map((p) => p.box));

function snapsAgainst(others) {
  const s = get(sheet);
  return prepareSnap({ others, dims: sheetDims(s), area: drawArea(s), spacing: s.spacing, grid: s.grid });
}

let run = null;

function begin(kind, ids) {
  endNudge();
  const mine = get(placedItems).filter((p) => editable(get(sheet), ids).includes(p.item));
  if (!mine.length) return null;
  const mineIds = new Set(mine.map((p) => p.item.id));
  run = { kind, ids: mineIds, mine, box: boxOf(mine), snap: snapsAgainst(get(placedItems).filter((p) => !mineIds.has(p.item.id)).map((p) => p.box)) };
  return run;
}

/** @param {Set<string>} ids  locked ones among them stay  @returns {boolean} whether anything can move */
export const startMove = (ids) => !!begin('move', ids);

/** Make the selection larger or smaller. @param {{x: 1|-1, y: 1|-1}} corner  the one dragged */
export function startResize(corner) {
  const r = begin('size', get(selectedItems));
  if (r) r.corner = corner;
  return !!r;
}

/** The snaps in force. `flip`: Ctrl is held. */
const snapsNow = (flip) => (flip ? flipSnaps(get(snaps)) : get(snaps));

/**
 * The pointer is this far (inches) from where it went down.
 * @param {{ reach: number, flip?: boolean, straight?: boolean }} o  `reach` inches; `straight`: Shift, along one axis only
 */
export function dragBy(dx, dy, { reach, flip = false, straight = false }) {
  if (!run) return;
  const on = snapsNow(flip);
  if (run.kind === 'move') {
    const hold = straight ? (Math.abs(dx) >= Math.abs(dy) ? 'y' : 'x') : null;
    const by = { dx: hold === 'x' ? 0 : dx, dy: hold === 'y' ? 0 : dy };
    const s = snapMove(run.snap, shiftBox(run.box, by), { reach, on, hold });
    moving.set({ kind: 'move', ids: run.ids, dx: by.dx + s.dx, dy: by.dy + s.dy, k: 1, ax: 0, ay: 0, guides: s.guides });
    return;
  }
  const { box, corner, mine } = run;
  // The pointer's travel along the diagonal, from the corner that stays.
  const k = 1 + (dx * corner.x * box.w + dy * corner.y * box.h) / (box.w ** 2 + box.h ** 2);
  const scales = mine.map((p) => p.item.scale);
  const s = snapResize(run.snap, box, corner, k, {
    reach, on, min: MIN_SCALE / Math.min(...scales), max: MAX_SCALE / Math.max(...scales), scale: scales.length === 1 ? scales[0] : null
  });
  moving.set({ kind: 'size', ids: run.ids, dx: 0, dy: 0, k: s.k, ax: corner.x > 0 ? box.x : box.x + box.w, ay: corner.y > 0 ? box.y : box.y + box.h, guides: s.guides });
}

/** Written down: one step, or none when it came back to where it was. */
export function finishDrag() {
  const m = get(moving);
  const was = run;
  cancelDrag();
  return !!was && !!m && editSheet((s) => shiftItems(s, m.ids, geoOf(), m));
}
export function cancelDrag() {
  run = null;
  moving.set(null);
}

/* ---------- arrow keys ---------- */

/** Presses this close together are one step, ms. */
const RUN_GAP = 1000;
let held = null; // { ids, dx, dy } while a key is down
let steps = { no: 0, key: '', until: 0 };

/** Move the selection by this much; it is written when the key is let go. @returns {boolean} whether anything moves */
export function nudge(dx, dy) {
  if (run) return true;
  const ids = held?.ids || new Set(get(selectedMovable).map((p) => p.item.id));
  if (!ids.size) return false;
  held = { ids, dx: (held?.dx || 0) + dx, dy: (held?.dy || 0) + dy };
  moving.set({ kind: 'nudge', ...held, k: 1, ax: 0, ay: 0, guides: [] });
  return true;
}
export function endNudge() {
  if (!held) return;
  const by = held;
  held = null;
  moving.set(null);
  const key = [...by.ids].join();
  const now = Date.now();
  if (key !== steps.key || now > steps.until) steps = { no: steps.no + 1, key, until: 0 };
  steps.until = now + RUN_GAP;
  editSheet((s) => shiftItems(s, by.ids, geoOf(), by), { merge: `nudge:${steps.no}` });
}

/* ---------- a page from Add ---------- */

/** `{ book, page, name, x, y, placed }`: `x`, `y` where the pointer is in the window; `placed` once its page is read. */
export const carried = writable(null);
let carrySnap = null;

export async function startCarry({ book, page, name, x, y }) {
  if (!get(sheet) || get(sheet).frozen) return;
  endNudge();
  const mine = { book, page, name, x, y, placed: null };
  carrySnap = snapsAgainst(get(placedItems).map((p) => p.box));
  carried.set(mine);
  const rec = await readSheetPage(`${book}/${page}`);
  const now = get(carried);
  if (!now || now.book !== book || now.page !== page || rec.state !== 'ok' || !get(sheet)) return;
  const ink = inkOfPage(rec, rotationFor(get(pageOrientations), book, page));
  const item = addPage(get(sheet), { book, page }, ink).sheet.items.at(-1);
  const geo = inkGeo(ink, item);
  carried.set({ ...now, placed: { item, ink, geo, box: itemBox(item, geo) } });
}
export const carryTo = (x, y) => carried.update((c) => c && { ...c, x, y });
export const cancelCarry = () => carried.set(null);

/** Where a carried page would land with the pointer at (x, y) on the sheet: `{ dx, dy, guides }` from its own box. */
export function carriedAt(placed, x, y, { reach, flip = false }) {
  const b = { ...placed.box, x: x - placed.box.w / 2, y: y - placed.box.h / 2 };
  const s = snapMove(carrySnap, b, { reach, on: snapsNow(flip) });
  return { dx: b.x + s.dx - placed.box.x, dy: b.y + s.dy - placed.box.y, k: 1, ax: 0, ay: 0, guides: s.guides };
}

/** Let go over the sheet. @param {(placed: object) => {x: number, y: number}} place  its corner */
export function dropCarried(place) {
  const c = get(carried);
  carried.set(null);
  if (c) return addPageToSheet(c.book, c.page, place);
}
