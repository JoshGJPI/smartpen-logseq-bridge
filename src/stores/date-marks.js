/**
 * Date marks in the Library reader (v4.4.0, docs/DATE-REFS-SPEC.md Phase 3) and on
 * the Timeline's strips (v4.5.0): the View ▾ switch (decision D7: on by default, the
 * Library reader and the Timeline, never the Editor) and the click that opens a
 * mark's day on the Timeline. What a page's marks are is lib/viewer/date-ink.js
 * (the feed's pick: lib/viewer/feed-date-marks.js), computed from the page the
 * reader or the feed already holds; nothing here reads a page.
 */
import { writable, get } from 'svelte/store';
import { readString, write } from '$lib/safe-storage.js';
import { navigateTo, destination } from './viewer.js';
import { openTimelineAt, timelineRange } from './timeline.js';
import { pushCurrentView } from './view-history.js';
import { setActiveTab } from './ui.js';

const DATE_MARKS_KEY = 'smartpen-date-marks';

/** Date marks shown on the reader's ink. A display pref: on unless switched off. */
export const dateMarksEnabled = writable(readString(DATE_MARKS_KEY) !== 'off');

export function toggleDateMarks() {
  dateMarksEnabled.update((on) => {
    write(DATE_MARKS_KEY, on ? 'off' : 'on');
    return !on;
  });
}

/**
 * Open a mark's day on the Timeline (a week's or month's first day: `from`), through the one
 * route that asks about an unsaved transcript.
 * @param {string} day  day key
 */
export async function openDateMarkDay(day) {
  if (!day) return;
  // From the Timeline itself (v4.5.0) the jump is a new Back / Forward entry: every Timeline view
  // shares one history key, so without the copy Back would lose the day being read.
  const fromTimeline = get(destination) === 'timeline';
  if ((await navigateTo('timeline')) === 'cancelled') return;
  const range = get(timelineRange);
  if (fromTimeline && !(range && range.from === day && range.to === day)) pushCurrentView();
  openTimelineAt({ day });
  setActiveTab('dates');
}
