/**
 * Sheets on disk: one JSON file per sheet at <dataRoot>/sheets/<id>.json, beside pages/ so a page scan never reads it
 * (docs/SHEETS-SPEC.md). Node only (fs, path), no Electron: main passes in how to trash a file, and Vitest runs this
 * against a temp folder (src/lib/__tests__/sheet-store.test.js).
 *
 * A sheet crosses to and from the window as TEXT, like a page. The renderer owns its fields (src/lib/sheets/normalize.js);
 * here only the id, the JSON and the version are checked. A file that can't be parsed, or that a newer version wrote, is
 * reported in the list and never written over.
 */
'use strict';

const path = require('path');
const fsp = require('fs').promises;
const { writeFileAtomic, createLock, parseBookKey } = require('./page-store.cjs');

const SHEET_VERSION = 3; // as in src/lib/sheets/normalize.js

// "s" first, so an id is never a Windows device name; no dots or separators, so it can't leave the folder.
const SHEET_ID_RE = /^s[0-9a-z]{6,40}$/;

function requireSheetId(id) {
  if (typeof id !== 'string' || !SHEET_ID_RE.test(id)) throw new Error(`Invalid sheet id: ${id}`);
  return id;
}

function sheetsDir(root) {
  if (!root || typeof root !== 'string') throw new Error('No data folder selected. Pick one in Settings.');
  return path.join(root, 'sheets');
}

function sheetPath(root, id) {
  return path.join(sheetsDir(root), `${requireSheetId(id)}.json`);
}

/** 'ok' | 'newer' | 'corrupt', and the parsed sheet when there is one. */
function parseSheetText(text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return { state: 'corrupt', doc: null };
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc) || !Number.isInteger(doc.version) || doc.version < 1) {
    return { state: 'corrupt', doc: null };
  }
  return { state: doc.version > SHEET_VERSION ? 'newer' : 'ok', doc };
}

/** What the list of sheets shows, without the ink of a frozen one. */
function summarize(id, text, mtimeMs) {
  const { state, doc } = parseSheetText(text);
  if (!doc) return { id, state, updated: mtimeMs, name: '', items: 0, frozen: false, first: null };
  const items = Array.isArray(doc.items) ? doc.items : [];
  // Where a frozen sheet's pages are now, when they moved since (src/lib/sheets/follow.js).
  const now = doc.frozen && Array.isArray(doc.frozen.items) ? doc.frozen.items : items;
  const src = now.map((i) => i && i.source)
    .find((s) => s && ['page', 'sketch', 'strokes'].includes(s.kind) && parseBookKey(s.book) && s.page != null);
  return {
    id,
    state,
    updated: mtimeMs,
    name: typeof doc.name === 'string' ? doc.name : '',
    size: typeof doc.size === 'string' ? doc.size : '',
    landscape: doc.landscape === true,
    items: items.length,
    frozen: !!doc.frozen,
    first: src ? { book: String(src.book), page: String(src.page), ...(src.kind === 'sketch' ? { line: String(src.line) } : {}) } : null
  };
}

/** Every sheet, the last changed first. One that can't be read is listed, saying so. */
async function listSheets(root) {
  const dir = sheetsDir(root);
  let names;
  try {
    names = await fsp.readdir(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  const out = [];
  for (const name of names) {
    const id = name.endsWith('.json') ? name.slice(0, -5) : '';
    if (!SHEET_ID_RE.test(id)) continue;
    const file = path.join(dir, name);
    try {
      const stat = await fsp.stat(file);
      if (!stat.isFile()) continue;
      out.push(summarize(id, await fsp.readFile(file, 'utf8'), stat.mtimeMs));
    } catch (err) {
      if (err.code === 'ENOENT') continue; // deleted while listing
      out.push({ id, state: 'corrupt', updated: 0, name: '', items: 0, frozen: false, first: null });
    }
  }
  return out.sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id));
}

/** The file's text, or null when there is none. */
async function readSheetText(root, id) {
  try {
    return await fsp.readFile(sheetPath(root, id), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

const locks = new Map(); // one lock per file: the check below and its write belong together

function withSheetLock(file, fn) {
  const key = path.resolve(file).toLowerCase();
  if (!locks.has(key)) locks.set(key, createLock());
  return locks.get(key)(fn);
}

/**
 * Write a sheet. `create`: only when the file isn't there yet; otherwise only when it still is, so a late save never
 * brings a deleted sheet back. A corrupt or newer file on disk is left alone.
 */
async function saveSheetText(root, id, text, { create = false } = {}) {
  const file = sheetPath(root, id);
  if (typeof text !== 'string' || parseSheetText(text).state !== 'ok') throw new Error('Not saved: this is not a sheet');
  return withSheetLock(file, async () => { // before anything is awaited, or saves could pass each other
    // Never make the data folder itself: a drive that went away must fail, not come back as an empty folder.
    await fsp.access(root);
    const onDisk = await readSheetText(root, id);
    if (create && onDisk !== null) throw new Error('Not saved: a sheet with this id exists');
    if (!create && onDisk === null) throw new Error('Not saved: the sheet file is gone');
    if (onDisk !== null) {
      const { state } = parseSheetText(onDisk);
      if (state === 'corrupt') throw new Error('Not saved: the sheet file can’t be read, and it is left as it is');
      if (state === 'newer') throw new Error('Not saved: a newer version of the app wrote this sheet');
    }
    await writeFileAtomic(file, text);
    return true;
  });
}

/** Move a sheet to the Recycle Bin (`trash(path)`); there is no permanent delete. */
async function trashSheet(root, id, trash) {
  const file = sheetPath(root, id);
  return withSheetLock(file, async () => {
    try {
      await fsp.access(file);
    } catch {
      return false;
    }
    await trash(file);
    return true;
  });
}

module.exports = {
  SHEET_VERSION, SHEET_ID_RE, requireSheetId, sheetsDir, sheetPath, parseSheetText, listSheets, readSheetText,
  saveSheetText, trashSheet
};
