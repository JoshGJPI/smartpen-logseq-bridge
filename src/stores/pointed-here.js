/**
 * "Pointed here" store (v4.3.0, docs/DATE-REFS-SPEC.md Phase 2): what a Timeline day's list reads.
 *
 * `pointedHereContext` gathers, once per change, what lib/pointed-here.js `pointedHereRows()` needs
 * besides the day's refs: the scan records by page key (line text), and the tag filter with tags,
 * info, hand corrections and lines with ids (stores/tag-scope.js `scopeLines`), so under a tag filter
 * only lines inside the tags' blocks count. No page reads. `refsByDay` (stores/date-refs.js) already
 * keeps only the pages the Timeline's filters leave in (`timelineIndexFiltered`), and its anchors come
 * from the raw index.
 *
 * `openPointedLine(row)` opens a row's page in the Library reader at its line (`openScopeLine`, which
 * goes through `openPageInLibrary`). Since v4.10.0 a row's click is `openPointedSitting(row)` instead:
 * the Timeline on the day the line was written, at the page's sitting (one page read, at the click),
 * as its own Back entry. With no ink on the page that day under the Timeline's filters (`timelineIndexFiltered`) it moves
 * nothing and shows a short toast.
 *
 * v4.8.0: `pointedPanelOn`, the Timeline head's "Pointed here" switch (a display pref, off until
 * switched on): the rows in a column beside each day (viewer/PointedHerePanel.svelte) instead of the
 * inline pill.
 */
import { derived, writable, get } from 'svelte/store';
import { readString, write } from '$lib/safe-storage.js';
import { writtenStartTime, filteredInkOnDay } from '$lib/pointed-here.js';
import { getPage } from '$lib/storage/local-store.js';
import { navigateTo, destination } from './viewer.js';
import { openTimelineAt, timelineTagFilter, timelineIndex, timelineIndexFiltered } from './timeline.js';
import { pushCurrentView } from './view-history.js';
import { debug } from '$lib/debug.js';
import { dayShort } from '$lib/date-refs.js';
import { showToast } from './toast.js';
import { savedPages } from './saved-pages.js';
import { pageTags, tagInfo, tagBlocks } from './tags.js';
import { scopeLines, openScopeLine } from './tag-scope.js';

const keyOf = (r) => `${r.book}/${r.pageId != null ? r.pageId : r.page}`;

const recordsByKey = derived(savedPages, ($pages) => new Map(($pages || []).filter(Boolean).map((r) => [keyOf(r), r])));

/** The context for `pointedHereRows(refs, day, ctx)`. */
export const pointedHereContext = derived(
  [recordsByKey, timelineTagFilter, pageTags, tagInfo, tagBlocks, scopeLines],
  ([records, chosen, $pageTags, info, blocks, lines]) => ({
    records, chosen, pageTags: $pageTags, info, blocks, scopeLines: lines
  })
);

/** Open a "Pointed here" row's page in the Library, at its line. */
export function openPointedLine(row) {
  if (!row || !row.record) return Promise.resolve(false);
  return openScopeLine(row.record, row.lineIndex, row.text);
}

/**
 * Open a "Pointed here" row on the Timeline: the day its line was written, scrolled to and outlining
 * the page's sitting (the line's earliest ink that day). A new Back entry when already on the Timeline.
 */
export async function openPointedSitting(row) {
  if (!row || !row.writtenDay) return false;
  // Only ink the Timeline's filters leave in counts: no move, a short toast, when there is none.
  const pageKey = row.pageKey || `${row.book}/${row.pageId}`;
  if (!filteredInkOnDay(get(timelineIndexFiltered), pageKey, row.writtenDay)) {
    const filtered = !filteredInkOnDay(get(timelineIndex), pageKey, row.writtenDay) ? '' : ' with the current filters';
    showToast({ text: `No strokes exist for ${dayShort(row.writtenDay)} on that page${filtered}.`, ms: 3000 });
    return false;
  }
  let startTime = null;
  try {
    startTime = writtenStartTime(await getPage(row.book, row.pageId), row.lineIndex, row.writtenDay);
  } catch (e) {
    debug('pointed-here: page read failed, opening the day', e);
  }
  const fromTimeline = get(destination) === 'timeline';
  if ((await navigateTo('timeline')) === 'cancelled') return false;
  if (fromTimeline) pushCurrentView();
  openTimelineAt({ day: row.writtenDay, startTime, book: row.book, pageId: row.pageId });
  return true;
}

const PANEL_KEY = 'smartpen-timeline-pointed-panel';

/** The Timeline's "Pointed here" column beside each day (v4.8.0). Off unless switched on. */
export const pointedPanelOn = writable(readString(PANEL_KEY) === 'on');

export function togglePointedPanel() {
  pointedPanelOn.update((on) => {
    write(PANEL_KEY, on ? 'off' : 'on');
    return !on;
  });
}
