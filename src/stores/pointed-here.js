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
 * goes through `openPageInLibrary`).
 *
 * v4.8.0: `pointedPanelOn`, the Timeline head's "Pointed here" switch (a display pref, off until
 * switched on): the rows in a column beside each day (viewer/PointedHerePanel.svelte) instead of the
 * inline pill.
 */
import { derived, writable } from 'svelte/store';
import { readString, write } from '$lib/safe-storage.js';
import { savedPages } from './saved-pages.js';
import { timelineTagFilter } from './timeline.js';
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

const PANEL_KEY = 'smartpen-timeline-pointed-panel';

/** The Timeline's "Pointed here" column beside each day (v4.8.0). Off unless switched on. */
export const pointedPanelOn = writable(readString(PANEL_KEY) === 'on');

export function togglePointedPanel() {
  pointedPanelOn.update((on) => {
    write(PANEL_KEY, on ? 'off' : 'on');
    return !on;
  });
}
