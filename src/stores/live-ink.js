/**
 * live-ink store — what the pen is writing now, for the Timeline's live window
 * (docs/TIMELINE-LIVE-PEN-SPEC.md; the rules are lib/live-ink.js, pure).
 *
 * The window shows only while a pen is connected and writing strokes dated today. Its strokes are read
 * from the canvas's own store, never copied; all this keeps is which of them the pen wrote in this run
 * of the app (by start time). What has to outlast the component is here too, because the day's first
 * save swaps FeedEmptyDay for FeedDay and the window is mounted again.
 */
import { writable, derived, get } from 'svelte/store';
import { livePhase, liveSitting } from '$lib/live-ink.js';
import { dayKey } from '$lib/timeline.js';
import { strokes } from './strokes.js';
import { deletedIndices, onDiskStrokeIds } from './pending-changes.js';
import { penConnected } from './pen.js';
import { livePenWindow } from './settings.js';

/** Start times of the strokes the pen wrote in this run of the app. */
const liveStarts = new Set();

let lastInkAt = null;  // the last ink's own time
let lastSeenAt = null; // when it arrived

/** Today's day key, kept current while the pen is in use (the feed's empty days read it). */
export const liveToday = writable(dayKey(Date.now()));

/** 'hidden' | 'writing' | 'paused' (livePhase). */
const phase = writable('hidden');

/** Whole page instead of the 300 px window. */
export const liveWhole = writable(false);

/** Where the window looks: { key, top } in the turned page's Ncode units. Not a store: it moves while writing. */
export const livePlace = { key: null, top: 0 };

let clock = null;

// The phase changes with time as well as with ink: a tick a second, only while the window is up.
function refresh() {
  const now = Date.now();
  liveToday.set(dayKey(now));
  const next = get(livePenWindow)
    ? livePhase({ connected: get(penConnected), lastInkAt, lastSeenAt, now })
    : 'hidden';
  phase.set(next);
  if (next === 'hidden') {
    clearInterval(clock);
    clock = null;
  } else if (!clock) {
    clock = setInterval(refresh, 1000);
  }
}

function sawInk(at) {
  lastInkAt = at;
  lastSeenAt = Date.now();
}

/** A live stroke is about to be stored (pen-sdk.js processDot, pen-up). */
export function noteLiveStroke(stroke) {
  liveStarts.add(Number(stroke.startTime));
  sawInk(Number(stroke.endTime) || Number(stroke.startTime));
  refresh();
}

penConnected.subscribe((on) => {
  // Gone with the pen; after a reconnect it waits for new ink, then shows the sitting again.
  if (!on) lastInkAt = lastSeenAt = null;
  refresh();
});
livePenWindow.subscribe(refresh);

/**
 * The window: { shown, phase, today, sitting, page }. `sitting` is liveSitting() without strokes marked
 * for deletion; `page` the one to show, { key, pageInfo, strokes }.
 */
export const liveWindow = derived(
  [phase, liveToday, strokes, deletedIndices],
  ([$phase, $today, $strokes, $deleted]) => {
    const hidden = { shown: false, phase: 'hidden', today: $today, sitting: null, page: null };
    if ($phase === 'hidden') return hidden;
    const kept = $deleted.size ? $strokes.filter((_, i) => !$deleted.has(i)) : $strokes;
    const sitting = liveSitting(kept, liveStarts, $today);
    if (!sitting) return hidden;
    const page = sitting.pages.find((p) => p.key === sitting.last);
    return { shown: true, phase: $phase, today: $today, sitting, page };
  }
);

/** How many of the sitting's strokes aren't on disk yet. A page not read yet counts as not saved. */
export const liveUnsaved = derived([liveWindow, onDiskStrokeIds], ([$live, $disk]) => {
  if (!$live.sitting) return 0;
  let n = 0;
  for (const p of $live.sitting.pages) {
    const stored = $disk.get(`B${p.pageInfo.book}/P${p.pageInfo.page}`);
    for (const s of p.strokes) if (!stored || !stored.has(`s${s.startTime}`)) n++;
  }
  return n;
});
