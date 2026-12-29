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
 * `hiding`: strokes are being hidden, where Escape is Done and Delete does nothing (it would take the whole item off).
 * @returns {'undo'|'redo'|'zoom-in'|'zoom-out'|'fit'|'remove'|'deselect'|'start-hiding'|'hide'|'show'|'only'|'done'|null}
 */
export function sheetKey(e, hiding = false) {
  if (e.altKey) return null;
  const k = String(e.key || '').toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (k === 'z') return e.shiftKey ? 'redo' : 'undo';
    return k === 'y' && !e.shiftKey ? 'redo' : null;
  }
  if (hiding) {
    if (k === 'delete' || k === 'backspace') return null;
    const tool = { h: 'hide', b: 'show', k: 'only', escape: 'done' }[k];
    if (tool) return tool;
  } else if (k === 'h') return 'start-hiding';
  return { '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out', '−': 'zoom-out', 0: 'fit', delete: 'remove', backspace: 'remove', escape: 'deselect' }[k] || null;
}
