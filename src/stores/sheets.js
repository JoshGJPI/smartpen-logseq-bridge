/**
 * Sheets (docs/SHEETS-SPEC.md): the list, the open sheet, what is selected on it, its undo stack and its saves.
 *
 * `openSheetId` is the route: setting it (a card, Back / Forward) loads that sheet, null is the list. Every change goes
 * through `editSheet()`: one undo step, and a save a moment later (lib/sheets/autosave.js). A sheet is never "unsaved
 * work": nothing here touches a PageDoc, `markUnsavedChanges()` or stores/edit-history.js. Its ink is in stores/sheet-ink.js,
 * what the buttons do in stores/sheet-actions.js.
 */
import { writable, derived, get } from 'svelte/store';
import { dataRoot, dataFolderReady } from './settings.js';
import { dismissToast } from './toast.js';
import { log } from './ui.js';
import { viewerMode } from './viewer.js';
import { readSheet, serializeSheet } from '$lib/sheets/normalize.js';
import { emptySheetHistory, recordSheet, stepSheet, endMerge } from '$lib/sheets/history.js';
import { createAutosave } from '$lib/sheets/autosave.js';
import { listSheetFiles, readSheetFile, writeSheetFile } from '$lib/storage/sheet-files.js';

/** Every sheet in the folder, or null until read. */
export const sheetList = writable(null);
export const sheetListError = writable('');

/** The sheet the view is on, or null for the list. */
export const openSheetId = writable(null);

/** The open sheet (lib/sheets/normalize.js), or null while it loads or can't be opened. Never change it in place. */
export const sheet = writable(null);

/** Why the open sheet can't be shown, or ''. */
export const sheetProblem = writable('');

/** `{ state: 'saved'|'pending'|'failed', error? }` */
export const sheetSave = writable({ state: 'saved' });

/** The notebook open under Add, session only; null = the one the sheet's last page came from. */
export const sheetAddBook = writable(null);

/** Ids of the items selected on the sheet. */
export const selectedItems = writable(new Set());

const history = writable(emptySheetHistory());
export const canUndoSheet = derived([history, sheet], ([h, s]) => !!s && !s.frozen && h.past.length > 0);
export const canRedoSheet = derived([history, sheet], ([h, s]) => !!s && !s.frozen && h.future.length > 0);

/** The data folder the open sheet came from: its saves go there, whatever the folder is by then. */
let openRoot = '';
let loads = 0;
let undoToastId = null;

const saves = createAutosave({
  write: async (key, job) => {
    await writeSheetFile(job.root, job.id, serializeSheet(job.sheet));
  },
  onState: (s) => {
    if (s.state === 'failed') log(`Sheet not saved: ${s.error}`, 'error');
    sheetSave.set(s);
  }
});
const saveKey = (root, id) => `${root}|${id}`;

/** Write what is waiting now (leaving the view, closing the app, another data folder). True when all is on disk. */
export const flushSheets = () => (saves.waiting() ? saves.flush() : Promise.resolve(true));

let onSheets = false;
viewerMode.subscribe((mode) => {
  if (onSheets && mode !== 'sheets') flushSheets();
  onSheets = mode === 'sheets';
});

/** Drop a deleted sheet's waiting save. */
export const dropSheetSave = (root, id) => saves.drop(saveKey(root, id));

/* ---------- list ---------- */

export async function loadSheetList() {
  const root = get(dataRoot);
  if (!root || !get(dataFolderReady)) return;
  try {
    const list = await listSheetFiles(root);
    if (get(dataRoot) !== root) return;
    sheetList.set(list);
    sheetListError.set('');
  } catch (err) {
    sheetListError.set(err?.message || String(err));
  }
}

/* ---------- open ---------- */

let turn = Promise.resolve();
/** Opening a sheet and changing one that isn't open go one at a time, so neither works from a file the other is about to write. */
function inTurn(fn) {
  const done = turn.then(fn);
  turn = done.catch(() => {});
  return done;
}

function load(id) {
  const n = ++loads;
  dismissUndoToast();
  sheet.set(null);
  sheetProblem.set('');
  selectedItems.set(new Set());
  history.set(emptySheetHistory());
  if (id) inTurn(() => (n === loads ? read(id, n) : null));
}

async function read(id, n) {
  const root = get(dataRoot);
  try {
    await flushSheets();
    // One whose save failed is still here, newer than its file.
    const waiting = saves.peek(saveKey(root, id));
    const text = waiting ? null : await readSheetFile(root, id);
    if (n !== loads) return;
    if (!waiting && text === null) {
      sheetProblem.set('This sheet is gone. It may have been deleted.');
      return;
    }
    const res = waiting ? { ok: true, sheet: waiting.sheet } : readSheet(text);
    if (!res.ok) {
      sheetProblem.set(res.message);
      return;
    }
    openRoot = root;
    sheet.set(res.sheet);
  } catch (err) {
    if (n === loads) sheetProblem.set(`Couldn’t open this sheet: ${err?.message || err}`);
  }
}

