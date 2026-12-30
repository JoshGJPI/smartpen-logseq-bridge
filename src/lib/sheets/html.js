/**
 * The sheet as a file (pure): the print document main's print:savePdf turns into the PDF, and the SVG that is saved as it
 * is or drawn into a PNG (raster.js). All of them, and the screen, draw the same inkPaths() with the same transforms.
 *
 * The PDF's @page rule IS the sheet, and the drawing is placed absolutely in a body of exactly that height that clips:
 * anything a hair taller makes Chromium add a page, and shrinking the drawing to avoid that would put it off scale
 * (measured, docs/SHEETS-SPEC.md).
 *
 * White paper and black ink always: no theme token is read here.
 */
import { escapeHtml } from '../print/print-html.js';
import { sheetDims } from './sizes.js';
import { frameSvg } from './frame.js';
import { titleSvg, titleBox } from './titles.js';
import { isWords, itemWordsSvg, itemWordsReach } from './words.js';
import { NCODE_INCH } from '../print/print-layout.js';
import { inkGeo, inkTransform, itemBox, toInk, unionBox, SHEET_UNITS as U } from './layout.js';
import { INK_UNITS, inkPaths, visibleStrokes } from './ink.js';
import { planTiles, tilesOf, TILE_MARGIN } from './tiles.js';

export const PRINT_INK = '#000';

/** A sheet's items that can be drawn: `{ item, ink, geo }`. @param {Set<string>|null} only  ids */
function drawnItems(sheet, inkOf, only) {
  return sheet.items.filter((i) => !only || only.has(i.id)).map((item) => ({ item, ink: inkOf(item) })).filter((d) => d.ink)
    .map((d) => ({ ...d, geo: inkGeo(d.ink, d.item) }));
}

/** An item's widest line on the paper, inches. */
const widestLine = (sheet, { item, ink }) =>
  (Math.max(0, ...inkPaths(ink, item, sheet.lineWidthMm).map((p) => p.width)) / INK_UNITS) * NCODE_INCH * item.scale;

const pathsSvg = (paths) => paths.map((p) => `<path stroke-width="${p.width}" d="${p.d}"/>`).join('');

