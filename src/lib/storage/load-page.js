/**
 * Load Page — folder-backed replacement for logseq-import.js.
 *
 * Reads a PageDoc and merges its strokes into the canvas store, mirroring the
 * v1 importStrokesFromFolder() flow:
 *   1. Convert StoredStroke → canvas format (dotArray with dotType/timestamp)
 *   2. Dedupe against existing in-memory strokes by id
 *   3. Update strokes store
 *
 * (The "In canvas" badge in the Saved Pages list is derived from the strokes
 * store, so importing needs no extra bookkeeping to light it up.)
 *
 * The canvas-format conversion matches v1 exactly so downstream code
 * (canvas-renderer, transcript-updater, decorative filter) doesn't care
 * where the strokes came from.
 */

import { get } from 'svelte/store';
import { strokes, log, noteOnDiskStrokeIds } from '$stores';
import { registerBookIds, pageNameNow } from '$stores/book-aliases.js';
import { toBookKey, bookKeyFromPageInfo, pageInfoWithBookKey } from '$lib/volumes.js';
import { getPage } from './local-store.js';
import { countDuplicateStrokes } from './duplicate-strokes.js';

/**
 * Force value injected for pages saved before per-point pressure was persisted.
 * Matches the historical constant so nothing that reads `dot.f` changes behaviour
 * for those pages.
 */
const LEGACY_FLAT_PRESSURE = 100;

/**
 * @param {Object} stroke - either canvas-format (with dotArray) or storage-format (with points)
 * @returns {string}
 */
function getStrokeId(stroke) {
  if (stroke.id) return stroke.id;
  return `s${stroke.startTime}`;
}

/**
 * The in-memory pageInfo for a PageDoc — ONE object, shared by every stroke and
 * every dot of that page.
 *
 * pageInfo is identical for all of them, so spreading a fresh `{ ...pageInfo }`
 * per dot (as this used to) allocated one small object per dot — millions of
 * identical 4-key objects for a large book, which dominated heap use when
 * loading many pages. pageInfo is treated as read-only downstream (canvas
 * render, transcript matching), so a single shared reference is safe.
 *
 * In memory `pageInfo.book` carries the BOOK KEY ("388", "388v2") rather than
 * the numeric id the file stores alongside an optional `volume`. Identity comes
 * from the directory name the caller read this doc from — `doc.pageInfo` is
 * only the fallback, per the same rule graph-index.js documents for the page
 * letter suffix.
 *
 * @param {import('./page-doc.js').PageDoc} doc
 * @param {string|number|null} bookKey
 */
export function canvasPageInfoFor(doc, bookKey = null) {
  const diskPageInfo = (doc && doc.pageInfo) || {};
  const key = toBookKey(bookKey) || bookKeyFromPageInfo(diskPageInfo);
  const pageInfo = key ? pageInfoWithBookKey(diskPageInfo, key) : diskPageInfo;
  return { ...pageInfo };
}

/**
 * Convert StoredStroke[] → canvas format, against an already-resolved pageInfo.
 *
 * Takes the stroke array separately from the doc so a caller can convert a
 * SUBSET of a page — which is what a date-range load does, splitting one page
 * into the strokes it wants on the canvas and the rest, which becomes context
 * ink. Both halves must share the one pageInfo object, hence the split.
 *
 * `extra` is merged onto every produced stroke. It exists for in-memory markers
 * (`contextInk`) and, like the other markers, cannot reach disk: `strokeToStored`
 * builds stored strokes from a fixed key list.
 *
 * @param {Array} storedStrokes
 * @param {Object} sharedPageInfo from canvasPageInfoFor()
 * @param {Object} [extra] fields merged onto each canvas stroke
 * @param {Function} [onProgress] (current, total) => void
 * @returns {Array}
 */
