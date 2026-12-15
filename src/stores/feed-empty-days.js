/**
 * The Timeline feed's empty-day headers (v4.10.0, hybrid empty days): which days without ink keep a
 * header, and how far past the range the feed reaches (lib/timeline-feed.js `emptyDayMarks`), from the
 * range, the filtered days and the "Pointed here" refs (lib/pointed-here.js `pointedDaysIn`, the same
 * filters and tag scope as the list). `today` is read again whenever any of those change, and when the
 * pen writes past midnight (`liveToday`), so the live window finds its new day.
 */
import { derived } from 'svelte/store';
import { dayKey } from '$lib/timeline.js';
import { emptyDayMarks } from '$lib/timeline-feed.js';
import { pointedDaysIn } from '$lib/pointed-here.js';
import { timelineRange, timelineDays } from './timeline.js';
import { refsByDay } from './date-refs.js';
import { pointedHereContext } from './pointed-here.js';
import { liveToday } from './live-ink.js';

/** `{ today, marked: Set<string>, ahead: string|null }` */
export const feedEmptyDays = derived(
  [timelineRange, timelineDays, refsByDay, pointedHereContext, liveToday],
  ([$range, $days, $refs, $ctx]) => {
    const today = dayKey(Date.now());
    const marks = emptyDayMarks({
      from: $range.from, to: $range.to, today,
      lastInk: $days.length ? $days[$days.length - 1].day : null,
      pointedDays: (lo, hi) => pointedDaysIn($refs, lo, hi, $ctx)
    });
    return { today, ...marks };
  }
);
