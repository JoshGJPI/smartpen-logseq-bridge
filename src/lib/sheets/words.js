/**
 * Typed words on a sheet (pure): an item whose source is
 *   { kind: 'text', text, width, height, lines, bold, align: 'left' | 'center' | 'right' }
 * `width` is the room for them and `height` that of a capital letter, inches at scale 1. They are broken over at most
 * `lines` lines and set smaller when they won't fit, so a box ruled for them by hand is never overrun.
 *
 * It is an item like any other (moved, resized, snapped to, locked, undone); its "ink" is a page as large as its room with no
 * strokes on it, so nothing that places items needs to know of words. An app from before them draws an empty box.
 *
 * With `lettering: 'hand'` and a `seed` they are written with one's own letters instead of set in Arial (hand.js), with the lines the
 * item's `ink` says. Those letters come with the item's ink (`letters`); without them nothing is drawn, never Arial in their place. An app
 * from before that refuses the sheet (normalize.js, version 4).
 *
 * {{project}} in the words is a field: on the sheet itself it stands as typed, and a sheet that uses this one as its title block
 * (block-from-sheet.js) fills it in.
 */
import { NCODE_INCH } from '../print/print-layout.js';
import { SHEET_UNITS as U } from './layout.js';
import { fitText, textSvg, SHEET_FONT, CAPITAL, LINE } from './text.js';
import { handSvg, handReach } from './hand.js';

export const ALIGNS = Object.freeze(['left', 'center', 'right']);
export const LETTERINGS = Object.freeze(['arial', 'hand']); // Arial is not written down
export const MAX_WORDS = 500;
const LIMITS = { width: [0.1, 60], height: [1 / 32, 12], lines: [1, 20] };

export const isWords = (item) => item.source.kind === 'text';
/** Words, on a sheet or in a title block, in handwriting? */
export const isHand = (source) => source.lettering === 'hand';
export const isHandItem = (item) => isWords(item) && isHand(item.source);

/** Room under the last line for a "g", in parts of the font size: one written by hand hangs lower. */
const BELOW = 0.22;
const BELOW_HAND = 0.36;

const NEW_WORDS = { text: '', width: 3, height: 3 / 16, lines: 1, bold: false, align: 'left' };

/** What Add → Text offers. A field's name is what title-block.js calls it. */
export const WORDS_CHOICES = Object.freeze([
  { id: 'text', label: 'Words', text: 'Words' },
  { id: 'project', label: 'Project', text: '{{project}}', width: 4, lines: 2, bold: true },
  { id: 'title', label: 'Title', text: '{{title}}', width: 4, lines: 2, bold: true },
  { id: 'date', label: 'Date', text: '{{date}}', width: 1.5, height: 1 / 8 },
  { id: 'drawn', label: 'Drawn by', text: '{{drawn by}}', width: 1.5, height: 1 / 8 },
  { id: 'number', label: 'Sheet number', text: '{{sheet number}}', width: 2.5, height: 5 / 8, bold: true },
  { id: 'other', label: 'Another field', text: '{{scale}}', width: 2 }
]);

const clamp = (v, [lo, hi], dflt) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);

/** A source from what is asked for, everything within its limits. */
export function wordsSource(o = {}) {
  const w = { ...NEW_WORDS, ...o };
  return {
    kind: 'text',
    text: String(w.text ?? '').slice(0, MAX_WORDS),
    width: clamp(w.width, LIMITS.width, NEW_WORDS.width),
    height: clamp(w.height, LIMITS.height, NEW_WORDS.height),
    lines: Math.round(clamp(w.lines, LIMITS.lines, 1)),
    bold: !!w.bold,
    align: ALIGNS.includes(w.align) ? w.align : 'left',
    ...(isHand(w) ? { lettering: 'hand', seed: Number.isInteger(w.seed) ? w.seed : 1 } : {})
  };
}

/** The box they are given, inches at scale 1. */
export const wordsSize = (source) => ({
  w: source.width, h: source.height + (source.height / CAPITAL) * ((source.lines - 1) * LINE + (isHand(source) ? BELOW_HAND : BELOW))
});

const inks = new WeakMap(); // source → its page; sources are never changed in place

/** What prepareInk() gives for a page, with no strokes: what places items asks for no more. `letters`: to draw handwriting with. */
export function wordsInk(source, letters = null) {
  const known = inks.get(source);
  if (known && known.letters === letters) return known;
  const { w, h } = wordsSize(source);
  const page = { x0: 0, y0: 0, x1: w / NCODE_INCH, y1: h / NCODE_INCH };
  const ink = { rotation: 0, paper: null, page, strokes: [], marked: 0, pressed: 0, letters };
  inks.set(source, ink);
  return ink;
}

/**
 * Words in their box as SVG in SHEET_UNITS ('' = none). The one place they are drawn, for the screen, files, small pictures and blocks.
 * @param {{ x: number, y: number, scale?: number }} at  inches
 * @param {{ text?: string, letters?: object|null, ink?: object, lineWidthMm?: number, detail?: number }} [o]  `text`: instead of the source's
 *   own; the rest for handwriting: the letters, the item's look, and as inkPaths() has them
 */
export function wordsSvg(source, at, o = {}) {
  const { text = source.text, letters = null } = o;
  if (isHand(source)) return letters ? handSvg(source, at, { ...o, text }) : '';
  const { x, y, scale = 1 } = at;
  const width = source.width * scale;
  const full = (source.height * scale) / CAPITAL;
  const { lines, size } = fitText(text, { width, size: full, bold: source.bold, lines: source.lines });
  if (!lines.length) return '';
  const [part, anchor] = { left: [0, 'start'], center: [0.5, 'middle'], right: [1, 'end'] }[source.align];
  // On one line they stay on the line they were given, however small; over several they start at the top.
  const first = y + (source.lines === 1 ? full : size) * CAPITAL;
  const out = lines.map((line, i) => textSvg(line, { x: (x + width * part) * U, y: (first + i * size * LINE) * U, size: size * U, bold: source.bold, anchor }));
  return `<g fill="#000" stroke="none" font-family="${SHEET_FONT}">${out.join('')}</g>`;
}

const lookOf = (item, ink, sheet, detail) => ({ letters: ink?.letters, ink: item.ink, lineWidthMm: sheet.lineWidthMm, detail });
/** An item's words. `ink`: its own (wordsInk); `box`: where it is. */
export const itemWordsSvg = (item, ink, box, sheet, detail = 0) => wordsSvg(item.source, { ...box, scale: item.scale }, lookOf(item, ink, sheet, detail));

/** How far an item's handwriting really reaches, inches; null for Arial, which keeps to its box. */
export const itemWordsReach = (item, ink, box, sheet) =>
  (isHandItem(item) && ink?.letters ? handReach(item.source, { ...box, scale: item.scale }, { ...lookOf(item, ink, sheet), text: item.source.text }) : null);
