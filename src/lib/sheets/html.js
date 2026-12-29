/**
 * The sheet as a print document (pure): what main's print:savePdf turns into the PDF. The @page rule IS the sheet, and
 * the drawing is placed absolutely in a body of exactly that height that clips: anything a hair taller makes Chromium
 * add a page, and shrinking the drawing to avoid that would put it off scale (measured, docs/SHEETS-SPEC.md).
 *
 * White paper and black ink always: no theme token is read here.
 */
import { escapeHtml } from '../print/print-html.js';
import { sheetDims } from './sizes.js';
import { captionOf } from './normalize.js';
import { inkGeo, inkTransform, SHEET_UNITS } from './layout.js';
import { inkPaths } from './ink.js';

export const PRINT_INK = '#000';
export const CAPTION_FONT = "Georgia, 'Times New Roman', serif";

/** The caption's place in SHEET_UNITS, centered in the bottom margin; null with none. The screen draws the same. */
export function captionPlace(sheet) {
  const text = captionOf(sheet);
  if (!text) return null;
  const { w, h } = sheetDims(sheet);
  const size = Math.max(0.16, Math.min(w, h) * 0.016);
  const mid = Math.max(sheet.marginIn, size * 2) / 2;
  return { text, x: (w / 2) * SHEET_UNITS, y: (h - mid + size * 0.3) * SHEET_UNITS, size: size * SHEET_UNITS };
}

/** @param {(item: object) => object|null} inkOf  an item's prepareInk(), or null when its page can't be read */
export function sheetSvg(sheet, inkOf) {
  const { w, h } = sheetDims(sheet);
  let body = '';
  for (const item of sheet.items) {
    const ink = inkOf(item);
    if (!ink) continue;
    const paths = inkPaths(ink, item, sheet.lineWidthMm).map((p) => `<path stroke-width="${p.width}" d="${p.d}"/>`).join('');
    if (paths) body += `<g transform="${inkTransform(item, inkGeo(ink, item))}">${paths}</g>`;
  }
  const c = captionPlace(sheet);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w * SHEET_UNITS} ${h * SHEET_UNITS}" width="${w}in" height="${h}in">`
    + `<g fill="none" stroke="${PRINT_INK}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
    + (c ? `<text x="${c.x}" y="${c.y}" font-size="${c.size}" font-family="${CAPTION_FONT}" font-style="italic" text-anchor="middle" fill="${PRINT_INK}">${escapeHtml(c.text)}</text>` : '')
    + '</svg>';
}

export function sheetHtml(sheet, inkOf) {
  const { w, h } = sheetDims(sheet);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(sheet.name)}</title><style>`
    + `@page{size:${w}in ${h}in;margin:0}html,body{margin:0;padding:0;background:#fff}`
    + `body{position:relative;width:${w}in;height:${h}in;overflow:hidden}svg{position:absolute;left:0;top:0;display:block}`
    + `</style></head><body>${sheetSvg(sheet, inkOf)}</body></html>`;
}
