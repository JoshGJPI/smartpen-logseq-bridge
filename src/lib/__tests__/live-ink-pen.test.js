/**
 * The live pen window against the real pen-sdk.js dot path (docs/TIMELINE-LIVE-PEN-SPEC.md).
 *
 * Where a pen stroke takes you, what stores/live-ink.js makes of it, and that the window can never draw
 * something other than what is kept: the same dots go to pen-sdk.js and to createLiveTracker(). Only
 * the pen hardware (web_pen_sdk) and the clock are faked; the stores are the app's own.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

vi.mock('web_pen_sdk', () => ({
  PenHelper: { pens: [], connectDevice: vi.fn(), scanPen: vi.fn(), disconnect: vi.fn() },
  PenMessageType: { PEN_CONNECTION_SUCCESS: 1, PEN_DISCONNECTED: 4 }
}));

import { PenHelper } from 'web_pen_sdk';
import { initializePenSDK } from '$lib/pen-sdk.js';
import { strokes, clearStrokes, currentPageInfo } from '$stores/strokes.js';
import { markStrokesDeleted, clearDeletedIndices, noteOnDiskStrokeIds } from '$stores/pending-changes.js';
import { destination, navigateTo } from '$stores/viewer.js';
import { livePenWindow } from '$stores/settings.js';
import { volumeRegistry } from '$stores/volumes.js';
import { liveWindow, liveUnsaved, livePicked, liveStroke, onLiveStep } from '$stores/live-ink.js';
import { createLiveTracker } from '$lib/live-ink.js';

const P42 = { section: 3, owner: 1012, book: 388, page: 42 };
const P43 = { ...P42, page: 43 };
const T = new Date(2026, 11, 15, 14, 0).getTime();
const MIN = 60_000;

// Each dot arrives 23 ms after the one before; `skew` is how far the pen's own clock is off.
let skew;
const dot = (dotType, x, y, pageInfo = P42) => ({ dotType, x, y, f: 400, pageInfo });
function pen(d) {
  vi.advanceTimersByTime(23);
  PenHelper.dotCallback('mac', { ...d, timeStamp: Date.now() + skew });
}
const message = (type) => PenHelper.messageCallback('mac', type, {});
function write(pageInfo = P42, x = 10, y = 20) {
  pen(dot(0, -1, -1, pageInfo));
  pen(dot(1, x, y, pageInfo));
  pen(dot(1, x + 1, y, pageInfo));
  pen(dot(2, x + 1, y, pageInfo));
}

beforeEach(() => {
  vi.useFakeTimers({ now: T });
  skew = 0;
  initializePenSDK();
  clearDeletedIndices();
  clearStrokes();
  volumeRegistry.set({ version: 1, active: {} });
  livePenWindow.set(true);
  navigateTo('timeline');
  message(1);
});
afterEach(() => {
  message(4);
  vi.useRealTimers();
});

describe('where a pen stroke takes you', () => {
  it('holds a stroke back from the strokes store until pen-up', () => {
    pen(dot(0, -1, -1));
    for (let i = 0; i < 20; i++) pen(dot(1, 10 + i, 20));
    expect(get(strokes)).toHaveLength(0);
    pen(dot(2, 30, 20));
    expect(get(strokes)).toHaveLength(1);
  });

  it('keeps the Timeline, whose window shows it', () => {
    write();
    expect(get(destination)).toBe('timeline');
    expect(get(liveWindow)).toMatchObject({ shown: true, phase: 'writing', page: { key: '388/42' } });
  });

  it('goes to the Editor from the Library, with the window switched off, and for ink dated another day', () => {
    navigateTo('library');
    write();
    expect(get(destination)).toBe('editor');

    navigateTo('timeline');
    livePenWindow.set(false);
    write();
    expect(get(destination)).toBe('editor');
    expect(get(liveWindow).shown).toBe(false);

    livePenWindow.set(true);
    navigateTo('timeline');
    skew = -400 * 24 * 60 * MIN; // the pen's clock was reset
    write();
    expect(get(destination)).toBe('editor');
    expect(get(liveWindow).shown).toBe(false);
  });

  it('already says which page the pen is on, dot by dot', () => {
    pen(dot(0, -1, -1));
    pen(dot(1, 10, 20, P43));
    expect(get(currentPageInfo).page).toBe(43);
  });
});

describe('when the window shows', () => {
  it('waits for ink, and goes with the pen', () => {
    expect(get(liveWindow).shown).toBe(false);
    write();
    message(4);
    expect(get(liveWindow).shown).toBe(false);
    expect(get(strokes)).toHaveLength(1); // the ink stays on the canvas
    message(1);
    expect(get(liveWindow).shown).toBe(false);
    write();
    expect(get(liveWindow).sitting.count).toBe(2); // the same sitting, picked up again
  });

  it('pauses, then goes after 20 idle minutes by this computer\'s clock', () => {
    const unsub = liveWindow.subscribe(() => {});
    skew = -25 * MIN; // a pen clock running slow is still writing now
    write();
    expect(get(liveWindow).phase).toBe('writing');
    vi.advanceTimersByTime(5000);
    expect(get(liveWindow).phase).toBe('paused');
    vi.advanceTimersByTime(19 * MIN);
    expect(get(liveWindow).phase).toBe('paused');
    vi.advanceTimersByTime(2 * MIN);
    expect(get(liveWindow).shown).toBe(false);
    unsub();
  });

  it('goes at midnight, and the next stroke starts under the new day', () => {
    vi.setSystemTime(new Date(2026, 11, 15, 23, 59, 50));
    write();
    vi.advanceTimersByTime(15_000);
    expect(get(liveWindow).shown).toBe(false);
    write();
    expect(get(liveWindow)).toMatchObject({ shown: true, today: '2026-12-16' });
    expect(get(liveWindow).sitting.count).toBe(1);
  });

  it('goes when its ink is taken off the canvas, and never counts a stroke marked for deletion', () => {
    write();
    write();
    markStrokesDeleted([0]);
    expect(get(liveWindow).sitting.count).toBe(1);
    clearDeletedIndices();
    clearStrokes();
    expect(get(liveWindow).shown).toBe(false);
  });

  it('follows the page, in the active volume, and counts what is not saved', () => {
    volumeRegistry.set({ version: 1, active: { 388: 2 } });
    write();
    write(P43);
    const w = get(liveWindow);
    expect(w.page.key).toBe('388v2/43');
    expect(w.sitting.pages.map((p) => p.key)).toEqual(['388v2/42', '388v2/43']);
    expect(get(liveUnsaved)).toBe(2);
    noteOnDiskStrokeIds('388v2', 42, get(strokes).slice(0, 1));
    expect(get(liveUnsaved)).toBe(1);
  });
});

describe('dots as they arrive', () => {
  it('opens the window at the first real dot, before any stroke is stored', () => {
    pen(dot(0, -1, -1, P42));
    expect(get(liveWindow).shown).toBe(false); // the placeholder's page is the last one used
    pen(dot(1, 10, 20, P43));
    const w = get(liveWindow);
    expect(w).toMatchObject({ shown: true, phase: 'writing', page: { key: '388/43', strokes: [] }, sitting: { count: 0 } });
    expect(get(strokes)).toHaveLength(0);
    pen(dot(2, 10, 20, P43));
    expect(get(liveWindow).page.strokes).toHaveLength(1);
  });

  it('reach the window\'s canvas by callback and change no store between pen-down and pen-up', () => {
    const steps = [];
    const stop = onLiveStep((s) => steps.push(s.kind));
    pen(dot(0, -1, -1));
    pen(dot(1, 10, 20));
    let changes = -2; // each subscribe answers once
    const subs = [liveWindow, strokes].map((s) => s.subscribe(() => { changes++; }));
    for (let i = 0; i < 40; i++) pen(dot(1, 11 + i, 20));
    expect(steps).toEqual(['start', ...Array(40).fill('move')]);
    expect(changes).toBe(0);
    pen(dot(2, 51, 20));
    expect(steps.at(-1)).toBe('end');
    subs.forEach((u) => u());
    stop();
    write();
    expect(steps).toHaveLength(42);
  });

  it('carry the active volume and the stored stroke\'s start time', () => {
    volumeRegistry.set({ version: 1, active: { 388: 2 } });
    const steps = [];
    const stop = onLiveStep((s) => steps.push(s));
    write();
    stop();
    expect(steps.map((s) => s.pageKey)).toEqual(['388v2/42', '388v2/42', '388v2/42']);
    expect(steps.at(-1).startTime).toBe(get(strokes)[0].startTime);
  });

  it('forget the stroke in progress when the pen drops, and take up a whole one after', () => {
    write();
    pen(dot(0, -1, -1));
    pen(dot(1, 10, 20));
    const steps = [];
    const stop = onLiveStep((s) => steps.push(s.kind));
    message(4);
    expect(steps).toEqual(['reset']);
    expect(liveStroke()).toBe(null);
    message(1);
    pen(dot(1, 11, 20)); // the rest of the lost stroke: neither stored nor drawn
    pen(dot(2, 11, 20));
    expect(get(strokes)).toHaveLength(1);
    expect(steps).toEqual(['reset']);
    expect(get(liveWindow).shown).toBe(false);
    stop();
  });

  it('a page picked from the chips holds until the pen writes again', () => {
    write();
    write(P43);
    livePicked.set('388/42');
    expect(get(liveWindow).page.key).toBe('388/42');
    pen(dot(0, -1, -1, P43));
    expect(get(liveWindow).page.key).toBe('388/42');
    pen(dot(1, 10, 20, P43));
    expect(get(liveWindow).page.key).toBe('388/43');
  });

  it('a first stroke after a long pause opens on its own, not under the old sitting', () => {
    write();
    vi.advanceTimersByTime(25 * MIN);
    pen(dot(0, -1, -1, P43));
    pen(dot(1, 10, 20, P43));
    expect(get(liveWindow).sitting.pages.map((p) => p.key)).toEqual(['388/43']);
  });
});

describe('the tracker draws what pen-sdk.js keeps', () => {
  // Every odd sequence the SDK is known to send, in one run.
  const script = () => [
    dot(0, -1, -1), dot(1, 10, 20), dot(1, 11, 21), dot(2, 11, 21),                        // ordinary
    dot(0, -1, -1), dot(0, -1, -1), dot(1, 12, 20), dot(1, 13, 20), dot(2, 13, 20),        // repeated pen-down
    dot(0, -1, -1), dot(2, -1, -1),                                                        // tap, no position
    dot(3, 40, 40), dot(1, 41, 41),                                                        // hover, stray move
    dot(0, -1, -1, P42), dot(1, 5, 5, P43), dot(1, 6, 6, P43), dot(2, 6, 6, P43),          // page turned
    dot(0, -1, -1), dot(1, 7, 7), dot(0, -1, -1), dot(1, 8, 8), dot(1, 9, 9), dot(2, 9, 9), // lost pen-up
    dot(0, 20, 20), dot(1, 21, 21), dot(2, 21, 21),                                        // real pen-down
    dot(0, -1, -1), dot(1, 30, 30), dot(2, 30, 30)                                         // a full stop
  ];

  it('keeps the same strokes, points and pages', () => {
    const tracker = createLiveTracker();
    const drawn = [];
    for (const d of script()) {
      pen(d);
      const step = tracker.dot(d);
      if (step?.kind === 'end' && !step.dropped) drawn.push({ page: step.pageKey, points: step.points });
    }
    const kept = get(strokes).map((s) => ({
      page: `${s.pageInfo.book}/${s.pageInfo.page}`,
      points: s.dotArray.map(({ x, y }) => ({ x, y }))
    }));
    expect(kept).toHaveLength(6);
    expect(drawn).toEqual(kept);
  });
});
