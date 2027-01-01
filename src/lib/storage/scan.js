/**
 * Folder Scanner — produces the page records the Data Explorer UI expects.
 *
 * Drop-in replacement for src/lib/logseq-scanner.js. Reads from local-store
 * (pages/B###/P##.json) and emits the same record shape the UI components
 * expect, so PageCard / BookAccordion / SavedPagesTab can use it unchanged.
 *
 * v2 perf (#3): the scan is METADATA-ONLY. It builds records straight from the
 * lightweight PageMeta returned by `listPages()` and never loads a page's
 * strokes. Records carry only summary fields (strokeCount, lastUpdated,
 * transcript text, etc.) — NOT the strokes array or the full PageDoc. Each
 * page's strokes load lazily, on demand, when the page is actually opened
 * (Book View spread / thumbnail, "Import Strokes", Editor handoff). This keeps
 * the whole library from staying resident for the entire session.
 */

import { get } from 'svelte/store';
import { log, setSavedPages, setScanning, savedPages, lastScanTime } from '$stores';
import { registerBookIds, setBookAliases } from '$stores/book-aliases.js';
import { dataRoot, dataFolderReady } from '$stores/settings.js';
import { toBookKey, parseBookKey, compareBookKeys } from '$lib/volumes.js';
import { listPages, listNamedPages, getAliases } from './local-store.js';
import { loadOrientations } from '$stores/orientation.js';
import { loadTags } from '$stores/tags.js';
import { loadBookTypes } from '$stores/book-types.js';
import { loadPlanners } from '$stores/planners.js';
import { loadRetimed } from '$stores/retimed.js';
import { normalizeTaskSummary } from '$lib/tasks.js';
import { normalizeSketchSummary } from '$lib/line-kinds.js';

/**
 * Convert a lightweight PageMeta → record shape consumed by PageCard / BookViewer.
 *
 * `pageId` is the per-book-unique file identifier including any letter suffix
 * (e.g. "151b"); `page` is the integer NCode page number, which can collide
 * across suffixed variants. Consumers should key/navigate by `pageId`.
 *
 * Pure (no I/O) so it can be unit-tested. Crucially it does NOT embed strokes /
 * pageDoc / strokeData — those are loaded lazily per page (see load-page.js,
 * page-cache.js).
 *
 * @param {import('./page-doc.js').PageMeta} meta
 */
export function metaToRecord(meta) {
  const { page } = meta;
  // `book` is a BOOK KEY ("388" or "388v2"), taken from the directory name by
  // listAllPages — not a number. Volumes of one notebook are distinct books here.
  const book = toBookKey(meta.book) ?? String(meta.book);
  const parsedBook = parseBookKey(book);
  const pageId = meta.pageId != null ? String(meta.pageId) : String(page);
  const suffix = meta.suffix || '';
  const transcriptionText = meta.transcriptionText || null;
  return {
    pageName: `pages/B${book}/P${pageId}.json`,   // unique per page (incl. suffix)
    book,
    ncodeBook: parsedBook ? parsedBook.ncodeBook : null,
    volume: parsedBook ? parsedBook.volume : 1,
    page,                                          // integer NCode page number
    pageId,                                        // unique-within-book identifier
    suffix,
    strokeCount: meta.strokeCount || 0,
    lastUpdated: meta.lastUpdated || null,
    transcribed: meta.hasTranscription != null ? !!meta.hasTranscription : !!transcriptionText,
    transcriptLineCount: meta.transcriptLineCount || 0,
    // Transcript text is small (no strokes) so it rides along for the Data
    // Explorer preview and full-text search. Strokes/pageDoc are intentionally
    // absent — consumers fetch them lazily via getPage / page-cache.
    transcriptionText,
    // Task lines (v3.4.0): built in main (electron/task-summary.cjs, mirroring
    // lib/tasks.js buildTaskSummary). Small: text and parent line, no strokes.
    tasks: normalizeTaskSummary(meta.tasks),
    // Sketch lines (v3.24.0): `{ id, label, lineIndex }`, at most 20, built in
    // main (electron/task-summary.cjs, mirroring lib/line-kinds.js).
    sketches: normalizeSketchSummary(meta.sketches),
    syncStatus: 'clean'
  };
}

/** The record's index key, `"<book>/<pageId>"` (the same key main and the timeline index use). */
export function recordKey(r) {
  return `${r.book}/${r.pageId != null ? r.pageId : r.page}`;
}

function compareRecords(a, b) {
  return compareBookKeys(a.book, b.book) || (a.page - b.page)
    || String(a.suffix || '').localeCompare(String(b.suffix || ''));
}

