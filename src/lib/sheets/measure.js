/**
 * Measuring on a sheet (pure): the ink point near the pointer, and a distance in words. Points are sheet inches.
 */
import { INK_UNITS, visibleStrokes } from './ink.js';
import { itemBox, toInk, onSheet, inkLength } from './layout.js';
import { NCODE_INCH } from '../print/print-layout.js';
import { formatInches } from './inches.js';
import { scaleOf, realLength } from './drawing-scale.js';

/** An end of a stroke wins over a point along one, even from this much further away. */
const END_PULL = 0.6;

const holds = (b, p, pad = 0) => p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;

/**
 * The recorded point of the ink nearest to a point of the sheet, stroke ends first, or null with none within `reach`.
 * @param {Array<{item, ink, geo}>} placed  those to look at, as in stores/sheet-ink.js placedItems
 */
export function inkPointNear(placed, p, reach) {
  let best = null;
  let least = reach;
  for (const { item, ink, geo } of placed) {
    if (!ink) continue;
    const box = itemBox(item, geo);
    if (!holds(box, p, reach)) continue;
    const q = toInk(item, geo, p.x, p.y);
    const r = inkLength(item, reach);
    const inch = NCODE_INCH * item.scale;
    for (const { xy, box: b } of visibleStrokes(ink, item)) {
      if (q.x < b.x0 - r || q.x > b.x1 + r || q.y < b.y0 - r || q.y > b.y1 + r) continue;
      for (let i = 0; i < xy.length; i += 2) {
        const [x, y] = [xy[i] / INK_UNITS, xy[i + 1] / INK_UNITS];
        const d = Math.hypot(x - q.x, y - q.y) * inch;
        const weighed = i === 0 || i === xy.length - 2 ? d * END_PULL : d;
        if (d <= reach && weighed < least) {
          least = weighed;
          best = onSheet(item, geo, { x, y });
        }
      }
    }
  }
  return best;
}

/** Shift: straight across or straight down from `from`. */
export const squareTo = (from, p) => (Math.abs(p.x - from.x) >= Math.abs(p.y - from.y) ? { x: p.x, y: from.y } : { x: from.x, y: p.y });

/** The topmost item with a known length that both points are on, or null: whose scale a distance is told at. */
export function scaledItemAt(placed, a, b, pad = 0.1) {
  return placed.filter(({ item, box }) => item.known && holds(box, a, pad) && holds(box, b, pad)).at(-1)?.item || null;
}

/** To the nearest sixteenth, which is as well as a point can be picked. */
const sixteenth = (v) => formatInches(Math.round(v * 16) / 16);

/** `{ length, across, down }` in words: `8 7/8" · about 23'-9"` on an item with a known length, else `8 7/8"`. */
export function distanceText(a, b, item = null) {
  const paper = item && scaleOf(item);
  const words = (v) => `${sixteenth(v)}${paper ? ` · about ${realLength(v, paper)}` : ''}`;
  return { length: words(Math.hypot(b.x - a.x, b.y - a.y)), across: words(Math.abs(b.x - a.x)), down: words(Math.abs(b.y - a.y)) };
}
