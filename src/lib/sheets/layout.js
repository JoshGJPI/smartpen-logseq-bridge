/**
 * Where a sheet's items lie (pure; sheet inches from the top left corner).
 *
 * An item stores `x`, `y` (the top left corner of what it shows), `scale` (1 = life size) and `shown`: the part of the
 * upright page, in Ncode units, that lay at x, y when it was last placed. What it shows can change without anyone
 * touching the sheet (ink added to the page, strokes hidden, the crop): the box is then worked out from `shown`, so the
 * ink that was there never moves, and nothing is written. With the page gone, `shown` alone still gives the box.
 *
 * `geo` below is that part of the page now, from inkGeo(), or null when the page can't be read.
 */
import { NCODE_INCH } from '../print/print-layout.js';
import { INK_UNITS, strokesBox, visibleStrokes } from './ink.js';

/** SVG units per sheet inch. */
export const SHEET_UNITS = 1000;

export const MIN_SCALE = 0.05;
export const MAX_SCALE = 40;

/** A single flat or upright line still needs a box with two sides. */
const MIN_SIDE = 0.5;

export const clampScale = (s) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** The part of the page an item shows, in Ncode units, with the page's rotation; null without the page. */
export function inkGeo(ink, item) {
  if (!ink) return null;
  const b = (item.crop === 'page' ? null : strokesBox(visibleStrokes(ink, item))) || ink.page;
  const px = Math.max(0, MIN_SIDE - (b.x1 - b.x0)) / 2;
  const py = Math.max(0, MIN_SIDE - (b.y1 - b.y0)) / 2;
  return { x0: b.x0 - px, y0: b.y0 - py, x1: b.x1 + px, y1: b.y1 + py, rotation: ink.rotation };
}

const sizeOf = (g, scale) => ({ w: (g.x1 - g.x0) * NCODE_INCH * scale, h: (g.y1 - g.y0) * NCODE_INCH * scale });

/** The item's box on the sheet: `{ x, y, w, h }`. */
export function itemBox(item, geo) {
  const was = item.shown;
  const now = geo || was;
  if (!now) return { x: item.x, y: item.y, w: 1, h: 1 };
  const size = sizeOf(now, item.scale);
  if (!was || was === now) return { x: item.x, y: item.y, ...size };
  if (was.rotation !== now.rotation) {
    // The page was turned since: nothing on it keeps its place, so the middle of the item does.
    const old = sizeOf(was, item.scale);
    return { x: item.x + (old.w - size.w) / 2, y: item.y + (old.h - size.h) / 2, ...size };
  }
  const k = NCODE_INCH * item.scale;
  return { x: item.x + (now.x0 - was.x0) * k, y: item.y + (now.y0 - was.y0) * k, ...size };
}

/** The item with its place written down for what it shows now. Every edit of a place starts here. */
export function settle(item, geo) {
  if (!geo) return item;
  const { x, y } = itemBox(item, geo);
  return { ...item, x, y, shown: { ...geo } };
}

/** Moved, with x and / or y given. */
export function moveTo(item, geo, { x, y }) {
  const it = settle(item, geo);
  return { ...it, x: Number.isFinite(x) ? x : it.x, y: Number.isFinite(y) ? y : it.y };
}

/** At another scale; the top left corner stays. */
export function rescale(item, geo, scale) {
  return { ...settle(item, geo), scale: clampScale(scale) };
}

/** As wide (`w`) or as high (`h`) as given, in proportion. */
export function resizeTo(item, geo, { w, h }) {
  const g = geo || item.shown;
  if (!g) return item;
  const life = sizeOf(g, 1);
  const s = w > 0 ? w / life.w : h > 0 ? h / life.h : NaN;
  return Number.isFinite(s) ? rescale(item, geo, s) : item;
}

/** The middle of an area, on the axes asked for. @param {{x0,y0,x1,y1}} area */
export function centerIn(item, geo, area, { across = true, down = true } = {}) {
  const b = itemBox(item, geo);
  return moveTo(item, geo, {
    x: across ? (area.x0 + area.x1 - b.w) / 2 : undefined,
    y: down ? (area.y0 + area.y1 - b.h) / 2 : undefined
  });
}

