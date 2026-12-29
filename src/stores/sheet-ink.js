/**
 * The ink on the open sheet: its pages, read with getPage() and kept only while the sheet is open.
 *
 * A sheet follows its pages, so a page is read again when anything writes it (`lastPageWrite`) and turned with its display
 * rotation; a frozen sheet draws its own copy and reads nothing. `placedItems` is what the sheet, the On this sheet list and
 * the properties all draw from.
 */
import { writable, derived, get } from 'svelte/store';
import { openSheetId, sheet, selectedItems } from './sheets.js';
import { lastPageWrite } from './viewer.js';
import { pageOrientations } from './orientation.js';
import { resolvePagePaper } from './backgrounds.js';
import { getPage } from '$lib/storage/local-store.js';
import { rotationFor } from '$lib/page-orientation.js';
import { sourceKey } from '$lib/sheets/edits.js';
import { prepareInk } from '$lib/sheets/ink.js';
import { writtenIds } from '$lib/sheets/hide.js';
import { inkGeo, itemBox } from '$lib/sheets/layout.js';

/** `{ "<book>/<page>": { state: 'loading'|'ok'|'missing'|'failed', strokes?, paper?, written?, error? } }`; `written`: writtenIds() */
const pages = writable({});
let generation = 0;

const splitKey = (key) => {
  const at = key.indexOf('/');
  return { book: key.slice(0, at), page: key.slice(at + 1) };
};

/** Read one page. Never throws; what was there stays on screen until the answer comes. */
export async function readSheetPage(key) {
  const gen = generation;
  const { book, page } = splitKey(key);
  pages.update((p) => (p[key] ? p : { ...p, [key]: { state: 'loading' } }));
  let rec;
  try {
    const [doc, paper] = await Promise.all([getPage(book, page), resolvePagePaper(book, page)]);
    rec = doc ? { state: 'ok', strokes: doc.strokes || [], paper: paper ? paper.frame : null, written: writtenIds(doc) } : { state: 'missing' };
  } catch (err) {
    rec = { state: 'failed', error: err?.message || String(err) };
  }
  if (gen === generation) pages.update((p) => ({ ...p, [key]: rec }));
  return rec;
}

/** Every page on a sheet, read again (before a PDF or a freeze, so neither uses an old copy). */
export async function readSheetPages(s) {
  const keys = [...new Set(s.items.map(sourceKey).filter(Boolean))];
  const recs = await Promise.all(keys.map(readSheetPage));
  return Object.fromEntries(keys.map((k, i) => [k, recs[i]]));
}

openSheetId.subscribe(() => {
  generation++;
  pages.set({});
});

sheet.subscribe((s) => {
  if (!s || s.frozen) return;
  const have = get(pages);
  for (const key of new Set(s.items.map(sourceKey))) if (key && !have[key]) readSheetPage(key);
});

lastPageWrite.subscribe((w) => {
  if (!w) return;
  for (const key of Object.keys(get(pages))) if (w.keys.has(key.replace('/', ':'))) readSheetPage(key);
});

const prepared = new WeakMap(); // page record → its ink, per rotation

/** A page record (read, or frozen) as ink. Kept with the record, so an edit of the sheet prepares nothing again. */
export function inkOfPage(rec, rotation) {
  const was = prepared.get(rec);
  if (was && was.rotation === rotation) return was.ink;
  const ink = prepareInk(rec.strokes, { rotation, paper: rec.paper });
  prepared.set(rec, { rotation, ink });
  return ink;
}

/** An item's ink and how that went: `{ state, ink, error }`; 'unknown' = a source this version can't draw. */
function inkState(s, item, $pages, $orientations) {
  const key = sourceKey(item);
  if (!key) return { state: 'unknown', ink: null };
  if (s.frozen) {
    const rec = s.frozen.pages[key];
    return rec ? { state: 'ok', ink: inkOfPage(rec, rec.rotation || 0) } : { state: 'missing', ink: null };
  }
  const rec = $pages[key];
  if (!rec || rec.state !== 'ok') return { state: rec ? rec.state : 'loading', ink: null, error: rec?.error };
  const { book, page } = splitKey(key);
  return { state: 'ok', ink: inkOfPage(rec, rotationFor($orientations, book, page)), written: rec.written };
}

/** The items, bottom first, each with its ink and place: `{ item, state, ink, written, error, geo, box }`. */
export const placedItems = derived([sheet, pages, pageOrientations], ([s, $pages, $orientations]) => (s ? s.items.map((item) => {
  const st = inkState(s, item, $pages, $orientations);
  const geo = inkGeo(st.ink, item);
  return { item, ...st, geo, box: itemBox(item, geo) };
}) : []));

/** The one item selected, as in placedItems, or null (none, or several). */
export const selectedPlaced = derived([placedItems, selectedItems], ([$placed, $sel]) =>
  ($sel.size === 1 ? $placed.find((p) => $sel.has(p.item.id)) || null : null));
