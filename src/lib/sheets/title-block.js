/**
 * A sheet's own title block (pure): an SVG file brought into the sheet, `sheet.block`:
 *   { name, svg, viewBox: [x, y, w, h], w, h, room: { left, top, right, bottom } }
 * `svg` is the cleaned drawing (svg-clean.js) inside that viewBox, `w` × `h` its true size in inches. The sheet holds it, so
 * nothing is lost when the file it came from moves, and a copy of the sheet has it too. `room`: what is left free for it at
 * each side, which only the user can know.
 *
 * Words in double braces in its text, {{title}}, are filled in from the sheet's fields.
 */
import { cleanSvg } from './svg-clean.js';
import { SHEET_SIZES, sheetDims, borderRule } from './sizes.js';
import { formatInches } from './inches.js';
import { SHEET_UNITS as U } from './layout.js';
import { escapeHtml } from '../print/print-html.js';

/** The fields of the built-in strip. A block may ask for others by any name. */
export const STRIP_FIELDS = Object.freeze([
  { id: 'project', label: 'Project' },
  { id: 'title', label: 'Title' },
  { id: 'date', label: 'Date' },
  { id: 'drawn', label: 'Drawn by' },
  { id: 'number', label: 'Sheet number' }
]);
const OTHER_NAMES = { 'drawn by': 'drawn', 'sheet number': 'number', sheet: 'number', 'sheet title': 'title', 'project name': 'project' };

const BRACES = /\{\{\s*([^{}<>&]{1,40}?)\s*\}\}/g;
const fieldId = (name) => {
  const id = name.toLowerCase().replace(/[\s_-]+/g, ' ').trim();
  return Object.hasOwn(OTHER_NAMES, id) ? OTHER_NAMES[id] : id;
};
/** The text between the tags, where alone a placeholder counts. */
const inText = (svg, fn) => svg.replace(/>([^<]+)</g, (_, text) => `>${fn(text)}<`);

/** The fields a drawing asks for, in its order: `{ id, label }`. */
export function blockFields(block) {
  const out = new Map();
  inText(block.svg, (text) => {
    for (const [, name] of text.matchAll(BRACES)) {
      const id = fieldId(name);
      if (!out.has(id)) out.set(id, STRIP_FIELDS.find((f) => f.id === id) || { id, label: name[0].toUpperCase() + name.slice(1) });
    }
    return text;
  });
  return [...out.values()];
}

/** A field's words. */
export const fieldOf = (sheet, id) => (Object.hasOwn(sheet.fields, id) && typeof sheet.fields[id] === 'string' ? sheet.fields[id].trim() : '');

const filled = (sheet) => inText(sheet.block.svg, (text) => text.replace(BRACES, (_, name) => escapeHtml(fieldOf(sheet, fieldId(name)))));

/** Lengths in px: a CSS px is 1/96", but drawing programs also write points as px, so a file that is a sheet's size in those is one. */
function inchesOf({ width, height }) {
  if (width.inches && height.inches) return { w: width.inches, h: height.inches };
  if (width.px && height.px) {
    const [a, b] = [width.px / 72, height.px / 72].sort((p, q) => p - q);
    const k = SHEET_SIZES.some((s) => Math.abs(s.short - a) < 0.02 && Math.abs(s.long - b) < 0.02) ? 72 : 96;
    return { w: width.px / k, h: height.px / k };
  }
  return null;
}

const by = ({ w, h }) => `${formatInches(w)} × ${formatInches(h)}`;
export const blockSize = by;

/** Where a block lies: in the bottom right corner, by the edge of the paper or, a small one, inside the border's margin. */
export function blockPlace(sheet) {
  const { w, h } = sheetDims(sheet);
  const { edge } = borderRule(sheet);
  const { block } = sheet;
  const at = (paper, size) => paper - size - (size > paper - 2 * edge ? (paper - size) / 2 : edge);
  return { x: at(w, block.w), y: at(h, block.h), w: block.w, h: block.h };
}

/** Is it larger than the paper it is on (another size was chosen since)? */
export const blockTooLarge = (sheet) => {
  const { w, h } = sheetDims(sheet);
  return sheet.block.w > w + 0.02 || sheet.block.h > h + 0.02;
};

/** What a block leaves free to begin with: as the built-in strip, or beside or above it when it is a strip itself. */
function roomFor(sheet, { w, h }) {
  const dims = sheetDims(sheet);
  const { left, edge, strip, clear } = borderRule(sheet);
  const room = { left: left + clear, top: edge + clear, right: edge + clear, bottom: edge + clear };
  const whole = w > dims.w * 0.8 && h > dims.h * 0.8;
  if (whole) room.right += strip;
  else if (h > dims.h * 0.5) room.right += w;
  else if (w > dims.w * 0.5) room.bottom += h;
  return room;
}

/**
 * A file's text as this sheet's title block.
 * @returns {{ ok: true, block: object, leftOut: string[] } | { ok: false, message: string }}
 */
export function readBlock(text, name, sheet) {
  const res = cleanSvg(text);
  if (!res.ok) return res;
  const size = inchesOf(res);
  if (!size) return { ok: false, message: 'Its width and height are in different kinds of units, so its size isn’t certain.' };
  const block = { name, svg: res.svg, viewBox: res.viewBox, ...size };
  if (blockTooLarge({ ...sheet, block })) return { ok: false, message: `It is ${by(size)}, larger than this sheet (${by(sheetDims(sheet))}). Choose that paper first, or turn it.` };
  if (Math.min(size.w, size.h) < 0.25) return { ok: false, message: `It is only ${by(size)}. Save it again at its true size.` };
  return { ok: true, block: { ...block, room: roomFor(sheet, size) }, leftOut: res.leftOut };
}

/** A stored block's drawing, cleaned again: the file is in a synced folder. Null when it isn't one. */
export function recleanBlock(block) {
  const res = cleanSvg(`<svg viewBox="${block.viewBox.join(' ')}">${block.svg}</svg>`);
  return res.ok ? res.svg : null;
}

/** As SVG in SHEET_UNITS. What a file doesn't say is what SVG itself says, not what the page around it does. */
export function blockSvg(sheet) {
  const { x, y, w, h } = blockPlace(sheet);
  const n = (v) => Number((v * U).toFixed(2));
  return `<svg x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" viewBox="${sheet.block.viewBox.join(' ')}" fill="#000" stroke="none" stroke-width="1" `
    + `stroke-linecap="butt" stroke-linejoin="miter" font-family="'Times New Roman', serif" font-size="16" font-weight="400" font-style="normal" text-anchor="start">${filled(sheet)}</svg>`;
}
