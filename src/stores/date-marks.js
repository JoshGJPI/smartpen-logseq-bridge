/**
 * Date marks in the Library reader (v4.4.0, docs/DATE-REFS-SPEC.md Phase 3): the
 * View ▾ switch (decision D7: on by default, the Library reader only) and the
 * click that opens a mark's day on the Timeline. What a page's marks are is
 * lib/viewer/date-ink.js, computed by components/viewer/DateMarkLayer.svelte
 * from the page the reader already holds; nothing here reads a page.
 */
import { writable } from 'svelte/store';
import { readString, write } from '$lib/safe-storage.js';
import { navigateTo } from './viewer.js';
import { openTimelineAt } from './timeline.js';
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
  if ((await navigateTo('timeline')) === 'cancelled') return;
  openTimelineAt({ day });
  setActiveTab('dates');
}
