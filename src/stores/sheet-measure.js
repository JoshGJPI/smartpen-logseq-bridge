/**
 * Two points picked on the open sheet: Measure, or a known length being marked on one item (lib/sheets/drawing-scale.js).
 * Measuring changes nothing and never prints; only setKnownLength() edits the sheet, as one step.
 *
 * Points are sheet inches, so they are dropped as soon as anything on the sheet changes. The mode ends by itself when it
 * can't go on: another sheet or view, strokes being hidden, or, for a known length, its item locked, gone or not selected.
 */
import { writable, derived, get } from 'svelte/store';
import { openSheetId, sheet, selectedItems, selectItem, editSheet } from './sheets.js';
import { placedItems } from './sheet-ink.js';
import { hidingPlaced, stopHiding } from './sheet-hide.js';
import { viewerMode } from './viewer.js';
import { canEditItem, setKnown } from '$lib/sheets/edits.js';
import { toInk } from '$lib/sheets/layout.js';
import { knownFrom, parseFeet } from '$lib/sheets/drawing-scale.js';
import { inkPointNear, squareTo, scaledItemAt } from '$lib/sheets/measure.js';

/** null | { id: null } (Measure) | { id } (a known length on that item) */
const wanted = writable(null);

/** `{ kind: 'measure' }`, `{ kind: 'known', placed }` (as in placedItems), or null outside the mode. */
export const measuring = derived([wanted, sheet, placedItems, selectedItems, hidingPlaced, viewerMode], ([w, s, $placed, $sel, $hiding, mode]) => {
  if (!w || !s || $hiding || mode !== 'sheets') return null;
  if (w.id === null) return { kind: 'measure' };
  const placed = $placed.find((p) => p.item.id === w.id);
  return placed?.ink && $sel.size === 1 && $sel.has(w.id) && canEditItem(s, placed.item) ? { kind: 'known', placed } : null;
});
measuring.subscribe((m) => { if (!m) wanted.set(null); });

/** `{ a, b, to }`, sheet inches: the points clicked, and where the pointer would put the next one (`to.ink`: on the ink). */
const NONE = Object.freeze({ a: null, b: null, to: null });
export const points = writable(NONE);
sheet.subscribe(() => points.set(NONE));
openSheetId.subscribe(() => wanted.set(null));

export function startMeasuring() {
  if (!get(sheet)) return;
  stopHiding();
  points.set(NONE);
  wanted.set({ id: null });
}
export function startKnownLength(id) {
  stopHiding();
  points.set(NONE);
  selectItem(id);
  wanted.set({ id });
}
export function stopMeasuring() {
  wanted.set(null);
  points.set(NONE);
}

/** @param {{ reach: number, flip?: boolean, straight?: boolean }} o  `reach` inches; `flip`: Ctrl, not on the ink; `straight`: Shift */
function pointAt(p, { reach, flip = false, straight = false }) {
  const m = get(measuring);
  const { a, b } = get(points);
  const near = flip ? null : inkPointNear(m.kind === 'known' ? [m.placed] : get(placedItems), p, reach);
  const at = near || p;
  const free = a && !b && straight ? squareTo(a, at) : at;
  return { x: free.x, y: free.y, ink: !!near };
}

export function movePoint(p, o) {
  if (get(measuring)) points.update((q) => ({ ...q, to: p && pointAt(p, o) }));
}

/** A click: the first point, the second, or the first of the next measurement. */
export function takePoint(p, o) {
  if (!get(measuring)) return;
  const at = pointAt(p, o);
  const { a, b } = get(points);
  if (a && !b && at.x === a.x && at.y === a.y) return; // the second press of a double-click
  points.set(a && !b ? { a, b: at, to: at } : { a: at, b: null, to: at });
}

/** Escape, once: take back the points. @returns {boolean} whether there were any */
export function dropPoints() {
  if (!get(points).a) return false;
  points.set(NONE);
  return true;
}

/** The item whose drawing scale the line between two points is told at, or null. */
export const scaleItem = (a, b) => scaledItemAt(get(placedItems), a, b);

/** What was typed for the line just marked. @returns {string} why not, or '' when it is set (and the mode over) */
export function setKnownLength(text) {
  const m = get(measuring);
  const { a, b } = get(points);
  if (m?.kind !== 'known' || !a || !b) return 'Click both ends of the length first.';
  const feet = parseFeet(text);
  if (!feet) return 'Type feet and inches, such as 12\'-6" or 8".';
  const { item, geo } = m.placed;
  const known = knownFrom(toInk(item, geo, a.x, a.y), toInk(item, geo, b.x, b.y), feet, geo.rotation);
  if (!known) return 'Those points are too close together. Mark a longer line.';
  stopMeasuring();
  editSheet((s) => setKnown(s, item.id, known));
  return '';
}