/**
 * The scan records after a refresh of named pages (v4.0.2): `fresh` records
 * replace theirs in place, a new page is inserted in the scan's order (book key,
 * page, suffix), and `missing` keys are dropped. Everything else is untouched
 * (same objects). Pure.
 *
 * @param {Array} records  current scan records
 * @param {Array} fresh    records built from the named pages (metaToRecord)
 * @param {string[]} [missing]  keys whose file is gone
 */
export function patchScanRecords(records, fresh, missing = []) {
  const byKey = new Map(fresh.map((r) => [recordKey(r), r]));
  const gone = new Set(missing);
  const out = [];
  for (const r of records) {
    const k = recordKey(r);
    if (gone.has(k)) continue;
    if (byKey.has(k)) { out.push(byKey.get(k)); byKey.delete(k); } else out.push(r);
  }
  for (const r of byKey.values()) {
    let i = out.findIndex((x) => compareRecords(r, x) < 0);
    if (i === -1) i = out.length;
    out.splice(i, 0, r);
  }
  return out;
}

/** Aliases and the small sidecars (rotations, tags, notebook types, retimed ids); never fails the scan. */
async function loadSidecars({ quiet }) {
  try {
    const aliases = await getAliases();
    if (Object.keys(aliases).length > 0) {
      setBookAliases(aliases);
      if (!quiet) log(`Loaded ${Object.keys(aliases).length} book aliases`, 'info');
    }
  } catch (aliasErr) {
    console.warn('Failed to load aliases:', aliasErr);
  }
  await loadOrientations();
  await loadTags();
  await loadBookTypes();
  await loadPlanners();
  await loadRetimed();
}

// Guards against overlapping scans. Several entry points can fire close
// together at startup — the boot preload (App.svelte), the Saved Pages tab's
// data-folder-ready reactive, and Book View's onMount — so coalesce them: the
// first scan runs, the rest no-op and pick up the result reactively.
let scanInFlight = false;

/**
 * Scan the local data folder for smartpen pages and populate the store.
 * Replaces scanSavedPages().
 * @param {{fresh?: boolean}} [opts]  fresh: read every page file again (the Rescan buttons)
 * @returns {Promise<boolean>}
 */
export async function scanLocalPages({ fresh = false } = {}) {
  const root = get(dataRoot);
  const ready = get(dataFolderReady);

  if (!root || !ready) {
    log('Data folder not configured. Set it in Settings.', 'warning');
    return false;
  }

  if (scanInFlight) return false;
  scanInFlight = true;
  setScanning(true);

  try {
    log(`Scanning data folder: ${root}`, 'info');
    await loadSidecars({ quiet: false });

    // List all pages (lightweight metadata — no strokes loaded). This single
    // pass is the whole scan now; we no longer re-read every page with getPage.
    const metaList = await listPages({ fresh });

    if (metaList.length === 0) {
      log('No saved pages found.', 'info');
      setSavedPages([]);
      return true;
    }

    const records = metaList.map(metaToRecord);

    // Register book IDs so aliases UI shows them
    const bookIds = [...new Set(records.map(r => r.book))];
    if (bookIds.length > 0) registerBookIds(bookIds);

    setSavedPages(records);
    log(`Scanned ${records.length} page(s) across ${bookIds.length} book(s)`, 'success');
    return true;
  } catch (err) {
    console.error('Folder scan failed:', err);
    log(`Folder scan failed: ${err.message}`, 'error');
    return false;
  } finally {
    scanInFlight = false;
    setScanning(false);
  }
}

/**
 * After a save (v4.0.2, `refreshAfterSave(pages)`): read only the written pages'
 * records and patch them into the scan, instead of re-reading every page file
 * (which grows with the library: ~1 s at 400 pages). The sidecars reload as in
 * the full scan (they are small). An empty list, or no scan yet, is a full scan.
 * Waits out a scan in flight first: its listing may predate the write.
 *
 * @param {Array<{book, pageId?, page?}>} pages
 * @returns {Promise<boolean>}
 */
export async function refreshScanPages(pages) {
  if (!get(dataRoot) || !get(dataFolderReady)) return false;
  for (let i = 0; i < 50 && scanInFlight; i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  const list = (pages || []).filter((p) => p && p.book != null && (p.pageId ?? p.page) != null);
  if (!list.length || !get(lastScanTime) || scanInFlight) return scanLocalPages();

  try {
    await loadSidecars({ quiet: true });
    const { pages: metas, missing } = await listNamedPages(list);
    const fresh = metas.map(metaToRecord);
    savedPages.update((records) => patchScanRecords(records, fresh, missing));
    if (fresh.length) registerBookIds([...new Set(fresh.map((r) => r.book))]);
    return true;
  } catch (err) {
    console.error('Page refresh failed:', err);
    log(`Could not refresh the saved pages (${err.message}); rescanning`, 'warning');
    return scanLocalPages();
  }
}
