/**
 * pen-memory.js: what the pen dialogs say about each notebook on the pen (v3.31.0, V4-07).
 *
 * The pen lists its notebooks by NCode id ({ Section, Owner, Note }); it knows nothing about volumes.
 * The dialogs now name them as the rest of the app does (the notebook's name, every volume of that
 * NCode book) and keep the raw id as secondary text.
 *
 * Manage pen memory deletes notebooks from the pen, which can't be undone, so each one says what the
 * data folder holds of it. The pen's own page list isn't read (its page-list message shares a type
 * number with the transfer's response, and that path is unverified on hardware), so "saved" means:
 * the data folder has pages of this NCode book and the canvas holds no unsaved new strokes from it.
 * Anything else is risky and needs its own "Delete anyway" tick.
 */
import { ncodeBookOf, volumeOf, compareBookKeys } from './volumes.js';

/**
 * @param {{ Note: number|string }} note  a pen note-list entry
 * @param {Array<{ book: string }>} savedPages  scan records (book keys)
 * @param {Array<{ book: string|number, additions?: any[] }>} [pending]  pendingChanges values
 * @returns {{ ncode: string, keys: string[], pages: number, unsaved: number,
 *   kind: 'saved'|'none'|'unsaved', risky: boolean }}
 *   keys: the book keys (volumes) of this NCode book in the data folder; pages: their page count;
 *   unsaved: new canvas strokes from it not in the data folder yet
 */
export function penBookStatus(note, savedPages = [], pending = []) {
  const ncode = String(note?.Note ?? '');
  const mine = (savedPages || []).filter((p) => String(ncodeBookOf(String(p.book))) === ncode);
  const keys = [...new Set(mine.map((p) => String(p.book)))].sort(compareBookKeys);
  let unsaved = 0;
  for (const c of pending || []) {
    if (c && String(ncodeBookOf(String(c.book))) === ncode) unsaved += (c.additions || []).length;
  }
  const kind = unsaved > 0 ? 'unsaved' : mine.length ? 'saved' : 'none';
  return { ncode, keys, pages: mine.length, unsaved, kind, risky: kind !== 'saved' };
}

/**
 * A pen notebook's name: "JPI Dotted", "JPI Dotted (Vol 1, Vol 2)" when it has volumes in the data
 * folder, "Notebook 3017" when it has no name.
 * @param {string} ncode
 * @param {string[]} keys  its book keys in the data folder
 * @param {(key: string) => string|null} nameOf  the alias of a book key, or null
 */
export function penBookName(ncode, keys = [], nameOf = () => null) {
  const base = nameOf(String(ncode)) || keys.map((k) => nameOf(k)).find(Boolean) || `Notebook ${ncode}`;
  const vols = keys.map((k) => volumeOf(k) || 1);
  return vols.length > 1 ? `${base} (${vols.map((v) => `Vol ${v}`).join(', ')})` : base;
}

/** The line beside a notebook in Manage pen memory. */
export function penBookStatusText(status) {
  if (!status) return '';
  if (status.kind === 'unsaved') {
    return `⚠ ${status.unsaved} new ${status.unsaved === 1 ? 'stroke' : 'strokes'} from it on the canvas, not saved yet`;
  }
  if (status.kind === 'none') return '⚠ No pages of it in the data folder. Import from pen first.';
  return `✓ ${status.pages} ${status.pages === 1 ? 'page' : 'pages'} in the data folder`;
}

/**
 * Can the ticked notebooks be deleted? Every risky one needs its own "Delete anyway" tick.
 * @param {Set<number>} selected  indices into the note list
 * @param {Array<{ risky: boolean }>} statuses  by the same index
 * @param {Set<number>} anyway  indices with "Delete anyway" ticked
 */
export function canDeleteFromPen(selected, statuses, anyway) {
  if (!selected || selected.size === 0) return false;
  for (const i of selected) if (statuses[i]?.risky && !anyway.has(i)) return false;
  return true;
}

/** "Delete 1 notebook" / "Delete 3 notebooks". */
export const deleteNotebooksLabel = (n) => `Delete ${n} ${n === 1 ? 'notebook' : 'notebooks'}`;

/**
 * The toast after an import from the pen (the Activity Log keeps the details).
 * @param {{ received: number, pages: number, cancelled?: boolean, failed?: number }} r
 *   received: strokes the pen sent this run; pages: the pages they landed on; failed: notebooks that failed
 */
export function penImportSummary({ received = 0, pages = 0, cancelled = false, failed = 0 } = {}) {
  const fail = failed ? ` ${failed} ${failed === 1 ? 'notebook' : 'notebooks'} failed (see the Activity Log).` : '';
  const stop = cancelled ? 'Import from pen stopped' : 'Imported from pen';
  if (!received) return `${stop}: no strokes received.${fail}`;
  const n = received.toLocaleString('en-US');
  return `${stop}: ${n} ${received === 1 ? 'stroke' : 'strokes'} on ${pages} ${pages === 1 ? 'page' : 'pages'}, on the canvas and not saved yet. Strokes already in the data folder aren't saved twice.${fail}`;
}
