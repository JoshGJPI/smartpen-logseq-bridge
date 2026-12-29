/**
 * The title under an item (pure): `item.under`, `{ number, scale }`, off when absent. The words are the item's own title,
 * in capitals as on a drawing; under them "SCALE: NTS" or, when `scale` is on and a length is known, the drawing scale with
 * "(APPROX.)", as freehand ink is only about to scale.
 *
 * Its size is in inches of paper, whatever the item's enlargement. On a half-size print it is halved with everything else,
 * and the scale stated is the one of that print: a statement next to a drawing is measured against that sheet of paper.
 */
import { SHEET_UNITS as U } from './layout.js';
import { scaleOf, scaleText } from './drawing-scale.js';
import { textSvg, textWidth, fitText, SHEET_FONT } from './text.js';

/** How far below the ink a title reaches, inches. */
export const TITLE_HEIGHT = 0.55;
const CIRCLE = 0.19;
const MIDDLE = 0.3; // the circle's, below the ink
const TITLE = 0.17;
const SCALE = 0.12;
const LINE = 0.014;

export const underHeight = (item) => (item.under ? TITLE_HEIGHT : 0);

/** @param {number} [k]  how large the print is (0.5 = half size) */
export function scaleLine(item, k = 1) {
  const paper = item.under?.scale ? scaleOf(item) : null;
  return paper ? `SCALE: ${scaleText(paper * k).toUpperCase()} (APPROX.)` : 'SCALE: NTS';
}

/** The parts of an item's title, inches: `{ number, words, line, x, y, width }`, x where the text starts, y the circle's middle. */
function titleOf(item, box, k) {
  const number = item.under.number.trim();
  const words = item.title.trim().toUpperCase();
  const line = scaleLine(item, k);
  const x = box.x + (number ? 2 * CIRCLE + 0.12 : 0);
  return { number, words, line, x, y: box.y + box.h + MIDDLE, width: x - box.x + Math.max(textWidth(words, TITLE, true), textWidth(line, SCALE)) };
}

/** The room an item's title takes, `{ x, y, w, h }` in inches, or null. */
export const titleBox = (item, box) => (item.under ? { x: box.x, y: box.y + box.h, w: titleOf(item, box, 1).width, h: TITLE_HEIGHT } : null);

/** Under an item's box, as SVG in SHEET_UNITS ('' = none). The screen, the PDF and the pictures all draw this. */
export function titleSvg(item, box, k = 1) {
  if (!item.under) return '';
  const { number, words, line, x, y } = titleOf(item, box, k);
  let out = '';
  if (number) {
    const cx = box.x + CIRCLE;
    const n = fitText(number, { width: CIRCLE * 1.55, size: 0.22, bold: true });
    out += `<circle cx="${(cx * U).toFixed(1)}" cy="${(y * U).toFixed(1)}" r="${CIRCLE * U}" fill="none" stroke="#000" stroke-width="${LINE * U}"/>`
      + textSvg(n.lines[0], { x: cx * U, y: (y + n.size * 0.36) * U, size: n.size * U, bold: true, anchor: 'middle' });
  }
  if (words) out += textSvg(words, { x: x * U, y: y * U, size: TITLE * U, bold: true });
  out += textSvg(line, { x: x * U, y: (y + (words ? 0.19 : 0.04)) * U, size: SCALE * U });
  return `<g fill="#000" font-family="${SHEET_FONT}">${out}</g>`;
}

/** The number for the next title: one more than the largest there is. */
export const nextNumber = (sheet) => String(Math.max(0, ...sheet.items.map((i) => (/^\d+$/.test(i.under?.number || '') ? Number(i.under.number) : 0))) + 1);
