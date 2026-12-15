/**
 * The live pen window against the real pen-sdk.js dot path (docs/TIMELINE-LIVE-PEN-SPEC.md).
 *
 * Two jobs. It records what the app does today, which the window has to change on purpose: ink is
 * not in any store until pen-up, and the first dot takes you off the Timeline. And it feeds the same
 * dots to pen-sdk.js and to createLiveTracker(), so the window can never draw something other than
 * what is kept. Only the pen hardware (web_pen_sdk) is faked; the stores are the app's own.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';

vi.mock('web_pen_sdk', () => ({
  PenHelper: { pens: [], connectDevice: vi.fn(), scanPen: vi.fn(), disconnect: vi.fn() },
  PenMessageType: {}
}));

import { PenHelper } from 'web_pen_sdk';
import { initializePenSDK } from '$lib/pen-sdk.js';
import { strokes, clearStrokes, currentPageInfo } from '$stores/strokes.js';
import { destination, navigateTo } from '$stores/viewer.js';
import { createLiveTracker } from '$lib/live-ink.js';

const P42 = { section: 3, owner: 1012, book: 388, page: 42 };
const P43 = { ...P42, page: 43 };
let clock;
const dot = (dotType, x, y, pageInfo = P42) => ({ dotType, x, y, f: 400, pageInfo, timeStamp: (clock += 23) });
const pen = (d) => PenHelper.dotCallback('mac', d);

beforeEach(() => {
  clock = new Date(2026, 11, 15, 14, 0).getTime();
  initializePenSDK();
  clearStrokes();
  navigateTo('timeline');
});

describe('today, before the window', () => {
  it('holds a stroke back from every store until pen-up', () => {
    pen(dot(0, -1, -1));
    for (let i = 0; i < 20; i++) pen(dot(1, 10 + i, 20));
    expect(get(strokes)).toHaveLength(0);
    pen(dot(2, 30, 20));
    expect(get(strokes)).toHaveLength(1);
  });

  it('leaves the Timeline at the first real dot', () => {
    pen(dot(0, -1, -1));
    expect(get(destination)).toBe('timeline');
    pen(dot(1, 10, 20));
    expect(get(destination)).toBe('editor');
  });

  it('already says which page the pen is on, dot by dot', () => {
    pen(dot(0, -1, -1));
    pen(dot(1, 10, 20, P43));
    expect(get(currentPageInfo).page).toBe(43);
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