let routed = null;
openSheetId.subscribe((id) => {
  if (id === routed) return;
  routed = id;
  load(id);
});

/** Another data folder: save to the old one, then forget it. */
export function clearSheets() {
  const done = flushSheets();
  openSheetId.set(null);
  sheetAddBook.set(null);
  sheetList.set(null);
  sheetListError.set('');
  return done;
}

/* ---------- edit ---------- */

function put(next) {
  sheet.set(next);
  const id = get(openSheetId);
  saves.schedule(saveKey(openRoot, id), { root: openRoot, id, sheet: next });
  // A selection never outlives its item.
  const ids = new Set(next.items.map((i) => i.id));
  selectedItems.update((sel) => ([...sel].every((i) => ids.has(i)) ? sel : new Set([...sel].filter((i) => ids.has(i)))));
}

/**
 * Change the open sheet with one of lib/sheets/edits.js (which refuse what is locked or frozen by handing the sheet back).
 * @param {(sheet: object) => object} fn
 * @param {{ merge?: string|null }} [opts]  changes with the same key in a row are one undo step
 * @returns {boolean} whether it changed
 */
export function editSheet(fn, { merge = null } = {}) {
  const before = get(sheet);
  const next = before && fn(before);
  if (!next || next === before) return false;
  history.update((h) => recordSheet(h, before, merge));
  dismissUndoToast();
  put(next);
  return true;
}

/** End a run of merged changes (a slider let go, a text box left). */
export const endSheetMerge = () => history.update(endMerge);

/** Freeze / Unfreeze: saved, but not a step of the undo stack, which waits as it is while the sheet is frozen. */
export function replaceSheet(next) {
  if (next === get(sheet)) return;
  dismissUndoToast();
  history.update(endMerge);
  put(next);
}

/**
 * Change a sheet whether it is open or not: an open one like any edit, another by its file.
 * @param {(sheet: object) => object} fn  hands back the same sheet for no change
 * @param {{ refs?: boolean }} [opts]  `refs`: what the sheet points at was renamed (stores/sheet-follow.js). Not a step of
 *   its own, and the steps there are follow too, or an undo would bring the old names back.
 * @returns {Promise<boolean>} whether it changed; throws when it can't be read or written
 */
export const changeSheet = (root, id, fn, { refs = false } = {}) => inTurn(async () => {
  const key = saveKey(root, id);
  if (id === get(openSheetId) && root === openRoot && get(sheet)) {
    if (!refs) {
      if (!editSheet(fn)) return false;
    } else {
      history.update((h) => ({ ...h, past: h.past.map(fn), future: h.future.map(fn) }));
      const next = fn(get(sheet));
      if (next === get(sheet)) return false;
      put(next);
    }
  } else {
    let doc = saves.peek(key)?.sheet;
    if (!doc) {
      const text = await readSheetFile(root, id);
      if (text === null) throw new Error('the sheet is gone');
      const res = readSheet(text);
      if (!res.ok) throw new Error(res.message);
      doc = res.sheet;
    }
    const next = fn(doc);
    if (next === doc) return false;
    saves.schedule(key, { root, id, sheet: next });
  }
  await flushSheets();
  if (saves.peek(key)) throw new Error(get(sheetSave).error || 'it could not be written');
  return true;
});

function step(dir) {
  const now = get(sheet);
  if (!now || now.frozen) return false;
  const res = stepSheet(get(history), now, dir);
  if (!res) return false;
  history.set(res.history);
  dismissUndoToast();
  put(res.sheet);
  return true;
}
export const undoSheet = () => step('undo');
export const redoSheet = () => step('redo');

/** The toast about the sheet's last change (its Undo is this stack's last step); it goes as soon as another change makes it untrue. */
export function noteUndoToast(id) {
  undoToastId = id;
}
function dismissUndoToast() {
  if (undoToastId != null) dismissToast(undoToastId);
  undoToastId = null;
}

/* ---------- select ---------- */

/** Select one item, or none with null. */
export function selectItem(id) {
  selectedItems.set(new Set(id == null ? [] : [id]));
}
export const selectItems = (ids) => selectedItems.set(new Set(ids));

/** One more, or one less. */
export function toggleItem(id) {
  selectedItems.update((sel) => {
    const next = new Set(sel);
    if (!next.delete(id)) next.add(id);
    return next;
  });
}
