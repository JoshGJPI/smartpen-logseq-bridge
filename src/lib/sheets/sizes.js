/**
 * A sheet's paper, the border and the area to draw in (pure; inches). A sheet has any width and height, `w` and `h`; the
 * common sizes only fill those in and are never stored.
 */
import { formatInches } from './inches.js';

export const COMMON_SIZES = Object.freeze([
  { short: 5.5, long: 8.5, as: 'Half Letter' },
  { short: 8, long: 10 },
  { short: 8.5, long: 11, as: 'Letter' },
  { short: 11, long: 14 },
  { short: 11, long: 17, as: 'Tabloid' },
  { short: 12, long: 18, as: 'ARCH B' },
  { short: 16, long: 20 },
  { short: 18, long: 24, as: 'ARCH C' },
  { short: 22, long: 24 },
  { short: 22, long: 34, as: 'ANSI D' },
  { short: 24, long: 36, as: 'ARCH D' },
  { short: 30, long: 42, as: 'ARCH E1' },
  { short: 36, long: 48, as: 'ARCH E' }
]);

export const DEFAULT_PAPER = Object.freeze({ w: 18, h: 24 });

/** A side's limits: below, a border has no room; far above, PDF programs stop at 200". */
export const MIN_SIDE = 4;
export const MAX_SIDE = 100;
export const isSide = (v) => Number.isFinite(v) && v >= MIN_SIDE && v <= MAX_SIDE;
export const hasPaper = (o) => isSide(o.w) && isSide(o.h);

const shortSide = ({ w, h }) => Math.min(w, h);

/** Which common size a paper is, either way up: its place in the list, or -1. */
export const commonFor = ({ w, h }) => COMMON_SIZES.findIndex((s) => s.short === Math.min(w, h) && s.long === Math.max(w, h));

/** A common size as `{ w, h }`, on its side when `wide`. */
export const commonDims = ({ short, long }, wide) => (wide ? { w: long, h: short } : { w: short, h: long });

/** "36 × 24 in", "22 1/2 × 30 in": width first, as it lies. */
export const sizeLabel = ({ w, h }) => `${[w, h].map((v) => formatInches(v).slice(0, -1)).join(' × ')} in`;

/** The paper as it lies: `{ w, h }` in inches. */
export const sheetDims = ({ w, h }) => ({ w, h });

/** A margin that suits a paper: 1" on 8 × 10 up to 2" on the large ones. */
export function defaultMargin(paper) {
  const s = shortSide(paper);
  return s >= 18 ? 2 : s >= 16 ? 1.5 : s >= 8 ? 1 : 0.5;
}

/** The room between items that suits a paper: what Spacing snaps to and Tidy up leaves. */
export const defaultSpacing = (paper) => (shortSide(paper) >= 18 ? 1 : 0.5);
export const MAX_SPACING = 12;

export const DEFAULT_GRID = 0.5;
export const MIN_GRID = 1 / 16;
export const MAX_GRID = 12;

/** The most a margin may be, so at least a third of the short side is left to draw in. */
export const maxMargin = (sheet) => Math.floor((Math.min(...Object.values(sheetDims(sheet))) / 3) * 16) / 16;

/* ---------- architectural sheets ---------- */

/** Templates with a border: the margin setting has no say in them. */
export const hasBorder = (sheet) => ['border', 'strip', 'block'].includes(sheet.template);

/**
 * A border's lines for a size, inches: `left` is the binding margin, `edge` the other three; `strip` the title strip's
 * width, and `clear` the room kept between a line and the drawing.
 */
export function borderRule(sheet) {
  const { w, h } = sheet;
  const short = shortSide(sheet);
  const k = Math.min(1, short / 8);
  const r = short >= 18 ? { left: 1.5, edge: 0.75, strip: 3, clear: 0.5 } : { left: 0.75 * k, edge: 0.5 * k, strip: 2, clear: 0.25 * k };
  // The strip's boxes are 8/3 of its width high (frame.js), and on a narrow paper it takes a third at most.
  return { ...r, strip: Math.min(r.strip, w / 3, (h - 2 * r.edge) * 0.35) };
}

/** The border as a rectangle, and `strip`: where the title strip begins, or null. */
export function borderOf(sheet) {
  const { w, h } = sheetDims(sheet);
  const r = borderRule(sheet);
  return { x0: r.left, y0: r.edge, x1: w - r.edge, y1: h - r.edge, strip: sheet.template === 'strip' ? w - r.edge - r.strip : null };
}

/** The room left at each side for the sheet's own title block (title-block.js); a tenth is always left to draw in. */
function insideBlock(sheet, { w, h }) {
  const { left, top, right, bottom } = sheet.block.room;
  const fit = (a, b, size) => {
    const k = Math.min(1, (size * 0.9) / Math.max(a + b, 1e-9));
    return [a * k, size - b * k];
  };
  const [x0, x1] = fit(left, right, w);
  const [y0, y1] = fit(top, bottom, h);
  return { x0, y0, x1, y1 };
}

/** The rectangle to draw in, `{ x0, y0, x1, y1 }` in inches: inside the margin, the border or the title block. */
export function drawArea(sheet) {
  const { w, h } = sheetDims(sheet);
  if (sheet.template === 'block') return insideBlock(sheet, { w, h });
  if (hasBorder(sheet)) {
    const b = borderOf(sheet);
    const { clear } = borderRule(sheet);
    return { x0: b.x0 + clear, y0: b.y0 + clear, x1: (b.strip ?? b.x1) - clear, y1: b.y1 - clear };
  }
  const m = Math.min(sheet.marginIn, maxMargin(sheet));
  return { x0: m, y0: m, x1: w - m, y1: h - m };
}
