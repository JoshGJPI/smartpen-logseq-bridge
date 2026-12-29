/** The small picture of a whole sheet on its card in the list (pure): an SVG, its ink no finer than shows. */
import { sheetSvgFile } from './html.js';
import { sheetDims } from './sizes.js';
import { screenDetail } from './ink.js';

/** The longer side, px. */
export const CARD_PX = 150;

/** The paper's size on the card. */
export function cardSize(sheet) {
  const { w, h } = sheetDims(sheet);
  const k = CARD_PX / Math.max(w, h);
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

/** @param {(item: object) => object|null} inkOf  as for sheetSvgFile() */
export function cardSvg(sheet, inkOf, dpr = 1) {
  const px = cardSize(sheet);
  return sheetSvgFile(sheet, inkOf, { paper: false, px, detail: screenDetail((px.w / sheetDims(sheet).w) * dpr) });
}
