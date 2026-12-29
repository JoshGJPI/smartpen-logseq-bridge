/**
 * The picture of an item's ink on the screen (pure): which part to have drawn, how large, and where it lies while the item
 * is moved, resized or zoomed before the next one is there. A part is a box in Ncode units, so it stays true meanwhile.
 */
import { NCODE_INCH } from '../print/print-layout.js';
import { PLAIN_LINE_MM, MM_PER_NCODE } from './ink.js';
import { itemBox, toInk } from './layout.js';
import { toSheet } from './view.js';

const SHARP = 0.02;

/** Half the widest line an item can have, Ncode units. */
function reachOf(item, lineWidthMm) {
  const { weight, grow, profile, pressure } = item.ink;
  const widest = Math.max(PLAIN_LINE_MM / MM_PER_NCODE, pressure === 'off' ? 0 : profile?.maxWidth || 0);
  return (widest * weight * (grow ? 1 : lineWidthMm / PLAIN_LINE_MM / item.scale)) / 2;
}

/**
 * What of an item shows in the pane, or null.
 * @param {number} margin  how much more on each side, in panes
 */
export function partSeen({ item, geo, lineWidthMm }, view, pane, margin = 0) {
  const r = reachOf(item, lineWidthMm);
  const from = toSheet(view, -margin * pane.w, -margin * pane.h);
  const to = toSheet(view, (1 + margin) * pane.w, (1 + margin) * pane.h);
  const a = toInk(item, geo, from.x, from.y);
  const b = toInk(item, geo, to.x, to.y);
  const box = { x0: Math.max(a.x, geo.x0 - r), y0: Math.max(a.y, geo.y0 - r), x1: Math.min(b.x, geo.x1 + r), y1: Math.min(b.y, geo.y1 + r) };
  return box.x1 > box.x0 && box.y1 > box.y0 ? box : null;
}

/** Screen px per Ncode unit at a zoom. */
const perUnitAt = (item, z) => item.scale * NCODE_INCH * z;

/** The picture to have drawn: the part widened to whole px of the screen (`dpr` of them a px). */
export function pictureOf(item, geo, part, z, dpr) {
  const perUnit = perUnitAt(item, z) * dpr;
  const at = itemBox(item, geo);
  const ox = at.x * z * dpr - geo.x0 * perUnit; // where Ncode 0 lies
  const oy = at.y * z * dpr - geo.y0 * perUnit;
  const [x0, y0, x1, y1] = [Math.floor(ox + part.x0 * perUnit), Math.floor(oy + part.y0 * perUnit), Math.ceil(ox + part.x1 * perUnit), Math.ceil(oy + part.y1 * perUnit)];
  return { w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0), perUnit, dpr,
    box: { x0: (x0 - ox) / perUnit, y0: (y0 - oy) / perUnit, x1: (x1 - ox) / perUnit, y1: (y1 - oy) / perUnit } };
}

/** Where a picture lies on the paper now: px at zoom `z` from the paper's corner, and how much it is stretched. */
export function pictureAt(pic, item, geo, z) {
  const unit = perUnitAt(item, z);
  const at = itemBox(item, geo);
  return { x: at.x * z + (pic.box.x0 - geo.x0) * unit, y: at.y * z + (pic.box.y0 - geo.y0) * unit, k: (unit * pic.dpr) / pic.perUnit };
}

/** Does a picture still do: is all of `part` in it, at its own size and on whole px? */
export function stillGood(pic, item, geo, part, z, dpr) {
  if (!part) return true;
  const { x, y, k } = pictureAt(pic, item, geo, z);
  const whole = (v) => Math.abs(v * dpr - Math.round(v * dpr)) < SHARP;
  const e = 1e-6;
  return pic.dpr === dpr && Math.abs(k - 1) < 1e-6 && whole(x) && whole(y)
    && part.x0 >= pic.box.x0 - e && part.y0 >= pic.box.y0 - e && part.x1 <= pic.box.x1 + e && part.y1 <= pic.box.y1 + e;
}
