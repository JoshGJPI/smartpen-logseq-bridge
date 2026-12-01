/**
 * pen-memory.js: what the pen dialogs say about each notebook on the pen (v3.31.0, V4-07; v4.0.0).
 *
 * The pen lists its notebooks by NCode id ({ Section, Owner, Note }); it knows nothing about volumes.
 * The dialogs name them as the rest of the app does (the notebook's name, every volume of that
 * NCode book) and keep the raw id as secondary text.
 *
 * Manage pen memory deletes notebooks from the pen, which can't be undone, so each one says what the
 * data folder holds of it. Since v4.0.0 the dialog asks the pen for each notebook's page list
 * (`pen-sdk.js` `requestPenPageLists()`; the reply is message type 49, which web_pen_sdk names
 * OFFLINE_DATA_PAGE_LIST) and compares it with the pages in the folder (`comparePenPages`): saved,
 * partly saved or not saved. When the pen doesn't answer (protocol 1, a transfer running, a timeout)
 * the 3.31 folder rule stands: "saved" means the data folder has pages of this NCode book. Either
 * way, new strokes from it still unsaved on the canvas make it risky, and a risky notebook needs its
 * own "Delete anyway" tick.
 *
 * "In the data folder" means a page file with that page number exists in some volume of the NCode
 * book. It doesn't prove that every stroke on the pen's copy of the page was imported.
 */
import { ncodeBookOf, volumeOf, compareBookKeys } from './volumes.js';

/** The pen answers a page-list request with at most this many pages (web_pen_sdk ReqOfflinePageList). */
export const PEN_PAGE_LIST_MAX = 128;

/**
 * @param {{ Note: number|string }} note  a pen note-list entry
 * @param {Array<{ book: string, pageId?: string }>} savedPages  scan records (book keys)
 * @param {Array<{ book: string|number, additions?: any[] }>} [pending]  pendingChanges values
 * @param {Array<number>|null} [penPages]  the pen's page list for it, or null when unknown
 * @returns {{ ncode: string, keys: string[], pages: number, unsaved: number, source: 'pen'|'folder',
 *   kind: 'saved'|'partly'|'none'|'unsaved', risky: boolean }}
 *   keys: the book keys (volumes) of this NCode book in the data folder; pages: their page count;
 *   unsaved: new canvas strokes from it not in the data folder yet. With a page list, also
 *   comparePenPages()'s fields (onPen, inFolder, missing, truncated, empty).
 */
export function penBookStatus(note, savedPages = [], pending = [], penPages = null) {
  const ncode = String(note?.Note ?? '');
  const mine = (savedPages || []).filter((p) => String(ncodeBookOf(String(p.book))) === ncode);
  const keys = [...new Set(mine.map((p) => String(p.book)))].sort(compareBookKeys);
  let unsaved = 0;
  for (const c of pending || []) {
    if (c && String(ncodeBookOf(String(c.book))) === ncode) unsaved += (c.additions || []).length;
  }
  const base = { ncode, keys, pages: mine.length, unsaved };
  if (Array.isArray(penPages)) {
    const cmp = comparePenPages(penPages, mine);
    const kind = unsaved > 0 ? 'unsaved' : cmp.kind;
    return { ...base, ...cmp, source: 'pen', kind, risky: kind !== 'saved' };
  }
  const kind = unsaved > 0 ? 'unsaved' : mine.length ? 'saved' : 'none';
  return { ...base, source: 'folder', kind, risky: kind !== 'saved' };
}

/**
 * The pen's pages of one notebook against the pages of it in the data folder (any volume).
 * @param {Array<number|string>} penPages  the pen's page list for the NCode book
 * @param {Array<{ pageId?: string|number, page?: number }>} folderPages  scan records of that NCode book
 * @returns {{ onPen: number, inFolder: number, missing: number[], truncated: boolean, empty: boolean,
 *   kind: 'saved'|'partly'|'none' }}
 *   inFolder: pen pages with a page file; missing: pen pages without one (sorted); truncated: the
 *   list hit the pen's cap, so pages past it weren't checked; empty: the pen holds no pages of it
 *   (nothing to lose, so 'saved')
 */
