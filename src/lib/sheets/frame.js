/**
 * What a template prints round the drawing (pure), as SVG in SHEET_UNITS: the border, the title strip, the sheet's own
 * title block or the caption. The screen, the PDF and the pictures all draw this same text. Black on white; no theme token.
 */
import { sheetDims, borderOf, borderRule } from './sizes.js';
import { captionOf } from './normalize.js';
import { SHEET_UNITS as U } from './layout.js';
import { blockSvg, fieldOf } from './title-block.js';
import { fitText, textSvg, SHEET_FONT } from './text.js';
import { escapeHtml } from '../print/print-html.js';

export const CAPTION_FONT = "Georgia, 'Times New Roman', serif";

/** Line widths, inches: about 0.9 and 0.3 mm. */
const HEAVY = 0.035;
const FINE = 0.012;

/** The caption's place in SHEET_UNITS, centered in the bottom margin; null with none. */
export function captionPlace(sheet) {
  const text = captionOf(sheet);
  if (!text) return null;
  const { w, h } = sheetDims(sheet);
  const size = Math.max(0.16, Math.min(w, h) * 0.016);
  const mid = Math.max(sheet.marginIn, size * 2) / 2;
  return { text, x: (w / 2) * U, y: (h - mid + size * 0.3) * U, size: size * U };
}

function captionSvg(sheet) {
  const c = captionPlace(sheet);
  return c ? `<text x="${c.x}" y="${c.y}" font-size="${c.size}" font-family="${CAPTION_FONT}" font-style="italic" text-anchor="middle" fill="#000">${escapeHtml(c.text)}</text>` : '';
}

const n = (inches) => Number((inches * U).toFixed(1));

/**
 * The strip's boxes, measured up from the border's bottom line in parts of a 3" strip: the sheet number lowest, where a
 * roll or a stack of prints shows it. Above them the strip is left empty for a stamp.
 */
const CELLS = [
  { id: 'number', label: 'SHEET', from: 0, to: 2.2, size: 1.05, lines: 1, bold: true },
  { id: 'date', label: 'DATE', from: 2.2, to: 3.2, size: 0.2, lines: 1, half: 0 },
  { id: 'drawn', label: 'DRAWN BY', from: 2.2, to: 3.2, size: 0.2, lines: 1, half: 1 },
  { id: 'title', label: 'SHEET TITLE', from: 3.2, to: 5.2, size: 0.26, lines: 3, bold: true },
  { id: 'project', label: 'PROJECT', from: 5.2, to: 8, size: 0.26, lines: 5, bold: true }
];

/** The strip's thin lines and its words. @returns {{ lines: string, words: string }} */
function stripSvg(sheet, b) {
  const { strip } = borderRule(sheet);
  const k = strip / 3;
  let lines = '';
  let words = '';
  for (const c of CELLS) {
    const wide = c.half === undefined ? strip : strip / 2;
    const x = b.strip + (c.half ? strip / 2 : 0);
    const top = b.y1 - c.to * k;
    const bottom = b.y1 - c.from * k;
    if (!c.half) lines += `M${n(b.strip)} ${n(top)}H${n(b.x1)}`;
    else lines += `M${n(x)} ${n(top)}V${n(bottom)}`;
    const pad = 0.15 * k;
    words += textSvg(c.label, { x: n(x + pad), y: n(top + 0.28 * k), size: n(0.12 * k) });
    const { lines: said, size } = fitText(fieldOf(sheet, c.id), { width: wide - 2 * pad, size: c.size * k, bold: c.bold, lines: c.lines });
    const first = c.id === 'number' ? bottom - 0.55 * k : top + (0.28 + 0.16) * k + size;
    said.forEach((line, i) => { words += textSvg(line, { x: n(x + pad), y: n(first + i * size * 1.2), size: n(size), bold: c.bold }); });
  }
  return { lines, words };
}

function borderSvg(sheet) {
  const b = borderOf(sheet);
  const strip = b.strip === null ? null : stripSvg(sheet, b);
  return `<g fill="none" stroke="#000" stroke-width="${n(HEAVY)}"><rect x="${n(b.x0)}" y="${n(b.y0)}" width="${n(b.x1 - b.x0)}" height="${n(b.y1 - b.y0)}"/>`
    + `${strip ? `<path d="M${n(b.strip)} ${n(b.y0)}V${n(b.y1)}"/><path stroke-width="${n(FINE)}" d="${strip.lines}"/>` : ''}</g>${strip ? `<g fill="#000" font-family="${SHEET_FONT}">${strip.words}</g>` : ''}`;
}

/** Everything the sheet's template prints ('' = nothing). */
export function frameSvg(sheet) {
  if (sheet.template === 'caption') return captionSvg(sheet);
  if (sheet.template === 'block') return blockSvg(sheet);
  return ['border', 'strip'].includes(sheet.template) ? borderSvg(sheet) : '';
}