/** The ink, in SHEET_UNITS. `strokesOf`: which of an item's strokes, for a part of the sheet; `detail`: inkPaths()'s. */
function inkSvg(sheet, items, strokesOf = null, detail = 0) {
  let body = '';
  for (const { item, ink, geo } of items) {
    // A part is given as an item with nothing hidden, at the place of the whole.
    const paths = strokesOf
      ? inkPaths({ ...ink, strokes: strokesOf(item, ink, geo) }, { ...item, hidden: undefined, only: undefined }, sheet.lineWidthMm)
      : inkPaths(ink, item, sheet.lineWidthMm, detail);
    if (paths.length) body += `<g transform="${inkTransform(item, geo)}">${pathsSvg(paths)}</g>`;
  }
  return `<g fill="none" stroke="${PRINT_INK}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}

/** What is printed besides the ink: what the template has, unless only some items are drawn, the titles under them and typed words. `k`: how large the print is. */
const allWordsSvg = (sheet, items, { frame = true, k = 1, detail = 0 } = {}) =>
  (frame ? frameSvg(sheet) : '') + items.map(({ item, ink, geo }) => {
    const box = itemBox(item, geo);
    return isWords(item) ? itemWordsSvg(item, ink, box, sheet, detail) : titleSvg(item, box, k);
  }).join('');

/** What a picture takes in, inches: the paper, or the items `only` names with their lines' whole width. */
export function pictureArea(sheet, inkOf, only = null) {
  const { w, h } = sheetDims(sheet);
  if (!only) return { x: 0, y: 0, w, h };
  const boxes = drawnItems(sheet, inkOf, only).flatMap((d) => {
    const b = itemBox(d.item, d.geo);
    const line = widestLine(sheet, d);
    const title = titleBox(d.item, b);
    return [{ x: b.x - line / 2, y: b.y - line / 2, w: b.w + line, h: b.h + line }, ...[title, itemWordsReach(d.item, d.ink, b, sheet)].filter(Boolean)];
  });
  return boxes.length ? unionBox(boxes) : null;
}

const units = (inches) => Math.round(inches * U * 100) / 100;
const svgOpen = ({ x, y, w, h }, size, more = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${more}viewBox="${[x, y, w, h].map(units).join(' ')}" ${size}>`;

/**
 * The sheet as an SVG file at true size, or, with `px`, for a picture of that many pixels.
 * @param {(item: object) => object|null} inkOf  an item's ink, or null when it can't be drawn
 * @param {{ only?: Set<string>|null, paper?: boolean, px?: {w: number, h: number}|null, detail?: number }} [o]  `paper`: white behind it; `detail`:
 *   only for a small picture on the screen (screenDetail)
 */
export function sheetSvgFile(sheet, inkOf, { only = null, paper = true, px = null, detail = 0 } = {}) {
  const area = pictureArea(sheet, inkOf, only);
  const items = drawnItems(sheet, inkOf, only);
  const size = px ? `width="${px.w}" height="${px.h}" preserveAspectRatio="none"` : `width="${round4(area.w)}in" height="${round4(area.h)}in"`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svgOpen(area, size, 'version="1.1" ')}<title>${escapeHtml(sheet.name)}</title>`
    + (paper ? `<rect x="${units(area.x)}" y="${units(area.y)}" width="${units(area.w)}" height="${units(area.h)}" fill="#fff"/>` : '')
    + `${inkSvg(sheet, items, null, detail)}${allWordsSvg(sheet, items, { frame: !only, detail })}</svg>\n`;
}
const round4 = (n) => Math.round(n * 1e4) / 1e4;

const documentOf = (sheet, w, h, css, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(sheet.name)}</title><style>`
  + `@page{size:${w}in ${h}in;margin:0}html,body{margin:0;padding:0;background:#fff}svg{position:absolute;left:0;top:0;display:block}${css}</style></head><body>${body}</body></html>`;

/** One page, the sheet itself. @param {number} [k]  0.5 = half size: half of every length, line widths too; a scale
 *   stated under an item is that print's */
export function sheetHtml(sheet, inkOf, k = 1) {
  const d = sheetDims(sheet);
  const [w, h] = [d.w * k, d.h * k];
  const items = drawnItems(sheet, inkOf, null);
  return documentOf(sheet, w, h, `body{position:relative;width:${w}in;height:${h}in;overflow:hidden}`,
    `${svgOpen({ x: 0, y: 0, ...d }, `width="${w}in" height="${h}in"`)}${inkSvg(sheet, items)}${allWordsSvg(sheet, items, { k })}</svg>`);
}

/* ---------- Letter pages ---------- */

const line = (x1, y1, x2, y2) => `<path d="M${[x1, y1].map(at).join(' ')}L${[x2, y2].map(at).join(' ')}"/>`;
const at = (inches) => Math.round(inches * U);
/** Marks are this far into the margin, inches: a printer leaves the paper's edge white. */
const TICK = [0.28, 0.46];

function marks({ page, across, down }, t, name) {
  const [a, b] = TICK;
  const ticks = t.cutsX.map((x) => line(x, a, x, b) + line(x, page.h - b, x, page.h - a)).join('')
    + t.cutsY.map((y) => line(a, y, b, y) + line(page.w - b, y, page.w - a, y)).join('');
  // The middle of the bottom margin: which page this is, and a length to check the printer by.
  const y = page.h - 0.3;
  const x = page.w / 2 - 2.6;
  const bar = page.w / 2 + 1.4;
  return `<g fill="none" stroke="${PRINT_INK}" stroke-width="8">${ticks}${line(bar, y - 0.03, bar + 1, y - 0.03)}${line(bar, y - 0.08, bar, y + 0.02)}${line(bar + 1, y - 0.08, bar + 1, y + 0.02)}</g>`
    + `<g font-family="Arial, sans-serif" font-size="100" fill="${PRINT_INK}"><text x="${at(x)}" y="${at(y)}">${escapeHtml(name.length > 28 ? `${name.slice(0, 27)}…` : name)} · across ${t.col + 1} of ${across}, down ${t.row + 1} of ${down} · print at 100%</text>`
    + `<text x="${at(bar + 1.08)}" y="${at(y)}">1 in</text></g>`;
}

/** The sheet at true size over Letter pages (tiles.js). Each page holds only the strokes that reach it; the rest is held once. */
export function tiledHtml(sheet, inkOf) {
  const dims = sheetDims(sheet);
  const plan = planTiles(dims);
  const { page, live } = plan;
  const items = drawnItems(sheet, inkOf, null);
  const size = `width="${page.w}in" height="${page.h}in"`;
  const words = allWordsSvg(sheet, items);
  const once = words && `<defs><g id="words">${words}</g></defs>`;
  const body = tilesOf(dims, plan).map((t, i) => {
    const strokesOf = (item, ink, geo) => {
      const pad = widestLine(sheet, { item, ink });
      const a = toInk(item, geo, t.x - pad, t.y - pad);
      const b = toInk(item, geo, t.x + live.w + pad, t.y + live.h + pad);
      return visibleStrokes(ink, item).filter(({ box }) => box.x1 >= a.x && box.x0 <= b.x && box.y1 >= a.y && box.y0 <= b.y);
    };
    return `<div>${svgOpen({ x: 0, y: 0, ...page }, size)}${i ? '' : once}<clipPath id="t${i}"><rect x="${at(TILE_MARGIN)}" y="${at(TILE_MARGIN)}" width="${at(live.w)}" height="${at(live.h)}"/></clipPath>`
      + `<g clip-path="url(#t${i})"><g transform="translate(${at(TILE_MARGIN - t.x)} ${at(TILE_MARGIN - t.y)})">${inkSvg(sheet, items, strokesOf)}${words && '<use href="#words"/>'}</g></g>${marks(plan, t, sheet.name)}</svg></div>`;
  }).join('');
  return documentOf(sheet, page.w, page.h, `div{position:relative;width:${page.w}in;height:${page.h}in;overflow:hidden;break-after:page}div:last-child{break-after:auto}`, body);
}