export function comparePenPages(penPages, folderPages = []) {
  const have = new Set();
  for (const r of folderPages || []) {
    const n = parseInt(String(r?.pageId ?? r?.page ?? ''), 10);
    if (Number.isFinite(n)) have.add(n);
  }
  const list = Array.isArray(penPages) ? penPages : [];
  const pages = [...new Set(list.map((p) => parseInt(String(p), 10)).filter(Number.isFinite))].sort((a, b) => a - b);
  const missing = pages.filter((p) => !have.has(p));
  const onPen = pages.length;
  const inFolder = onPen - missing.length;
  const kind = missing.length === 0 ? 'saved' : inFolder === 0 ? 'none' : 'partly';
  return { onPen, inFolder, missing, truncated: list.length >= PEN_PAGE_LIST_MAX, empty: onPen === 0, kind };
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

const pg = (n) => `${n} ${n === 1 ? 'page' : 'pages'}`;

/** "P3, P7, P12" or "P3, P7, P12, P15 and 9 more". */
export function missingPagesText(missing = [], max = 4) {
  const shown = missing.slice(0, max).map((p) => `P${p}`).join(', ');
  return missing.length > max ? `${shown} and ${missing.length - max} more` : shown;
}

/** The line beside a notebook in Manage pen memory. */
export function penBookStatusText(status) {
  if (!status) return '';
  if (status.kind === 'unsaved') {
    return `⚠ ${status.unsaved} new ${status.unsaved === 1 ? 'stroke' : 'strokes'} from it on the canvas, not saved yet`;
  }
  if (status.source === 'pen') {
    if (status.empty) return '✓ The pen holds no pages of it';
    const first = status.truncated ? ` (the pen listed only its first ${status.onPen})` : '';
    if (status.kind === 'saved') {
      return status.onPen === 1
        ? `✓ Its page on the pen is in the data folder${first}`
        : `✓ All ${status.onPen} pages on the pen are in the data folder${first}`;
    }
    if (status.kind === 'none') {
      return `⚠ None of its ${pg(status.onPen)} on the pen ${status.onPen === 1 ? 'is' : 'are'} in the data folder. Import from pen first.`;
    }
    const m = status.missing.length;
    return `⚠ ${m} of ${pg(status.onPen)} on the pen ${m === 1 ? 'isn’t' : 'aren’t'} in the data folder `
      + `(${missingPagesText(status.missing)}). Import from pen first.`;
  }
  if (status.kind === 'none') return '⚠ No pages of it in the data folder. Import from pen first.';
  return `✓ ${pg(status.pages)} in the data folder`;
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

/** "Import 1 notebook" / "Import 2 notebooks". */
export const importNotebooksLabel = (n) => `Import ${n} ${n === 1 ? 'notebook' : 'notebooks'}`;

/**
 * The toast after an import from the pen (the Activity Log keeps the details).
 * @param {{ received: number, pages: number, cancelled?: boolean, failed?: number,
 *           tally?: {fresh:number, saved:number, newPages:string[]}|null }} r
 *   received: strokes the pen sent this run; pages: the pages they landed on; failed: notebooks that
 *   failed; tally: importTally() against the data folder (null when the pages couldn't be read)
 */
export function penImportSummary({ received = 0, pages = 0, cancelled = false, failed = 0, tally = null } = {}) {
  const fail = failed ? ` ${failed} ${failed === 1 ? 'notebook' : 'notebooks'} failed (see the Activity Log).` : '';
  const stop = cancelled ? 'Import from pen stopped' : 'Imported from pen';
  if (!received) return `${stop}: no strokes received.${fail}`;
  const n = received.toLocaleString('en-US');
  const strokes = `${n} ${received === 1 ? 'stroke' : 'strokes'}`;
  if (tally) {
    const { fresh = 0, saved = 0, newPages = [] } = tally;
    if (fresh === 0) return `${stop}: ${strokes} on ${pg(pages)}, all already saved.${fail}`;
    const savedText = saved ? `, ${saved.toLocaleString('en-US')} already saved` : '';
    return `${stop}: ${strokes}: ${fresh.toLocaleString('en-US')} new on ${pg(newPages.length)}${savedText}. The new ones are on the canvas, not saved yet.${fail}`;
  }
  return `${stop}: ${strokes} on ${pg(pages)}, on the canvas and not saved yet. Strokes already in the data folder aren't saved twice.${fail}`;
}

/**
 * Which of an import's strokes are new (deferred past Wave 3): a stroke is already saved when its id
 * (`s{startTime}`, as the save writes it) is stored on its page.
 * @param {Map<string, Set<string>>} imported  page key ("388v2/12", the book key after the volume) ->
 *   the ids of the strokes the run put on that page
 * @param {Map<string, Set<string>|null>} disk  page key -> ids stored on it (null / absent: no page file)
 * @returns {{ fresh: number, saved: number, newPages: string[], freshIds: Map<string, Set<string>> }}
 *   newPages: the page keys with at least one new stroke, in the order given
 */
export function importTally(imported, disk) {
  let fresh = 0;
  let saved = 0;
  const newPages = [];
  const freshIds = new Map();
  for (const [key, ids] of imported || []) {
    const stored = disk?.get(key) || null;
    const mine = new Set();
    for (const id of ids || []) {
      if (stored && stored.has(id)) saved++;
      else { fresh++; mine.add(id); }
    }
    if (mine.size) { newPages.push(key); freshIds.set(key, mine); }
  }
  return { fresh, saved, newPages, freshIds };
}

/**
 * Which buttons the import toast offers (V4-07; deferred items after Wave 3). Show new pages when some
 * pages of the run brought nothing new (it hides those on the canvas); Transcribe new when anything
 * is new; Save… when the canvas has unsaved changes after the run (the save dialog then compares
 * with the disk, so it lists only what is new); Show in Editor when strokes came in but the Editor
 * isn't the view on screen and neither new-ink button (which open it) is offered. Never anything for a run that brought
 * nothing.
 * @param {{ received: number, unsaved: boolean, inEditor: boolean,
 *           tally?: {fresh:number, newPages:string[]}|null, pages?: number }} s
 * @returns {Array<'show-new'|'transcribe-new'|'save'|'editor'>}
 */
export function penImportActions({ received = 0, unsaved = false, inEditor = true, tally = null, pages = 0 } = {}) {
  if (!received) return [];
  const out = [];
  if (tally && tally.fresh > 0 && tally.newPages.length < pages) out.push('show-new');
  if (tally && tally.fresh > 0) out.push('transcribe-new');
  if (unsaved) out.push('save');
  if (!inEditor && !out.includes('show-new') && !out.includes('transcribe-new')) out.push('editor');
  return out;
}

/**
 * Pick out one notebook's page list from what the pen sent with message type 49.
 * @param {any} args  the message payload
 * @returns {{ note: string, pages: number[] }|null}  null when it isn't a page list
 */
export function readPenPageList(args) {
  if (!args || typeof args !== 'object' || !Array.isArray(args.Pages)) return null;
  return {
    note: String(args.Note ?? ''),
    pages: args.Pages.map((p) => parseInt(String(p), 10)).filter(Number.isFinite)
  };
}
