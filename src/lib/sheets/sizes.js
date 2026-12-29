/**
 * Sheet sizes, the border and the area to draw in (pure; inches). `short` × `long`, so a size reads the same way whichever
 * way it is turned. Ids are stored in sheet files: never rename one.
 */
export const SHEET_SIZES = Object.freeze([
  { id: 'p810', group: 'Prints', name: '8 × 10', short: 8, long: 10 },
  { id: 'p1114', group: 'Prints', name: '11 × 14', short: 11, long: 14 },
  { id: 'p1117', group: 'Prints', name: '11 × 17', short: 11, long: 17 },
  { id: 'p1620', group: 'Prints', name: '16 × 20', short: 16, long: 20 },
  { id: 'p1824', group: 'Prints', name: '18 × 24', short: 18, long: 24 },
  { id: 'p2224', group: 'Prints', name: '22 × 24', short: 22, long: 24 },
  { id: 'p2436', group: 'Prints', name: '24 × 36', short: 24, long: 36 },
  { id: 'ansiB', group: 'Architectural', name: 'Tabloid', short: 11, long: 17 },
  { id: 'archB', group: 'Architectural', name: 'ARCH B', short: 12, long: 18 },
  { id: 'archC', group: 'Architectural', name: 'ARCH C', short: 18, long: 24 },
  { id: 'ansiD', group: 'Architectural', name: 'ANSI D', short: 22, long: 34 },
  { id: 'archD', group: 'Architectural', name: 'ARCH D', short: 24, long: 36 },
  { id: 'archE1', group: 'Architectural', name: 'ARCH E1', short: 30, long: 42 },
  { id: 'archE', group: 'Architectural', name: 'ARCH E', short: 36, long: 48 }
]);

const BY_ID = new Map(SHEET_SIZES.map((s) => [s.id, s]));

export const DEFAULT_SIZE = 'p1824';

export const isSheetSize = (id) => BY_ID.has(id);

/** "18 × 24 in", "ARCH D (24 × 36 in)". */
export function sizeLabel(id) {
  const s = BY_ID.get(id);
  if (!s) return 'Unknown size';
  return s.group === 'Prints' ? `${s.name} in` : `${s.name} (${s.short} × ${s.long} in)`;
}

/** The paper as it lies: `{ w, h }` in inches. */
export function sheetDims(sheet) {
  const s = BY_ID.get(sheet.size) || BY_ID.get(DEFAULT_SIZE);
  return sheet.landscape ? { w: s.long, h: s.short } : { w: s.short, h: s.long };
}

/** A margin that suits a size: 1" on 8 × 10 up to 2" on the large ones. */
export function defaultMargin(sizeId) {
  const s = BY_ID.get(sizeId) || BY_ID.get(DEFAULT_SIZE);
  return s.short >= 18 ? 2 : s.short >= 16 ? 1.5 : 1;
}

/** The room between items that suits a size: what Spacing snaps to and Tidy up leaves. */
export const defaultSpacing = (sizeId) => ((BY_ID.get(sizeId) || BY_ID.get(DEFAULT_SIZE)).short >= 18 ? 1 : 0.5);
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
  const large = (BY_ID.get(sheet.size) || BY_ID.get(DEFAULT_SIZE)).short >= 18;
  return large ? { left: 1.5, edge: 0.75, strip: 3, clear: 0.5 } : { left: 0.75, edge: 0.5, strip: 2, clear: 0.25 };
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
