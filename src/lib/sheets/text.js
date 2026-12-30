/**
 * Text on a sheet (pure): how wide Arial sets it, so a long project name can be broken over lines or set smaller without a
 * browser to measure it. Widths are the font's own, in 1/1000 of its size, from " " to "~".
 */
import { escapeHtml } from '../print/print-html.js';

export const SHEET_FONT = 'Arial, Helvetica, sans-serif';

const REGULAR = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

/** In the unit `size` is in. Letters beyond the plain ones count as wide ones. */
export function textWidth(text, size, bold = false) {
  let n = 0;
  for (const c of text) n += (bold ? BOLD : REGULAR)[c.codePointAt(0) - 32] ?? 1000;
  return (n / 1000) * size;
}

/** Arial: a capital letter's height, and a line's, in parts of the font size. Handwriting (hand.js) is set to the same. */
export const CAPITAL = 0.716;
export const LINE = 1.2;

function wrap(words, size, measure, width) {
  const lines = [];
  for (const w of words) {
    const longer = lines.length ? [...lines.at(-1), w] : null;
    if (longer && measure(longer, size) <= width) lines[lines.length - 1] = longer;
    else lines.push([w]);
  }
  return lines;
}

/**
 * Words broken over at most `lines` lines no wider than `width`, set smaller when they won't fit otherwise.
 * @param {(words: Array, size: number) => number} measure  how wide words on one line are; in proportion to the size
 * @returns {{ lines: Array[], size: number }}
 */
export function fitWords(words, { width, size, lines = 1, measure }) {
  if (!words.length) return { lines: [], size };
  for (let s = size; s > size * 0.45; s *= 0.94) {
    const out = wrap(words, s, measure, width);
    if (out.length <= lines && out.every((l) => measure(l, s) <= width)) return { lines: out, size: s };
  }
  // One endless word, or far too many: on one line, as small as that takes.
  return { lines: [words], size: Math.min(size, width / measure(words, 1)) };
}

/** fitWords() for text in Arial. @returns {{ lines: string[], size: number }} */
export function fitText(text, { width, size, bold = false, lines = 1 }) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const fit = fitWords(words, { width, size, lines, measure: (list, s) => textWidth(list.join(' '), s, bold) });
  return { lines: fit.lines.map((l) => l.join(' ')), size: fit.size };
}

const r = (n) => Number(n.toFixed(2));
/** A `<text>` with its baseline at y. Everything in the unit of the drawing. */
export const textSvg = (text, { x, y, size, bold = false, anchor = 'start' }) =>
  `<text x="${r(x)}" y="${r(y)}" font-size="${r(size)}"${bold ? ' font-weight="700"' : ''}${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}>${escapeHtml(text)}</text>`;