export function storedStrokesToCanvas(storedStrokes, sharedPageInfo, extra = null, onProgress = null) {
  const list = Array.isArray(storedStrokes) ? storedStrokes : [];
  const total = list.length;

  return list.map((s, index) => {
    if (onProgress && (index % 50 === 0 || index === total - 1)) {
      onProgress(index + 1, total);
    }
    const points = s.points || [];
    const stroke = {
      pageInfo: sharedPageInfo,
      startTime: s.startTime,
      endTime: s.endTime,
      // PageDoc carries lineId; in-memory canvas keeps it as blockUuid for
      // compatibility with existing transcript matching code.
      blockUuid: s.lineId || null,
      sketch: !!s.sketch,
      // Only when set: an absent flag means "the canvas has no say", so a page
      // loaded before a Library delete flagged its ink can't clear the flag
      // on its next save (save-page.js syncs only true / false).
      ...(s.textless === true ? { textless: true } : {}),
      dotArray: points.map((p, i) => {
        const [x, y, ts, f] = p;
        let dotType;
        if (i === 0) dotType = 0;                // Pen Down
        else if (i === points.length - 1) dotType = 2; // Pen Up
        else dotType = 1;                        // Pen Move
        return {
          x, y,
          // Real captured force when the file has it (4-element tuples), else
          // LEGACY_FLAT_PRESSURE. The fallback is a constant on purpose: a page
          // written before pressure was persisted has no force data to recover,
          // and an unvarying series is how `hasPressureData()` recognises that
          // and falls back to a flat rendered width.
          f: typeof f === 'number' ? f : LEGACY_FLAT_PRESSURE,
          dotType,
          timestamp: typeof ts === 'number' ? ts : undefined,
          pageInfo: sharedPageInfo
        };
      })
    };
    return extra ? Object.assign(stroke, extra) : stroke;
  });
}

/**
 * Convert a whole PageDoc's strokes → canvas format.
 * @param {import('./page-doc.js').PageDoc} doc
 * @param {Function} [onProgress] (current, total) => void
 * @returns {Array}
 */
function transformStoredToCanvasFormat(doc, bookKey = null, onProgress = null) {
  return storedStrokesToCanvas(doc.strokes, canvasPageInfoFor(doc, bookKey), null, onProgress);
}

/**
 * Merge new strokes into existing, deduplicated by id.
 */
export function mergeCanvasStrokes(existing, incoming) {
  const existingIds = new Set(existing.map(getStrokeId));
  const uniqueNew = [];
  let dupes = 0;
  for (const s of incoming) {
    const id = getStrokeId(s);
    if (existingIds.has(id)) {
      dupes++;
    } else {
      uniqueNew.push(s);
      existingIds.add(id);
    }
  }
  const merged = [...existing, ...uniqueNew].sort((a, b) => {
    const ta = a.startTime || parseInt((a.id || '').slice(1) || '0');
    const tb = b.startTime || parseInt((b.id || '').slice(1) || '0');
    return ta - tb;
  });
  return { strokes: merged, imported: uniqueNew.length, duplicatesSkipped: dupes };
}

/**
 * Import strokes from the local folder PageDoc into the canvas.
 * @param {Object} pageData - Record from the scanner (must have book, page, pageDoc?)
 * @param {Function} [onProgress]
 * @returns {Promise<{success:boolean, imported?:number, duplicatesSkipped?:number, total?:number, error?:string}>}
 */
/**
 * For each (book, page) currently loaded in the canvas, look up the PageDoc
 * on disk and merge in any strokes the canvas doesn't already have.
 * @param {Function} [onProgress] (message, current, total) => void
 */
export async function importStrokesForLoadedPagesFromFolder(onProgress = null) {
  try {
    const current = get(strokes);
    if (current.length === 0) {
      log('No strokes loaded — nothing to merge against', 'warning');
      return { success: false, error: 'No strokes loaded' };
    }

    const loadedPages = new Map();
    for (const s of current) {
      const pi = s.pageInfo || {};
      const book = pi.book || 0, page = pi.page || 0;
      const key = `B${book}/P${page}`;
      if (!loadedPages.has(key)) loadedPages.set(key, { book, page });
    }

    let totalImported = 0, totalDuplicates = 0, pagesProcessed = 0;
    let i = 0;
    for (const [, ref] of loadedPages) {
      i++;
      if (onProgress) onProgress(`Reading ${pageNameNow(ref.book, ref.page)}…`, i, loadedPages.size);
      const doc = await getPage(ref.book, ref.page);
      if (!doc) continue;
      const res = await importStrokesFromFolder({ book: ref.book, page: ref.page, pageDoc: doc });
      if (res.success) {
        totalImported += res.imported || 0;
        totalDuplicates += res.duplicatesSkipped || 0;
        pagesProcessed++;
      }
    }

    const msg = `Opened the saved strokes of the canvas pages: ${totalImported} new ${totalImported === 1 ? 'stroke' : 'strokes'} from ${pagesProcessed} ${pagesProcessed === 1 ? 'page' : 'pages'}`
      + (totalDuplicates > 0 ? ` (${totalDuplicates} duplicates skipped)` : '');
    log(msg, 'success');
    return { success: true, imported: totalImported, duplicatesSkipped: totalDuplicates, pagesProcessed };
  } catch (err) {
    console.error('Failed to import strokes for loaded pages:', err);
    log(`Couldn't open the saved strokes: ${err.message}`, 'error');
    return { success: false, error: err.message };
  }
}

