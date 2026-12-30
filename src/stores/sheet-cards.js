/**
 * The pictures on the cards in the list of sheets, drawn one at a time as their cards come into view and kept until the
 * sheet, or any page or its rotation, changes. A page is read for its picture and let go again.
 */
import { get, derived } from 'svelte/store';
import { lastPageWrite } from './viewer.js';
import { pageOrientations } from './orientation.js';
import { dataRoot } from './settings.js';
import { inkOfSheet } from './sheet-ink.js';
import { lettersRound } from './letters.js';
import { readSheetNow } from './sheet-actions.js';
import { cardSvg } from '$lib/sheets/card.js';

let round = 0;
/** Goes up when pictures drawn before may be out of date. */
export const cardRound = derived([lastPageWrite, pageOrientations, dataRoot, lettersRound], () => ++round);

const kept = new Map(); // sheet id → { key, svg }
let turn = Promise.resolve();

/**
 * @param {{id: string, updated: number}} row  of the list
 * @param {() => boolean} [wanted]  asked when its turn comes
 * @returns {Promise<string>} an SVG, or '' with nothing to show
 */
export function sheetCard({ id, updated }, wanted = () => true) {
  const key = `${updated}:${get(cardRound)}`;
  const mine = turn.then(async () => {
    if (kept.get(id)?.key === key) return kept.get(id).svg;
    if (!wanted()) return '';
    try {
      const sheet = await readSheetNow(id);
      const svg = cardSvg(sheet, await inkOfSheet(sheet), globalThis.devicePixelRatio || 1);
      kept.set(id, { key, svg });
      return svg;
    } catch {
      return ''; // the card still has its name; opening the sheet says what is wrong
    }
  });
  turn = mine;
  return mine;
}
