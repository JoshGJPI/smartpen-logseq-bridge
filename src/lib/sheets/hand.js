/**
 * Words in one's own handwriting (pure): the letters of a set (letters.js) laid side by side as strokes, in the room typed words have.
 * They are drawn by inkPaths() like any ink, so their lines follow widthFactor() and the item's own look, and stay sharp at any size.
 *
 * A character the set lacks is set in Arial, as high as the rest. Which copy of a letter is used goes by `source.seed` alone, before
 * the words are broken over lines, so the same words are the same everywhere.
 */
import { NCODE_INCH } from '../print/print-layout.js';
import { SHEET_UNITS as U } from './layout.js';
import { INK_UNITS, inkPaths } from './ink.js';
import { chooser, plainLetters } from './letters.js';
import { fitWords, textSvg, textWidth, SHEET_FONT, CAPITAL, LINE } from './text.js';

/** Between two letters and between two words, in parts of a capital's height. */
const GAP = 0.153;
const SPACE = 0.57;

const laid = new WeakMap(); // source → the last words laid out with it. Neither sources nor letters are ever changed in place.

/**
 * @returns {{ strokes: Array, others: Array<{ ch, x, y }>, unit: number, em: number, reach: object|null }}  in 1/100 Ncode units from the
 *   corner of the words' box; `unit`: inches to one of them; `em`: Arial's size; `reach`: the box round the ink
 */
function layOut(source, letters, text) {
  const was = laid.get(source);
  if (was && was.letters === letters && was.text === text) return was.out;

  const em = letters.cap / CAPITAL;
  const [gap, space] = [GAP * letters.cap, SPACE * letters.cap];
  const pick = chooser(letters, source.seed);
  const words = String(text).trim().split(/\s+/).filter(Boolean).map((word) => {
    let x = -gap;
    const glyphs = plainLetters(word).map((ch) => {
      const own = pick(ch);
      const at = x + gap;
      x = at + (own ? own.w : textWidth(ch, em));
      return { ch, own, at };
    });
    return { glyphs, w: x };
  });
  const across = (list) => list.reduce((n, w) => n + w.w, 0) + space * (list.length - 1);
  const full = source.height / CAPITAL;
  const { lines, size } = fitWords(words, { width: source.width, size: full, lines: source.lines, measure: (list, s) => (across(list) / em) * s });

  const unit = size / em;
  const part = { left: 0, center: 0.5, right: 1 }[source.align];
  const first = ((source.lines === 1 ? full : size) * CAPITAL) / unit;
  const strokes = [];
  const others = [];
  lines.forEach((list, i) => {
    let x = (source.width / unit - across(list)) * part;
    const y = first + i * em * LINE;
    for (const { glyphs, w } of list) {
      for (const { ch, own, at } of glyphs) {
        if (!own) others.push({ ch, x: x + at, y });
        else for (const s of own.strokes) strokes.push(moved(s, Math.round(x + at), Math.round(y)));
      }
      x += w + space;
    }
  });
  const out = { strokes, others, unit, em, reach: reachOf(strokes) };
  laid.set(source, { letters, text, out });
  return out;
}

/** A letter's stroke in its place, as prepareInk() gives one. */
function moved({ xy, f }, dx, dy) {
  const at = xy.map((v, i) => v + (i % 2 ? dy : dx));
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < at.length; i += 2) {
    box.x0 = Math.min(box.x0, at[i] / INK_UNITS);
    box.x1 = Math.max(box.x1, at[i] / INK_UNITS);
    box.y0 = Math.min(box.y0, at[i + 1] / INK_UNITS);
    box.y1 = Math.max(box.y1, at[i + 1] / INK_UNITS);
  }
  return { xy: at, force: f || null, marked: false, box };
}

const reachOf = (strokes) => (strokes.length ? {
  x0: Math.min(...strokes.map((s) => s.box.x0)) * INK_UNITS, y0: Math.min(...strokes.map((s) => s.box.y0)) * INK_UNITS,
  x1: Math.max(...strokes.map((s) => s.box.x1)) * INK_UNITS, y1: Math.max(...strokes.map((s) => s.box.y1)) * INK_UNITS
} : null);

/** The paths, and what they are drawn at: an item as large as the letters are against the page they were written on. */
function drawn(source, scale, { text, letters, ink, lineWidthMm, detail = 0 }) {
  const out = layOut(source, letters, text);
  const item = { scale: ((out.unit * INK_UNITS) / NCODE_INCH) * scale, ink };
  return { ...out, paths: out.strokes.length ? inkPaths({ strokes: out.strokes }, item, lineWidthMm, detail) : [] };
}

const r = (n) => Number(n.toFixed(4));

/** As words.js wordsSvg(), which calls it. */
export function handSvg(source, { x, y, scale = 1 }, o) {
  const { paths, others, unit, em } = drawn(source, scale, o);
  const k = unit * scale * U;
  const ink = paths.length ? `<g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round" transform="matrix(${r(k)} 0 0 ${r(k)} ${r(x * U)} ${r(y * U)})">`
    + `${paths.map((p) => `<path stroke-width="${p.width}" d="${p.d}"/>`).join('')}</g>` : '';
  const arial = others.map((c) => textSvg(c.ch, { x: x * U + c.x * k, y: y * U + c.y * k, size: em * k })).join('');
  return ink + (arial && `<g fill="#000" stroke="none" font-family="${SHEET_FONT}">${arial}</g>`);
}

/** The box round the ink with its lines' whole width, inches, or null: a tall letter goes past the words' own box. */
export function handReach(source, { x, y, scale = 1 }, o) {
  const { reach, paths, unit } = drawn(source, scale, o);
  if (!reach) return null;
  const pad = Math.max(...paths.map((p) => p.width)) / 2;
  const k = unit * scale;
  return { x: x + (reach.x0 - pad) * k, y: y + (reach.y0 - pad) * k, w: (reach.x1 - reach.x0 + 2 * pad) * k, h: (reach.y1 - reach.y0 + 2 * pad) * k };
}