export async function importStrokesFromFolder(pageData, onProgress = null) {
  try {
    // Prefer a doc handed in by the caller; otherwise read lazily. Records from
    // the scanner no longer embed the PageDoc (perf #3), so this read is the
    // normal path. Load by pageId so letter-suffixed variants (P151b) read the
    // correct file rather than collapsing onto the integer-page file.
    let doc = pageData.pageDoc;
    if (!doc) {
      const pageRef = pageData.pageId != null ? pageData.pageId : pageData.page;
      log(`Reading ${pageNameNow(pageData.book, pageRef)}…`, 'info');
      doc = await getPage(pageData.book, pageRef);
      if (!doc) throw new Error(`Page file not found for ${pageNameNow(pageData.book, pageRef)}`);
      // Do NOT stash the doc back onto pageData — these records live in the
      // savedPages store, and caching the strokes there is the residency we're
      // removing. The doc is used locally below and then released.
    }

    // Prime the on-disk stroke-id index for this page, before strokes.set below,
    // so pendingChanges never briefly flags these freshly-loaded strokes as
    // unsaved additions.
    //
    // The book comes from the RECORD, not `doc.pageInfo.book` — the doc stores a
    // numeric book plus a separate `volume`, so reading it here would key the
    // index under volume 1 and make every volume-2 stroke look like an addition.
    const bookKey = toBookKey(pageData.book) || bookKeyFromPageInfo(doc.pageInfo);
    noteOnDiskStrokeIds(
      bookKey,
      doc.pageInfo?.page ?? pageData.page,
      doc.strokes || []
    );

    // Strokes on this page that share an id: the merge below keeps only the
    // first, so the others can't be seen or edited here, and a delete or edit
    // by id would hit them too. Say so; the cleanup is in Settings.
    const sharedIds = countDuplicateStrokes(doc.strokes);
    if (sharedIds > 0) {
      log(`${pageNameNow(pageData.book, pageData.pageId ?? pageData.page)}: ${sharedIds} stroke${sharedIds === 1 ? '' : 's'} share${sharedIds === 1 ? 's' : ''} an id with another and ${sharedIds === 1 ? 'is' : 'are'} hidden in the Editor. `
        + 'Settings → Maintenance → Clean up duplicate strokes…', 'warning');
    }

    const canvasStrokes = transformStoredToCanvasFormat(doc, bookKey, onProgress);
    if (canvasStrokes.length === 0) {
      log(`${pageNameNow(pageData.book, pageData.pageId ?? pageData.page)} has no strokes`, 'info');
      return { success: true, imported: 0, duplicatesSkipped: 0, total: 0 };
    }

    const bookIds = [...new Set(canvasStrokes.map(s => s.pageInfo?.book).filter(Boolean))];
    if (bookIds.length > 0) registerBookIds(bookIds);

    const current = get(strokes);
    const result = mergeCanvasStrokes(current, canvasStrokes);

    // No sync-status stamp here — the "In canvas" badge is derived from the
    // strokes store (canvasPageKeys), so it appears now and disappears the
    // moment these strokes leave the canvas (Clear, save-time removal, …).
    strokes.set(result.strokes);

    const tail = result.duplicatesSkipped > 0
      ? ` (${result.duplicatesSkipped} duplicates skipped)`
      : '';
    log(`Opened ${pageNameNow(pageData.book, pageData.pageId ?? pageData.page)} in the Editor: ${result.imported} ${result.imported === 1 ? 'stroke' : 'strokes'}${tail}`, 'success');

    return {
      success: true,
      imported: result.imported,
      duplicatesSkipped: result.duplicatesSkipped,
      total: result.strokes.length
    };
  } catch (err) {
    console.error('Failed to import strokes from folder:', err);
    log(`Open in Editor failed: ${err.message}`, 'error');
    return { success: false, error: err.message };
  }
}
