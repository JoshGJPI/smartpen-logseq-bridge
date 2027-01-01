/**
 * The Timeline's Planner column: which days have ink in their own column of a planner's week pages.
 *
 * `plannerDays` is `day → [{ key, book, pageId, rev }]`, empty while the switch is off. A page's days come from its
 * strokes (lib/planner.js inkByDay), so each week page is read once with `getPage()` and remembered as day names only,
 * until the file changes (`rev`: the capture-date index's mtime and size, refreshed after every save) or the planner's
 * dates do. The pages are those the Timeline's filters leave in (`timelineIndexFiltered`): a filtered-out planner shows
 * nothing. Under a tag filter the page's tag decides, not the block: a day's column is shown whole or not at all.
 *
 * The ink itself is read by viewer/PlannerDay.svelte, only for days near the view.
 *
 * `plannerColumns` is what a day shows: its columns with ink, else its blank one (Josh: the hours always show).
 *
 * `listIndex` is what the feed's own list shows: while the columns are on screen, the week pages are left out of it, so
 * nothing shows twice (View ▾ → Planner pages in the list brings them back). Only the list: the strip, the counts and the
 * loads keep every stroke. A page stays in the list when no column can show it: a pane too narrow (`plannerRoom`), a page that
 * couldn't be read, or "Show it this time". `plannerOnlyDays` are the days this leaves without a card.
 */
import { writable, derived } from 'svelte/store';
import { readString, write } from '$lib/safe-storage.js';
import { getPage } from '$lib/storage/local-store.js';
import { dayTotals } from '$lib/timeline.js';
import { inkByDay, weekPageOf, withoutWeekPages, blankColumn } from '$lib/planner.js';
import { debug } from '$lib/debug.js';
import { planners } from './planners.js';
import {
  timelineIndex, timelineIndexFiltered, timelineDays, timelineShowOnce, timelineExcludedBooks, timelineTypeExcludedBooks, timelineTagFilter
} from './timeline.js';

const KEY = 'smartpen-timeline-planner';

const switchedOn = writable(readString(KEY) === 'on');

export function togglePlannerColumn() {
  switchedOn.update((on) => {
    write(KEY, on ? 'off' : 'on');
    return !on;
  });
}

/** Some notebook is a planner: the switch is worth offering. */
export const hasPlanner = derived(planners, ($p) => Object.keys($p).length > 0);

/** The Planner column shows. */
export const plannerShown = derived([switchedOn, hasPlanner], ([$on, $has]) => $on && $has);

const LIST_KEY = 'smartpen-timeline-planner-list';

/** Keep planner week pages in the Timeline's list although their columns show. Off unless switched on. */
export const plannerInList = writable(readString(LIST_KEY) === 'on');

export function togglePlannerInList() {
  plannerInList.update((on) => {
    write(LIST_KEY, on ? 'off' : 'on');
    return !on;
  });
}

/** The feed is wide enough for its side column (set by TimelineFeed). */
export const plannerRoom = writable(false);

/** The week pages to read: `[{ key, book, pageId, rev, memo, boxes }]`. */
function weekPages(index, all) {
  const out = [];
  for (const [key, e] of Object.entries(index.pages || {})) {
    const week = weekPageOf(all, key);
    if (!week) continue;
    const [book, pageId] = key.split('/');
    const rev = `${e.mtimeMs}:${e.size}`;
    out.push({ key, book, pageId, rev, memo: `${rev}:${JSON.stringify(week.planner)}`, boxes: week.page.boxes });
  }
  return out;
}

/** page key → `{ memo, days: string[] }` */
const read = new Map();

const EMPTY = { days: new Map(), unread: new Set() };

const plannerInk = derived(
  [plannerShown, planners, timelineIndexFiltered],
  ([$shown, $planners, $index], set) => {
    if (!$shown || !$index) { set(EMPTY); return undefined; }
    let stopped = false;
    const pages = weekPages($index, $planners);
    const publish = () => {
      const out = new Map();
      const unread = new Set();
      for (const { key, book, pageId, rev, memo } of pages) {
        const have = read.get(key);
        if (!have || have.memo !== memo) { unread.add(key); continue; }
        for (const day of have.days) out.set(day, [...(out.get(day) || []), { key, book, pageId, rev }]);
      }
      set({ days: out, unread });
    };
    (async () => {
      for (const p of pages) {
        if (read.get(p.key)?.memo === p.memo) continue;
        try {
          const doc = await getPage(p.book, p.pageId);
          read.set(p.key, { memo: p.memo, days: Object.keys(inkByDay(doc?.strokes, p.boxes)) });
          if (stopped) return;
        } catch (err) {
          if (stopped) return;
          debug('[planner] read skipped', p.key, err?.message || err);
        }
      }
      publish();
    })();
    return () => { stopped = true; };
  },
  EMPTY
);

/** day → its planner columns. */
export const plannerDays = derived(plannerInk, ($ink) => $ink.days);

/** `(day) => columns` to show beside a day. No blank one under a tag filter, which asks for tagged pages only. */
export const plannerColumns = derived(
  [plannerShown, plannerDays, planners, timelineIndexFiltered, timelineIndex, timelineExcludedBooks, timelineTypeExcludedBooks, timelineTagFilter],
  ([$shown, $days, $planners, $index, $raw, $excluded, $byType, $tags]) => (day) => {
    if (!$shown || !$index) return [];
    const inked = $days.get(day);
    if (inked || $tags.size) return inked || [];
    const blank = blankColumn($planners, day, $index, $raw, new Set([...$excluded, ...$byType].map(String)));
    return blank ? [blank] : [];
  }
);

/** The index the feed's list is made from. */
export const listIndex = derived(
  [timelineIndexFiltered, planners, plannerShown, plannerRoom, plannerInList, plannerInk, timelineShowOnce],
  ([$index, $planners, $shown, $room, $inList, $ink, $once]) => {
    if (!$shown || !$room || $inList) return $index;
    return withoutWeekPages($index, $planners, new Set([...$ink.unread, ...($once ? [`${$once.book}/${$once.pageId}`] : [])]));
  }
);

/** Days whose only ink is on week pages the list leaves out. */
export const plannerOnlyDays = derived([listIndex, timelineIndexFiltered, timelineDays], ([$list, $index, $days]) => {
  if ($list === $index) return new Set();
  const listed = new Set(dayTotals($list).map((d) => d.day));
  return new Set($days.map((d) => d.day).filter((d) => !listed.has(d)));
});
