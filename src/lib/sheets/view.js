/**
 * How the sheet is looked at (pure): `{ z, x, y }`, z px per inch and the paper's corner in the pane, px.
 */
import { formatInches } from './inches.js';

export const MIN_ZOOM = 3;
export const MAX_ZOOM = 600;
const PAD = 28;

export function fitView({ w, h }, pane) {
  const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, (pane.w - 2 * PAD) / w, (pane.h - 2 * PAD) / h));
  return { z, x: (pane.w - w * z) / 2, y: (pane.h - h * z) / 2 };
}

/** Zoomed by a factor with the point (px in the pane) staying under the pointer. */
export function zoomAt(view, factor, px, py) {
  const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, view.z * factor));
  const k = z / view.z;
  return { z, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}

/** Moved, but never so far that no paper is left in the pane. */
export function panBy(view, dx, dy, { w, h }, pane) {
  const keep = 60;
  const clamp = (v, size, room) => Math.min(room - keep, Math.max(keep - size, v));
  return { z: view.z, x: clamp(view.x + dx, w * view.z, pane.w), y: clamp(view.y + dy, h * view.z, pane.h) };
}

/** Pane px → sheet inches. */
export const toSheet = (view, px, py) => ({ x: (px - view.x) / view.z, y: (py - view.y) / view.z });

/** "9 × 12 1/2"". */
export const sizeText = (b) => `${formatInches(b.w)} × ${formatInches(b.h)}`;

/**
 * Two presses that mean a double-click. Timed here because the sheet redraws between them (the first one selects), and the
 * browser then sends no `dblclick`. @param {{id, t, x, y}|null} a  the press before; `t` ms, x / y px
 */
export const isDoublePress = (a, b) => !!a && a.id === b.id && b.t - a.t < 500 && Math.hypot(b.x - a.x, b.y - a.y) < 6;

/**
 * A key on the Sheets view, or null. The caller has already stood down for typing, dialogs and handled keys.
 * `mode`: 'hide' while strokes are being hidden, 'measure' while measuring; there Escape is Done and Delete does nothing (it
 * would take the whole item off).
 * @returns {'undo'|'redo'|'zoom-in'|'zoom-out'|'fit'|'remove'|'deselect'|'start-hiding'|'measure'|'hide'|'show'|'only'|'done'
 *   |'all'|'forward'|'back'|'front'|'bottom'|null}
 */
export function sheetKey(e, mode = '') {
  if (e.altKey) return null;
  const k = String(e.key || '').toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (k === 'z') return e.shiftKey ? 'redo' : 'undo';
    if (k === 'y' && !e.shiftKey) return 'redo';
    if (mode) return null;
    if (k === 'a' && !e.shiftKey) return 'all';
    // By `code` too: with Shift these keys type { and }.
    if (k === ']' || e.code === 'BracketRight') return e.shiftKey ? 'front' : 'forward';
    if (k === '[' || e.code === 'BracketLeft') return e.shiftKey ? 'bottom' : 'back';
    return null;
  }
  if (k === 'm') return 'measure';
  if (mode) {
    if (k === 'delete' || k === 'backspace') return null;
    if (k === 'escape') return 'done';
  }
  if (k === 'h') return mode === 'hide' ? 'hide' : 'start-hiding';
  if (mode === 'hide' && (k === 'b' || k === 'k')) return k === 'b' ? 'show' : 'only';
  return { '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out', '−': 'zoom-out', 0: 'fit', delete: 'remove', backspace: 'remove', escape: 'deselect' }[k] || null;
}

/** How far an arrow key moves what is selected, inches; with Shift, the second. */
export const NUDGE = [1 / 8, 1];

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** An arrow key as a move in inches, or null. With Ctrl or Alt it means something else (Alt ← is Back). */
export function arrowMove(e) {
  const dir = ARROWS[e.key];
  if (!dir || e.ctrlKey || e.metaKey || e.altKey) return null;
  const step = NUDGE[e.shiftKey ? 1 : 0];
  return { dx: dir[0] * step, dy: dir[1] * step };
}

/** The corners of a box, `{ x: 1|-1, y: 1|-1 }` (1 = right / bottom), where its handles are. */
export const CORNERS = Object.freeze([{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }]);
const HANDLE_REACH = 9;
const ROOM_INSIDE = 30;

/** The handle under a point of the pane, or null. On a small box only from outside it, so it can still be dragged. */
export function cornerAt(view, box, px, py) {
  const r = { x: view.x + box.x * view.z, y: view.y + box.y * view.z, w: box.w * view.z, h: box.h * view.z };
  const inside = px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h;
  if (inside && Math.min(r.w, r.h) < ROOM_INSIDE) return null;
  return CORNERS.find((c) => Math.max(Math.abs(px - (c.x > 0 ? r.x + r.w : r.x)), Math.abs(py - (c.y > 0 ? r.y + r.h : r.y))) <= HANDLE_REACH) || null;
}
