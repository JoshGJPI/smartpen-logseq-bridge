/**
 * A sheet's own title block (pure): an SVG file brought into the sheet, `sheet.block`:
 *   { name, svg, viewBox: [x, y, w, h], w, h, room: { left, top, right, bottom }, texts?, from? }
 * `svg` is the cleaned drawing (svg-clean.js) inside that viewBox, `w` × `h` its true size in inches. The sheet holds it, so
 * nothing is lost when the file it came from moves, and a copy of the sheet has it too. `room`: what is left free for it at
 * each side, which only the user can know.
 *
 * Words in double braces in its text, {{title}}, are filled in from the sheet's fields.
 *
 * One made from a sheet (block-from-sheet.js) also has `from`, that sheet's id, and `texts`: its words (words.js), each with
 * `x`, `y` in inches from the block's corner and `scale`. They are fitted to their boxes with the fields filled in.
 * Those in handwriting also bring their look (`ink`, `lineWidthMm`), and the block the `letters` to write any field with (letters.js).
 */
import { cleanSvg } from './svg-clean.js';
import { COMMON_SIZES, sheetDims, borderRule } from './sizes.js';
import { formatInches } from './inches.js';
import { SHEET_UNITS as U } from './layout.js';
import { escapeHtml } from '../print/print-html.js';
import { wordsSvg, isHand } from './words.js';
import { missingLetters } from './letters.js';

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

/** The fields some words ask for, in their order: `{ id, label }`. */
export function fieldsIn(text, out = new Map()) {
  for (const [, name] of text.matchAll(BRACES)) {
    const id = fieldId(name);
    if (!out.has(id)) out.set(id, STRIP_FIELDS.find((f) => f.id === id) || { id, label: name[0].toUpperCase() + name.slice(1) });
  }
  return [...out.values()];
}
/** The fields a block asks for: its drawing's, then its own words'. */
export function blockFields(block) {
  const out = new Map();
  inText(block.svg, (text) => { fieldsIn(text, out); return text; });
  for (const t of block.texts || []) fieldsIn(t.text, out);
  return [...out.values()];
}

/** A field's words. */
export const fieldOf = (sheet, id) => (Object.hasOwn(sheet.fields, id) && typeof sheet.fields[id] === 'string' ? sheet.fields[id].trim() : '');

const fill = (sheet, text) => text.replace(BRACES, (_, name) => fieldOf(sheet, fieldId(name)));
const filled = (sheet) => inText(sheet.block.svg, (text) => text.replace(BRACES, (_, name) => escapeHtml(fieldOf(sheet, fieldId(name)))));

/** Lengths in px: a CSS px is 1/96", but drawing programs also write points as px, so a file that is a sheet's size in those is one. */
function inchesOf({ width, height }) {
  if (width.inches && height.inches) return { w: width.inches, h: height.inches };
  if (width.px && height.px) {
    const [a, b] = [width.px / 72, height.px / 72].sort((p, q) => p - q);
    const k = COMMON_SIZES.some((s) => Math.abs(s.short - a) < 0.02 && Math.abs(s.long - b) < 0.02) ? 72 : 96;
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
 * A file's text as this sheet's title block. `texts`: words that go with it; there may then be nothing else.
 * @returns {{ ok: true, block: object, leftOut: string[] } | { ok: false, message: string }}
 */
export function readBlock(text, name, sheet, { texts = [], letters = null } = {}) {
  const res = cleanSvg(text, { empty: texts.length > 0 });
  if (!res.ok) return res;
  const size = inchesOf(res);
  if (!size) return { ok: false, message: 'Its width and height are in different kinds of units, so its size isn’t certain.' };
  const block = { name, svg: res.svg, viewBox: res.viewBox, ...size, ...(texts.length ? { texts } : {}), ...(letters ? { letters } : {}) };
  if (blockTooLarge({ ...sheet, block })) return { ok: false, message: `It is ${by(size)}, larger than this sheet (${by(sheetDims(sheet))}). Make the paper larger, or swap its width and height.` };
  if (Math.min(size.w, size.h) < 0.25) return { ok: false, message: `It is only ${by(size)}. Save it again at its true size.` };
  return { ok: true, block: { ...block, room: roomFor(sheet, size) }, leftOut: res.leftOut };
}

/** A stored block's drawing, cleaned again: the file is in a synced folder. Null when it isn't one. */
export function recleanBlock(block) {
  const res = cleanSvg(`<svg viewBox="${block.viewBox.join(' ')}">${block.svg}</svg>`, { empty: !!block.texts?.length });
  return res.ok ? res.svg : null;
}

/** What its handwriting can't write of the words filled in, each once. */
export const missingInBlock = (sheet) => [...new Set((sheet.block.texts || []).filter(isHand).flatMap((t) => missingLetters(fill(sheet, t.text), sheet.block.letters)))];

/** As SVG in SHEET_UNITS. What a file doesn't say is what SVG itself says, not what the page around it does. */
export function blockSvg(sheet) {
  const { x, y, w, h } = blockPlace(sheet);
  const n = (v) => Number((v * U).toFixed(2));
  return `<svg x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" viewBox="${sheet.block.viewBox.join(' ')}" fill="#000" stroke="none" stroke-width="1" `
    + `stroke-linecap="butt" stroke-linejoin="miter" font-family="'Times New Roman', serif" font-size="16" font-weight="400" font-style="normal" text-anchor="start">${filled(sheet)}</svg>`
    + (sheet.block.texts || []).map((t) => wordsSvg(t, { x: x + t.x, y: y + t.y, scale: t.scale },
      { text: fill(sheet, t.text), letters: sheet.block.letters, ink: t.ink, lineWidthMm: t.lineWidthMm })).join('');
}
