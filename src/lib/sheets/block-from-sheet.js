/**
 * A sheet used as another one's title block (pure). What is on it becomes the block's drawing by way of the SVG it is exported as, so it
 * is cleaned like any file; its words go along as they are (`block.texts`), or a long project name could not be broken over lines.
 * The block is a copy: `from` only says which sheet can be asked for it again.
 */
import { sheetSvgFile } from './html.js';
import { sheetDims } from './sizes.js';
import { isWords, isHand, isHandItem } from './words.js';
import { lettersFor } from './letters.js';
import { itemBox, inkGeo } from './layout.js';
import { readBlock } from './title-block.js';

/**
 * @param {object} maker  the sheet to use
 * @param {(item: object) => object|null} inkOf  its items' ink
 * @param {object} sheet  the one that gets it
 * @param {string} id  the maker's
 * @returns {{ ok: true, block: object, leftOut: string[] } | { ok: false, message: string }}
 */
export function blockFromSheet(maker, inkOf, sheet, id) {
  if (maker.template === 'block') return { ok: false, message: 'It has a title block of its own. Use that one’s sheet or file instead.' };
  const lost = maker.items.filter((i) => !inkOf(i)).length;
  if (lost) return { ok: false, message: `${lost} of its items can’t be drawn. Open it and see to them first.` };
  const words = maker.items.filter((i) => isWords(i) && i.source.text.trim());
  const rest = { ...maker, items: maker.items.filter((i) => !isWords(i)) };
  if (!rest.items.length && !words.length) return { ok: false, message: 'There is nothing on it yet.' };

  const texts = words.map((item) => {
    const { x, y } = itemBox(item, inkGeo(inkOf(item), item));
    const { kind: _, ...source } = item.source;
    return { ...source, x, y, scale: item.scale, ...(isHand(source) ? { ink: item.ink, lineWidthMm: maker.lineWidthMm } : {}) };
  });
  const byHand = words.filter(isHandItem);
  const letters = byHand.length ? lettersFor(inkOf(byHand[0]).letters, byHand.map((i) => i.source.text)) : null;
  const { w, h } = sheetDims(maker);
  const res = readBlock(sheetSvgFile(rest, inkOf, { paper: false }), maker.name, sheet, { texts, letters });
  if (!res.ok) return /too (large|detailed)/.test(res.message) ? { ok: false, message: 'There is too much ink on it for a title block.' } : res;
  return { ...res, block: { ...res.block, w, h, from: id } };
}
