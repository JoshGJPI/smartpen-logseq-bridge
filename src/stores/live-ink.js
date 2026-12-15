/**
 * live-ink store — what the pen is writing now, for the Timeline's live window
 * (docs/TIMELINE-LIVE-PEN-SPEC.md; the rules are lib/live-ink.js, pure).
 *
 * The window shows only while a pen is connected and writing strokes dated today. Its strokes are read
 * from the canvas's own store, never copied; all this keeps is which of them the pen wrote in this run
 * of the app (by start time). A dot never goes through a store: liveInkDot() hands it to the window's
 * canvas by plain callback (onLiveStep), and the stores change once at pen-down and once at pen-up. What has to outlast the component is here too, because the day's first
 * save swaps FeedEmptyDay for FeedDay and the window is mounted again.
 */
import { writable, derived, get } from 'svelte/store';
import { createLiveTracker, livePhase, liveSitting } from '$lib/live-ink.js';
import { continuesSitting } from '$lib/timeline-feed.js';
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

/** Where the pen is: { key, pageInfo, startTime, down }, set at pen-down and pen-up, never per dot. */
export const livePen = writable(null);

/** A page picked from the chips; the next stroke goes back to the pen's page. */
export const livePicked = writable(null);

/** The window on the page: 'away' (today isn't in the feed's range), 'out' of view, or 'in'. */
export const liveView = writable('away');

/** Counts requests to scroll the window into view (LiveInkPill). */
export const liveReveal = writable(0);
export const revealLiveWindow = () => liveReveal.update((n) => n + 1);

let seen = null;
/** True the first time the window shows this sitting (by its start), not when it is mounted again. */
export function firstSight(startTime) {
  if (seen === startTime) return false;
  seen = startTime;
  return true;
}

const tracker = createLiveTracker();
const listeners = new Set();

/** Drawing steps (createLiveTracker) as they happen, for the window's canvas. Returns the unsubscribe. */
export function onLiveStep(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The stroke being written, for a canvas opened or repainted in the middle of one. */
export const liveStroke = () => tracker.current();

const hand = (step) => { for (const fn of listeners) fn(step); };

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

/**
 * Every dot from the pen (pen-sdk.js processDot), after its own bookkeeping and with the active volume
 * on `pageInfo`.
 */
export function liveInkDot(dot, pageInfo) {
  const step = tracker.dot(dot, pageInfo);
  if (!step) return;
  if (step.kind === 'start') {
    sawInk(Number(dot.timeStamp));
    livePicked.set(null);
    livePen.set({ key: step.pageKey, pageInfo: step.pageInfo, startTime: step.startTime, down: true });
    refresh();
  } else {
    lastSeenAt = Date.now();
    if (step.kind === 'end' && !step.dropped) livePen.update((p) => ({ ...p, down: false }));
  }
  hand(step);
}

penConnected.subscribe((on) => {
  // Gone with the pen; after a reconnect it waits for new ink, then shows the sitting again.
  if (!on) {
    const step = tracker.abandon(); // the stroke in progress was never stored
    if (step) hand(step);
    lastInkAt = lastSeenAt = null;
    livePen.set(null);
    livePicked.set(null);
  }
  refresh();
});
livePenWindow.subscribe(refresh);

/**
 * The window: { shown, phase, today, sitting, page }. `sitting` is liveSitting() without strokes marked
 * for deletion, plus the page of the stroke in progress (a first stroke opens the window before
 * any is stored); `page` is the one to show, { key, pageInfo, strokes }: picked, else the pen's.
 */
export const liveWindow = derived(
  [phase, liveToday, strokes, deletedIndices, livePen, livePicked],
  ([$phase, $today, $strokes, $deleted, $pen, $picked]) => {
    const hidden = { shown: false, phase: 'hidden', today: $today, sitting: null, page: null };
    if ($phase === 'hidden') return hidden;
    const kept = $deleted.size ? $strokes.filter((_, i) => !$deleted.has(i)) : $strokes;
    const sitting = withOpenStroke(liveSitting(kept, liveStarts, $today), $pen);
    if (!sitting) return hidden;
    const at = (key) => key && sitting.pages.find((p) => p.key === key);
    const page = at($picked) || at($pen && $pen.key) || at(sitting.last);
    return { shown: true, phase: $phase, today: $today, sitting, page };
  }
);

function withOpenStroke(sitting, pen) {
  if (!pen || !pen.down) return sitting;
  const page = { key: pen.key, pageInfo: pen.pageInfo, strokes: [] };
  if (!sitting || !continuesSitting(pen.startTime, sitting.endTime)) {
    return { startTime: pen.startTime, endTime: pen.startTime, count: 0, starts: new Set(), pages: [page], last: pen.key };
  }
  return sitting.pages.some((p) => p.key === pen.key) ? sitting : { ...sitting, pages: [...sitting.pages, page] };
}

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
