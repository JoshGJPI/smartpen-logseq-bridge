/**
 * What the Sheets buttons do: make, copy, rename and delete sheets, bring a page in, take items off, line them up, Freeze, Save PDF.
 * Single edits of an item call `editSheet()` with lib/sheets/edits.js straight from their component.
 */
import { get, writable } from 'svelte/store';
import { dataRoot } from './settings.js';
import { confirmAction } from './confirm.js';
import { showToast } from './toast.js';
import { log } from './ui.js';
import { savedPdfToast } from './print.js';
import { pageNameNow } from './book-aliases.js';
import {
  sheet, sheetList, openSheetId, loadSheetList, editSheet, replaceSheet, undoSheet, noteUndoToast, selectItem, selectedItems, flushSheets, dropSheetSave
} from './sheets.js';
import { placedItems, readSheetPage, readSheetPages, inkOfPage } from './sheet-ink.js';
import { pageOrientations } from './orientation.js';
import { rotationFor } from '$lib/page-orientation.js';
import { readSheet, newSheet, newSheetId, serializeSheet } from '$lib/sheets/normalize.js';
import { addPage, removeItems, placeItems, restack, freezeSheet, unfreezeSheet, renameSheet, sourceKey } from '$lib/sheets/edits.js';
import { alignPlaces, spreadPlaces, tidyPlaces } from '$lib/sheets/arrange.js';
import { inkGeo, itemBox } from '$lib/sheets/layout.js';
import { drawArea } from '$lib/sheets/sizes.js';
import { formatInches } from '$lib/sheets/inches.js';
import { sheetHtml } from '$lib/sheets/html.js';
import { readSheetFile, writeSheetFile, trashSheetFile } from '$lib/storage/sheet-files.js';
import { plural } from '$lib/plural.js';

/** 'freeze' | 'pdf' while one runs, else ''. */
export const sheetBusy = writable('');

const fail = (what, err) => {
  const text = `${what}: ${err?.message || err}`;
  log(text, 'error');
  showToast({ text, kind: 'error' });
};

/** An item's name: its own title, else its page. */
export const itemName = (item) => item.title || (sourceKey(item) ? pageNameNow(item.source.book, item.source.page) : 'Item');

/* ---------- the list ---------- */

async function writeNew(doc) {
  const id = newSheetId();
  await writeSheetFile(get(dataRoot), id, serializeSheet(doc), { create: true });
  await loadSheetList();
  return id;
}

/** @param {{name: string, size: string, landscape: boolean}} o */
export async function createSheet(o) {
  try {
    openSheetId.set(await writeNew(newSheet(o)));
    return true;
  } catch (err) {
    fail('Sheet not made', err);
    return false;
  }
}

/** A sheet from its file, or throws saying why it can't be used. */
async function readForChange(id) {
  await flushSheets();
  const text = await readSheetFile(get(dataRoot), id);
  if (text === null) throw new Error('the sheet is gone');
  const res = readSheet(text);
  if (!res.ok) throw new Error(res.message);
  return res.sheet;
}

export async function duplicateSheet(id) {
  try {
    const doc = await readForChange(id);
    await writeNew({ ...doc, name: `${doc.name} copy` });
  } catch (err) {
    fail('Sheet not duplicated', err);
  }
}

/** From the list, or the open sheet (then an undo step like any other). */
export async function renameSheetFile(id, name) {
  if (get(openSheetId) === id && get(sheet)) {
    editSheet((s) => renameSheet(s, name));
    return;
  }
  try {
    const doc = await readForChange(id);
    const next = renameSheet(doc, name);
    if (next !== doc) await writeSheetFile(get(dataRoot), id, serializeSheet(next));
    await loadSheetList();
  } catch (err) {
    fail('Sheet not renamed', err);
  }
}

export async function deleteSheet(id, name) {
  const ok = await confirmAction({
    title: 'Delete this sheet?',
    message: `“${name || 'Sheet'}” goes to the Recycle Bin. The notebook pages on it are not touched.`,
    confirmLabel: 'Delete sheet'
  });
  if (!ok) return;
  const root = get(dataRoot);
  try {
    await dropSheetSave(root, id);
    await trashSheetFile(root, id);
    if (get(openSheetId) === id) openSheetId.set(null);
    showToast({ text: `Deleted “${name || 'Sheet'}”. It is in the Recycle Bin.` });
  } catch (err) {
    fail('Sheet not deleted', err);
  }
  await loadSheetList();
}

/** "Sheet 3": the first free number. */
export function nextSheetName() {
  const names = new Set((get(sheetList) || []).map((s) => s.name));
  let n = 1;
  while (names.has(`Sheet ${n}`)) n++;
  return `Sheet ${n}`;
}

/* ---------- items ---------- */

/** @param {((placed: { box: object }) => {x: number, y: number})|null} [place]  where its corner goes, given the size it comes at */
export async function addPageToSheet(book, page, place = null) {
  const id = get(openSheetId);
  if (!get(sheet) || get(sheet).frozen) return;
  const rec = await readSheetPage(`${book}/${page}`);
  if (get(openSheetId) !== id) return;
  if (rec.state !== 'ok') {
    fail(`${pageNameNow(book, page)} not added`, rec.error || 'the page is gone');
    return;
  }
  const ink = inkOfPage(rec, rotationFor(get(pageOrientations), book, page));
  let added = null;
  editSheet((s) => {
    let res = addPage(s, { book, page }, ink);
    if (place) {
      const item = res.sheet.items.at(-1);
      res = addPage(s, { book, page }, ink, place({ item, box: itemBox(item, inkGeo(ink, item)) }));
    }
    added = res.id;
    return res.sheet;
  });
  if (added) selectItem(added);
}