/** As large as the area allows, in its middle. `share`: a part of that size. */
export function fitTo(item, geo, area, share = 1) {
  const g = geo || item.shown;
  if (!g) return item;
  const life = sizeOf(g, 1);
  const s = Math.min((area.x1 - area.x0) / life.w, (area.y1 - area.y0) / life.h) * share;
  return centerIn(rescale(item, geo, s), geo, area);
}

/**
 * A box may carry `under`: the height of the title printed below it (titles.js). What keeps things apart or inside counts
 * it (gaps, Tidy up, Fit); lining up goes by the ink alone.
 */
export const withUnder = (b, under) => (under ? { ...b, under } : b);
export const bottomOf = (b) => b.y + b.h + (b.under || 0);

/** Is the box inside the area, to a hundredth of an inch? */
export function isInside(b, area) {
  const e = 0.01;
  return b.x >= area.x0 - e && b.y >= area.y0 - e && b.x + b.w <= area.x1 + e && bottomOf(b) <= area.y1 + e;
}

/** The box round boxes, or null with none. */
export function unionBox(boxes) {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const h = Math.max(...boxes.map((b) => b.y + b.h)) - y;
  const titled = boxes.some((b) => b.under) ? Math.max(...boxes.map(bottomOf)) - y - h : 0;
  return withUnder({ x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h }, titled);
}

/** Is `b` wholly inside `outer`? */
export const holdsBox = (outer, b) => b.x >= outer.x && b.y >= outer.y && b.x + b.w <= outer.x + outer.w && b.y + b.h <= outer.y + outer.h;

export const boxesOverlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** A change of place under way: `k` times the size about the point (ax, ay), then moved by dx, dy. */
export const shiftBox = (b, { dx = 0, dy = 0, k = 1, ax = 0, ay = 0 }) =>
  withUnder({ x: ax + (b.x - ax) * k + dx, y: ay + (b.y - ay) * k + dy, w: b.w * k, h: b.h * k }, b.under);

/** The same as a CSS `transform`; `u`: px (or units) per inch where it is used. */
export const shiftCss = ({ dx = 0, dy = 0, k = 1, ax = 0, ay = 0 }, u = SHEET_UNITS) =>
  `translate(${((ax * (1 - k) + dx) * u).toFixed(2)}px, ${((ay * (1 - k) + dy) * u).toFixed(2)}px)${k === 1 ? '' : ` scale(${k})`}`;

/** The SVG `transform` that puts inkPaths() on the sheet, in SHEET_UNITS. */
export function inkTransform(item, geo) {
  const b = itemBox(item, geo);
  const k = (item.scale * NCODE_INCH * SHEET_UNITS) / INK_UNITS;
  const r = (n) => Number(n.toFixed(4));
  return `matrix(${r(k)} 0 0 ${r(k)} ${r(b.x * SHEET_UNITS - geo.x0 * INK_UNITS * k)} ${r(b.y * SHEET_UNITS - geo.y0 * INK_UNITS * k)})`;
}

/**
 * A point of the sheet (inches) on the item's upright page, in Ncode units: inkTransform() backwards. It holds outside the
 * item's box too, and for a page changed since it was placed, as both work from the same itemBox().
 */
export function toInk(item, geo, x, y) {
  const b = itemBox(item, geo);
  const k = NCODE_INCH * item.scale;
  return { x: geo.x0 + (x - b.x) / k, y: geo.y0 + (y - b.y) / k };
}

/** toInk() the other way: a point of the item's upright page on the sheet. */
export function onSheet(item, geo, p) {
  const b = itemBox(item, geo);
  const k = NCODE_INCH * item.scale;
  return { x: b.x + (p.x - geo.x0) * k, y: b.y + (p.y - geo.y0) * k };
}

/** A length on the sheet (inches) in Ncode units of the item's page. */
export const inkLength = (item, inches) => inches / (NCODE_INCH * item.scale);

/** The item under a point of the sheet, the topmost first, or null. `pad`: how near counts, inches. */
export function itemAt(items, boxOf, x, y, pad = 0) {
  for (let i = items.length - 1; i >= 0; i--) {
    const b = boxOf(items[i]);
    if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) return items[i];
  }
  return null;
}
