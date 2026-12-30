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
import { sourceKey, inkOfSource } from '$lib/sheets/source.js';
import { isSketchLine } from '$lib/line-kinds.js';
import { prepareInk } from '$lib/sheets/ink.js';
import { isWords, isHandItem, wordsInk } from '$lib/sheets/words.js';
import { letterSet, loadLetters } from './letters.js';
import { forgetInk } from '$lib/sheets/ink-painter.js';
import { writtenIds } from '$lib/sheets/hide.js';
import { inkGeo, itemBox, withUnder } from '$lib/sheets/layout.js';
import { underHeight } from '$lib/sheets/titles.js';

/** `{ "<book>/<page>": { state: 'loading'|'ok'|'missing'|'failed', strokes?, paper?, written?, sketches?, error? } }`; `written`: writtenIds(); `sketches`: the ids of its sketch lines */
const pages = writable({});
let generation = 0;

const splitKey = (key) => {
  const at = key.indexOf('/');
  return { book: key.slice(0, at), page: key.slice(at + 1) };
};

/** One page's record, for a sheet that isn't open. Never throws. */
export async function readPageRecord(key) {
  const { book, page } = splitKey(key);
  try {
    const [doc, paper] = await Promise.all([getPage(book, page), resolvePagePaper(book, page)]);
    return doc ? {
      state: 'ok', strokes: doc.strokes || [], paper: paper ? paper.frame : null, written: writtenIds(doc),
      sketches: new Set((doc.transcript?.lines || []).filter(isSketchLine).map((l) => l.id))
    } : { state: 'missing' };
  } catch (err) {
    return { state: 'failed', error: err?.message || String(err) };
  }
}

/** Read one page of the open sheet. Never throws; what was there stays on screen until the answer comes. */
export async function readSheetPage(key) {
  const gen = generation;
  pages.update((p) => (p[key] ? p : { ...p, [key]: { state: 'loading' } }));
  const rec = await readPageRecord(key);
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
  forgetInk();
  pages.set({});
});

sheet.subscribe((s) => {
  if (!s || s.frozen) return;
  if (s.items.some(isHandItem)) loadLetters();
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

/** A source's part of its page. A sketch whose line is still there but has no ink is empty, not gone. */
function partOf(rec, rotation, source) {
  const ink = inkOfSource(inkOfPage(rec, rotation), source);
  if (source.kind !== 'page' && !ink.strokes.length && !rec.sketches?.has(source.line)) return { state: 'missing', ink: null };
  return { state: 'ok', ink, written: rec.written };
}

/** A source's ink from its page's record as read: `{ state, ink, error, gone }`; `gone`: the page itself is. */
export function readInk(rec, source, orientations = get(pageOrientations)) {
  if (!rec || rec.state !== 'ok') return { state: rec ? rec.state : 'loading', ink: null, error: rec?.error, gone: rec?.state === 'missing' };
  return partOf(rec, rotationFor(orientations, source.book, source.page), source);
}

/** An item's ink and how that went; 'unknown' = a source this version can't draw. */
function inkState(s, item, $pages, $orientations, $letters) {
  if (isHandItem(item)) {
    if (s.frozen) return s.frozen.letters ? { state: 'ok', ink: wordsInk(item.source, s.frozen.letters) } : { state: 'missing', ink: null };
    return $letters.set ? { state: 'ok', ink: wordsInk(item.source, $letters.set) } : { state: $letters.state === 'none' ? 'loading' : $letters.state, ink: null, error: $letters.error };
  }
  if (isWords(item)) return { state: 'ok', ink: wordsInk(item.source) };
  const key = sourceKey(item);
  if (!key) return { state: 'unknown', ink: null };
  if (!s.frozen) return readInk($pages[key], item.source, $orientations);
  const rec = s.frozen.pages[key];
  return rec ? partOf(rec, rec.rotation || 0, item.source) : { state: 'missing', ink: null, gone: true };
}

/** The ink of a sheet that isn't open, its pages read now, for lib/sheets/html.js. */
export async function inkOfSheet(s) {
  const keys = s.frozen ? [] : [...new Set(s.items.map(sourceKey).filter(Boolean))];
  const recs = await Promise.all(keys.map(readPageRecord));
  const letters = !s.frozen && s.items.some(isHandItem) ? await loadLetters() : get(letterSet);
  const read = Object.fromEntries(keys.map((k, i) => [k, recs[i]]));
  const inks = new Map(s.items.map((i) => [i.id, inkState(s, i, read, get(pageOrientations), letters).ink]));
  return (item) => inks.get(item.id) || null;
}

/** The items, bottom first, each with its ink and place: `{ item, state, ink, written, error, gone, geo, box }`. */
export const placedItems = derived([sheet, pages, pageOrientations, letterSet], ([s, $pages, $orientations, $letters]) => (s ? s.items.map((item) => {
  const st = inkState(s, item, $pages, $orientations, $letters);
  const geo = inkGeo(st.ink, item);
  return { item, ...st, geo, box: withUnder(itemBox(item, geo), underHeight(item)) };
}) : []));

/** The one item selected, as in placedItems, or null (none, or several). */
export const selectedPlaced = derived([placedItems, selectedItems], ([$placed, $sel]) =>
  ($sel.size === 1 ? $placed.find((p) => $sel.has(p.item.id)) || null : null));
