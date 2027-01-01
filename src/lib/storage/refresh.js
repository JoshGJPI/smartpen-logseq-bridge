/**
 * refresh — keep the reading views in step with the disk after something
 * outside them changed it.
 *
 * The Library, its thumbnails, the global search and the Timeline all read
 * from in-memory copies: the metadata-only scan (`savedPages`), the reader's
 * LRU page cache, the thumbnail SVG cache and the capture-date index. Before
 * v3.0.0 nothing refreshed them after an Editor save or a data-folder change,
 * so a new page was missing from the Library until Rescan and a re-saved page
 * kept its old ink in the reader.
 *
 *   refreshAfterSave(pages)  an Editor / Create Page save, Claude's edits: drop
 *                            those pages' cached docs and thumbnails, have an
 *                            open reader page read its page again, refresh
 *                            those pages' scan records and dates (v4.0.2)
 *   resetForDataFolder()     a different folder: drop everything read from the
 *                            old one (tags and notebook types too), then load the new one as boot
 *                            does (the scan reloads the sidecars)
 *
 * After a save only the written pages are read again (scan records and dates);
 * a new data folder takes the full scan. Neither reads strokes into the renderer.
 */
import { get } from 'svelte/store';
import {
  isScanning, clearSavedPages, clearViewerSelection, showLibraryGrid, clearReaderFocus,
  setReaderSequence, gridFilters, notePagesWritten
} from '$stores';
import { timelineIndex, loadTimeline, clearTagFilter, clearScopeCache } from '$stores/timeline.js';
import { loadVolumes } from '$stores/volumes.js';
import { clearTags } from '$stores/tags.js';
import { clearRotationsChosen } from '$stores/orientation.js';
import { clearBookTypes } from '$stores/book-types.js';
import { clearPlanners } from '$stores/planners.js';
import { clearRetimed } from '$stores/retimed.js';
import { clearTasks } from '$stores/tasks.js';
import { clearTaskLists } from '$stores/feed-tasks.js';
import { clearDateRefs } from '$stores/date-refs.js';
import { clearSuggestions } from '$stores/tag-suggestions.js';
import { clearSheets } from '$stores/sheets.js';
import { clearLetters } from '$stores/letters.js';
import { clearViewHistory } from '$stores/view-history.js';
import { refreshBackgrounds } from '$stores/backgrounds.js';
import { dataFolderReady } from '$stores/settings.js';
import { scanLocalPages, refreshScanPages } from './scan.js';
import { invalidatePage, clearPageCache } from '$lib/viewer/page-cache.js';
import { thumbs } from '$lib/viewer/thumbs.js';

/**
 * Rescan, waiting out a scan already running (scanLocalPages coalesces, so a
 * call during another scan would return without picking up this change).
 */
async function rescan() {
  for (let i = 0; i < 50 && get(isScanning); i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  await scanLocalPages();
}

/**
 * @param {Array<{book: string|number, pageId?: string|number, page?: number}>} pages  pages just written
 */
export async function refreshAfterSave(pages = []) {
  if (!get(dataFolderReady)) return;
  for (const p of pages) {
    if (!p) continue;
    const pageId = String(p.pageId ?? p.page);
    invalidatePage(String(p.book), pageId);
    thumbs.invalidate(String(p.book), pageId);
  }
  // An open reader page holds its own doc: tell it to read the page again.
  notePagesWritten(pages.filter(Boolean).map((p) => ({ book: String(p.book), pageId: String(p.pageId ?? p.page) })));
  // Only the written pages (v4.0.2): the scan reads their records, the dates
  // index their files; neither lists the folder or reads every page.
  await refreshScanPages(pages);
  await loadTimeline({ silent: true, pages });
}

/** The data folder changed: forget the old folder's data and load the new one. */
export async function resetForDataFolder() {
  clearSheets(); // saves what was waiting to the folder it came from
  clearLetters();
  clearPageCache();
  thumbs.clear();
  clearSavedPages();
  clearTags();
  clearRotationsChosen();
  clearBookTypes();
  clearPlanners();
  clearRetimed();
  clearTasks();
  clearTaskLists();
  clearDateRefs();
  clearSuggestions();
  timelineIndex.set(null);
  clearTagFilter();
  clearScopeCache();
  clearReaderFocus();
  showLibraryGrid(null);
  clearViewerSelection();
  setReaderSequence(null);
  gridFilters.set({});
  clearViewHistory();
  if (!get(dataFolderReady)) return;
  await loadVolumes();
  await rescan();
  refreshBackgrounds();
  await loadTimeline({ silent: true });
}
