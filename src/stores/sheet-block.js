/** The open sheet's title block: taken from an SVG file or from another sheet (lib/sheets/title-block.js, block-from-sheet.js). */
import { get } from 'svelte/store';
import { sheet, openSheetId, editSheet } from './sheets.js';
import { inkOfSheet } from './sheet-ink.js';
import { readSheetNow } from './sheet-actions.js';
import { setPaper } from '$lib/sheets/edits.js';
import { readBlock } from '$lib/sheets/title-block.js';
import { blockFromSheet } from '$lib/sheets/block-from-sheet.js';

/** `make(sheet)` → a block; one undo step. @returns {Promise<{ ok: boolean, message: string }>} `message`: what went wrong, or was left out */
async function take(name, make) {
  const id = get(openSheetId);
  const refused = (why) => ({ ok: false, message: `${name} can’t be used. ${why}` });
  try {
    const res = await make(() => get(sheet));
    if (get(openSheetId) !== id || !get(sheet)) return { ok: false, message: '' };
    if (get(sheet).frozen) return refused('This sheet is frozen.');
    if (!res.ok) return refused(res.message);
    editSheet((s) => setPaper(s, { block: res.block, template: 'block' }));
    return { ok: true, message: res.leftOut.length ? `Left out: ${res.leftOut.join(', ')}.` : '' };
  } catch (err) {
    return refused(`It can’t be read: ${err?.message || err}`);
  }
}

/** @param {File} file */
export const takeBlockFile = (file) => take(file.name, async (now) => {
  const text = await file.text();
  return readBlock(text, file.name, now());
});

/** @param {string} name  how to call it when it can't be used  @param {{ keepRoom?: boolean }} [o]  the room set for the block there is now stays */
export const takeBlockSheet = (id, name, { keepRoom = false } = {}) => take(`“${name}”`, async (now) => {
  const maker = await readSheetNow(id);
  const inkOf = await inkOfSheet(maker);
  const res = blockFromSheet(maker, inkOf, now(), id);
  return res.ok && keepRoom ? { ...res, block: { ...res.block, room: now().block.room } } : res;
});