/** One step, however many; locked ones stay. */
export function removeFromSheet(...ids) {
  const before = get(sheet);
  if (!before || !editSheet((s) => removeItems(s, new Set(ids)))) return;
  const gone = before.items.filter((i) => !get(sheet).items.includes(i));
  noteUndoToast(showToast({
    text: gone.length === 1 ? `Removed ${itemName(gone[0])} from the sheet. Its page is not touched.`
      : `Removed ${gone.length} items from the sheet. Their pages are not touched.`,
    undo: undoSheet
  }));
}

/* ---------- arrange ---------- */

/** Edits of several items by their places: `fn(items as arrange.js takes them, the area inside the margins, the sheet)`. */
function arrange(ids, fn) {
  const placed = get(placedItems);
  const items = placed.filter((p) => !ids || ids.has(p.item.id)).map((p) => ({ id: p.item.id, box: p.box, fixed: p.item.locked }));
  const geo = new Map(placed.map((p) => [p.item.id, p.geo]));
  let places;
  const changed = editSheet((s) => {
    places = s.frozen ? new Map() : fn(items, drawArea(s), s);
    return places ? placeItems(s, (i) => geo.get(i.id) || null, places) : s;
  });
  return { changed, places };
}

export const alignSelected = (how) => arrange(get(selectedItems), (items, area) => alignPlaces(items, how, area)).changed;
export const spreadSelected = (axis) => arrange(get(selectedItems), (items) => spreadPlaces(items, axis)).changed;

export function restackSelected(how) {
  const boxes = new Map(get(placedItems).map((p) => [p.item.id, p.box]));
  return editSheet((s) => restack(s, get(selectedItems), how, (i) => boxes.get(i.id)));
}

/** Every item in rows inside the margins. */
export function tidyUp() {
  const { places } = arrange(null, (items, area, s) => tidyPlaces(items, area, s.spacing));
  if (places === null) {
    showToast({ text: `Not tidied: the items don’t fit inside the margins with ${formatInches(get(sheet).spacing)} between them. Make some smaller, or change the spacing.` });
  }
}

/* ---------- freeze ---------- */

const namesOf = (keys) => keys.map((k) => pageNameNow(...k.split('/'))).join(', ');

export async function freezeOpenSheet() {
  const id = get(openSheetId);
  if (get(sheetBusy) || !get(sheet) || get(sheet).frozen) return;
  sheetBusy.set('freeze');
  try {
    let recs = {};
    // Read until every page now on the sheet is among them: one may be added while the others load.
    while (get(openSheetId) === id && get(sheet).items.some((i) => sourceKey(i) && !recs[sourceKey(i)])) recs = await readSheetPages(get(sheet));
    if (get(openSheetId) !== id || !get(sheet)) return;
    const failed = Object.keys(recs).filter((k) => recs[k].state === 'failed');
    if (failed.length) throw new Error(`${namesOf(failed)} can’t be read now`);
    const sources = Object.fromEntries(Object.entries(recs).map(([k, r]) => [k, r.state === 'ok'
      ? { strokes: r.strokes, paper: r.paper, rotation: rotationFor(get(pageOrientations), ...k.split('/')) } : null]));
    replaceSheet(freezeSheet(get(sheet), sources, new Date().toISOString()));
    // Noted so that unfreezing takes it away; it has no Undo.
    if (await flushSheets()) noteUndoToast(showToast({ text: 'Frozen. The sheet keeps this ink, whatever happens to its pages.', kind: 'success' }));
  } catch (err) {
    fail('Not frozen', err);
  } finally {
    sheetBusy.set('');
  }
}

export async function unfreezeOpenSheet() {
  const id = get(openSheetId);
  const ok = await confirmAction({
    title: 'Unfreeze this sheet?',
    message: 'Its ink follows the notebook pages again, so anything changed on them since shows here. The copy it kept is dropped.',
    confirmLabel: 'Unfreeze'
  });
  if (!ok || get(openSheetId) !== id || !get(sheet)) return;
  replaceSheet(unfreezeSheet(get(sheet)));
  await readSheetPages(get(sheet)); // read before the freeze, or never
}

/* ---------- PDF ---------- */

export async function saveSheetPdf() {
  const id = get(openSheetId);
  if (get(sheetBusy) || !get(sheet)) return;
  sheetBusy.set('pdf');
  try {
    if (!get(sheet).frozen) await readSheetPages(get(sheet));
    if (get(openSheetId) !== id) return;
    const s = get(sheet);
    const placed = new Map(get(placedItems).map((p) => [p.item.id, p]));
    const empty = [...placed.values()].filter((p) => !p.ink);
    if (empty.length && !(await confirmAction({
      title: 'Save without them?',
      message: `${empty.length} ${plural(empty.length, 'item')} can’t be drawn and won’t print: ${empty.map((p) => itemName(p.item)).join(', ')}.`,
      confirmLabel: 'Save PDF',
      destructive: false
    }))) return;
    const api = typeof window !== 'undefined' ? window.printAPI : null;
    if (!api) throw new Error('it needs the desktop app');
    const res = await api.savePdf(sheetHtml(s, (item) => placed.get(item.id).ink), s.name, false);
    if (!res || res.ok === false) throw new Error((res && res.error) || 'it could not be made');
    if (!res.result.canceled) showToast(savedPdfToast(`“${s.name}”`, res.result.path));
  } catch (err) {
    fail('PDF not saved', err);
  } finally {
    sheetBusy.set('');
  }
}
