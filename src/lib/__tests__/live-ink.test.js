/**
 * lib/live-ink.js — the Timeline's live pen window (prototype, docs/TIMELINE-LIVE-PEN-SPEC.md).
 */
import { describe, it, expect } from 'vitest';
import {
  createLiveTracker, createLivePainter, followView, liveInkRoute, liveSitting, isCoveredByLive,
  livePhase, livePill, livePageKey, FOLLOW_LOW, FOLLOW_REST, WRITING_LINGER_MS
} from '$lib/live-ink.js';
import { SESSION_GAP_MS, daySessions } from '$lib/timeline-feed.js';
import { dayKey } from '$lib/timeline.js';

const P42 = { section: 3, owner: 1012, book: '388', page: 42 };
const P43 = { ...P42, page: 43 };
const dot = (dotType, x, y, pageInfo = P42) => ({ dotType, x, y, f: 400, pageInfo });
const down = (p = P42) => dot(0, -1, -1, p); // what the SDK really sends first

describe('createLiveTracker', () => {
  it('starts on the first real dot, then one segment per dot', () => {
    const t = createLiveTracker();
    expect(t.dot(down())).toBe(null);
    expect(t.dot(dot(1, 10, 20))).toMatchObject({ kind: 'start', pageKey: '388/42', to: { x: 10, y: 20 } });
    expect(t.dot(dot(1, 11, 21))).toMatchObject({ kind: 'move', from: { x: 10, y: 20 }, to: { x: 11, y: 21 } });
    const end = t.dot(dot(2, 12, 22));
    expect(end).toMatchObject({ kind: 'end', dropped: false });
    expect(end.points).toEqual([{ x: 10, y: 20 }, { x: 11, y: 21 }]); // not the pen-up dot
    expect(t.current()).toBe(null);
  });

  it("takes the page from the first real dot, not the placeholder's stale one", () => {
    const t = createLiveTracker();
    t.dot(down(P42));
    expect(t.dot(dot(1, 5, 5, P43)).pageKey).toBe('388/43');
  });

  it("holds the stroke's page if a later dot names another", () => {
    const t = createLiveTracker();
    t.dot(down());
    t.dot(dot(1, 5, 5, P42));
    expect(t.dot(dot(1, 6, 6, P43)).pageKey).toBe('388/42');
  });

  it('ignores hover, info and error dots, and moves with no pen-down', () => {
    const t = createLiveTracker();
    expect(t.dot(dot(1, 5, 5))).toBe(null);
    t.dot(down());
    t.dot(dot(1, 5, 5));
    for (const type of [3, 4, 5]) expect(t.dot(dot(type, 50, 50))).toBe(null);
    expect(t.dot(dot(1, 6, 6)).from).toEqual({ x: 5, y: 5 });
  });

  it('survives the repeated pen-down and a lost pen-up', () => {
    const t = createLiveTracker();
    t.dot(down());
    expect(t.dot(down())).toBe(null); // the SDK filter's repeat: nothing drawn yet
    t.dot(dot(1, 5, 5));
    expect(t.dot(down())).toMatchObject({ kind: 'reset', pageKey: '388/42' });
    expect(t.dot(dot(1, 9, 9)).kind).toBe('start');
  });

  it('reports a tap with no real dot as dropped, as processDot stores nothing', () => {
    const t = createLiveTracker();
    t.dot(down());
    expect(t.dot(dot(2, -1, -1))).toMatchObject({ kind: 'end', dropped: true });
  });

  it('abandons the stroke in progress on disconnect', () => {
    const t = createLiveTracker();
    t.dot(down());
    expect(t.abandon()).toBe(null);
    t.dot(down());
    t.dot(dot(1, 5, 5));
    expect(t.abandon()).toMatchObject({ kind: 'reset' });
    expect(t.dot(dot(1, 6, 6))).toBe(null);
  });

  it('keeps volumes apart', () => {
    expect(livePageKey({ book: '388v2', page: 12 })).toBe('388v2/12');
    expect(livePageKey({ book: '388' })).toBe(null);
  });
});

describe('createLivePainter', () => {
  function fakeCtx() {
    const calls = { stroke: 0, lineTo: 0, clearRect: 0, styles: [] };
    return {
      calls,
      beginPath() {}, moveTo() {},
      lineTo() { calls.lineTo++; },
      clearRect() { calls.clearRect++; },
      stroke() { calls.stroke++; calls.styles.push(this.strokeStyle); }
    };
  }
  const line = (n) => Array.from({ length: n }, (_, i) => ({ x: i, y: i }));
  function setup() {
    const base = fakeCtx(), live = fakeCtx();
    return { base, live, p: createLivePainter({ base, live, px: 10, width: 660, height: 920, ink: 'ink', context: 'grey' }) };
  }

  it('costs one segment per dot, however full the page is', () => {
    const { base, live, p } = setup();
    p.page(Array.from({ length: 4666 }, () => line(14)), []); // the fullest page in the data folder
    const before = { ...base.calls };
    p.step({ kind: 'start', to: { x: 1, y: 1 } });
    p.step({ kind: 'move', from: { x: 1, y: 1 }, to: { x: 2, y: 2 } });
    expect(live.calls.stroke).toBe(2);
    expect(live.calls.lineTo).toBe(2);
    expect(base.calls.stroke).toBe(before.stroke);
    expect(base.calls.clearRect).toBe(before.clearRect);
  });

  it('moves the finished stroke to the base as one path and wipes the live layer', () => {
    const { base, live, p } = setup();
    p.step({ kind: 'end', points: line(14), dropped: false });
    expect(base.calls.stroke).toBe(1);
    expect(base.calls.styles).toEqual(['ink']);
    expect(live.calls.clearRect).toBe(1);
  });

  it('draws saved ink grey under this sitting\'s ink', () => {
    const { base, p } = setup();
    p.page([line(3)], [line(3)]);
    expect(base.calls.styles).toEqual(['grey', 'ink']);
  });

  it('wipes an abandoned stroke and leaves nothing on the base', () => {
    const { base, live, p } = setup();
    p.step({ kind: 'start', to: { x: 1, y: 1 } });
    p.step({ kind: 'reset' });
    p.step({ kind: 'end', points: [], dropped: true });
    expect(live.calls.clearRect).toBe(2);
    expect(base.calls.stroke).toBe(0);
  });

  it('draws a lone dot, so a full stop shows', () => {
    const { base, p } = setup();
    p.step({ kind: 'end', points: [{ x: 4, y: 4 }], dropped: false });
    expect(base.calls.lineTo).toBe(1);
  });
});

describe('followView', () => {
  const view = { top: 0, height: 30, pageHeight: 92 };

  it('holds still while the pen is in the comfortable part', () => {
    for (const penY of [3, 10, 20, 30 * FOLLOW_LOW - 0.1]) expect(followView({ ...view, penY })).toBe(0);
  });

  it('moves once near the edge, leaving several lines before it moves again', () => {
    const top = followView({ ...view, penY: 25 });
    expect(top).toBeCloseTo(25 - 30 * FOLLOW_REST);
    expect(followView({ ...view, top, penY: 25 })).toBe(top);
    const room = 30 * (FOLLOW_LOW - FOLLOW_REST);
    expect(room).toBeGreaterThan(4 * 2.9); // four rows of 7 mm ruling
    expect(followView({ ...view, top, penY: 25 + room - 0.1 })).toBe(top);
  });

  it('moves only a few times down a whole page', () => {
    let top = 0, moves = 0;
    for (let penY = 3; penY < 90; penY += 2.9) {
      const next = followView({ ...view, top, penY });
      if (next !== top) moves++;
      top = next;
    }
    expect(moves).toBeLessThanOrEqual(6);
    expect(top).toBe(62); // the foot of the page, not past it
  });

  it('never moves under a stroke, unless the pen has left the window', () => {
    expect(followView({ ...view, penY: 29, writing: true })).toBe(0);
    expect(followView({ ...view, penY: 34, writing: true })).toBeGreaterThan(0);
  });

  it('goes back up, stays on the page, and survives bad numbers', () => {
    expect(followView({ ...view, top: 50, penY: 2 })).toBe(0);
    expect(followView({ ...view, penY: NaN })).toBe(0);
    expect(followView({ ...view, top: NaN, penY: 5 })).toBe(0);
    expect(followView({ top: 5, height: 120, pageHeight: 92, penY: 80 })).toBe(0);
  });
});

describe('liveInkRoute', () => {
  it('stays on the Timeline when its window is on', () => {
    expect(liveInkRoute({ destination: 'timeline' })).toBe('window');
    expect(liveInkRoute({ destination: 'timeline', viewerDirty: true })).toBe('window'); // unmounts nothing
  });

  it("keeps today's rule everywhere else", () => {
    expect(liveInkRoute({ destination: 'timeline', windowOn: false })).toBe('editor');
    expect(liveInkRoute({ destination: 'library' })).toBe('editor');
    expect(liveInkRoute({ destination: 'library', viewerDirty: true })).toBe('blocked');
    expect(liveInkRoute({ destination: 'editor' })).toBe('stay');
    expect(liveInkRoute({ destination: 'sheets' })).toBe('editor');
  });

  it('is not used for a stroke dated another day', () => {
    expect(liveInkRoute({ destination: 'timeline', isToday: false })).toBe('editor');
  });

  it('sends an import to the Editor even from the Timeline', () => {
    expect(liveInkRoute({ source: 'import', destination: 'timeline' })).toBe('editor');
  });
});

describe('liveSitting and isCoveredByLive', () => {
  const T = new Date(2026, 11, 15, 14, 0).getTime();
  const today = dayKey(T);
  const stroke = (min, pageInfo = P42) => ({ pageInfo, startTime: T + min * 60000, endTime: T + min * 60000 + 300, dotArray: [] });
  const starts = (list) => new Set(list.map((s) => s.startTime));

  it('takes only what the pen wrote, not pages loaded beside it', () => {
    const loaded = stroke(0.5, P43);
    const written = [stroke(0), stroke(1)];
    const s = liveSitting([loaded, ...written], starts(written), today);
    expect(s.count).toBe(2);
    expect(s.pages.map((p) => p.key)).toEqual(['388/42']);
  });

  it('starts again after the sitting gap, and lists pages in writing order', () => {
    const list = [stroke(0), stroke(30, P43), stroke(31), stroke(32, P43)];
    const s = liveSitting(list, starts(list), today);
    expect(s.startTime).toBe(list[1].startTime);
    expect(s.pages.map((p) => [p.key, p.strokes.length])).toEqual([['388/43', 2], ['388/42', 1]]);
    expect(SESSION_GAP_MS).toBeLessThan(30 * 60000);
  });

  it('loses a stroke deleted in the Editor, and is null with none', () => {
    const list = [stroke(0), stroke(1)];
    expect(liveSitting([list[0]], starts(list), today).count).toBe(1);
    expect(liveSitting([], starts(list), today)).toBe(null);
  });

  it('takes only strokes dated today, and agrees with the feed across midnight', () => {
    const late = (min) => ({ ...stroke(0), startTime: new Date(2026, 11, 15, 23, 59).getTime() + min * 60000 });
    const list = [late(0), late(2), late(3)].map((s) => ({ ...s, endTime: s.startTime + 300 }));
    const live = liveSitting(list, starts(list), '2026-12-16');
    expect(live.count).toBe(2);
    const [card] = daySessions([{ book: '388', pageId: '42', doc: { strokes: list } }], '2026-12-16');
    expect(isCoveredByLive(card, live.starts)).toBe(true);
    expect(liveSitting(list, starts(list), '2026-12-17')).toBe(null);
  });

  it('agrees with the feed on the sitting, so a saved one is not drawn twice', () => {
    const list = [stroke(0), stroke(1), stroke(2)];
    const live = liveSitting(list, starts(list), today);
    const onDisk = { strokes: list.map((s) => ({ startTime: s.startTime, endTime: s.endTime, points: [[1, 1]] })) };
    const [card] = daySessions([{ book: '388', pageId: '42', doc: onDisk }], dayKey(T));
    expect(isCoveredByLive(card, live.starts)).toBe(true);
  });

  it('keeps the card of a sitting begun before the app started', () => {
    const list = [stroke(0), stroke(1)];
    const live = liveSitting(list, starts([list[1]]), today);
    expect(isCoveredByLive({ strokes: new Set(list) }, live.starts)).toBe(false);
    expect(isCoveredByLive({ strokes: new Set() }, live.starts)).toBe(false);
    expect(isCoveredByLive({ strokes: new Set(list) }, new Set())).toBe(false);
  });
});

describe('livePhase and livePill', () => {
  const now = new Date(2026, 11, 15, 14, 0).getTime();

  it('shows nothing until the pen has written', () => {
    expect(livePhase({ connected: true, now })).toBe('hidden');
    expect(livePhase({ connected: true, lastInkAt: now, penDown: true, now })).toBe('writing');
  });

  it('pauses between lines and goes when the sitting is over', () => {
    expect(livePhase({ connected: true, lastInkAt: now - 1000, now })).toBe('writing');
    expect(livePhase({ connected: true, lastInkAt: now - WRITING_LINGER_MS, now })).toBe('paused');
    expect(livePhase({ connected: true, lastInkAt: now - SESSION_GAP_MS, now })).toBe('paused');
    expect(livePhase({ connected: true, lastInkAt: now - SESSION_GAP_MS - 1, now })).toBe('hidden');
  });

  it('goes as soon as the pen disconnects', () => {
    expect(livePhase({ connected: false, lastInkAt: now, now })).toBe('hidden');
  });

  it('shows only ink dated today', () => {
    const midnight = new Date(2026, 11, 16, 0, 0, 5).getTime();
    expect(livePhase({ connected: true, lastInkAt: midnight - 10_000, now: midnight })).toBe('hidden');
    expect(livePhase({ connected: true, lastInkAt: new Date(2020, 0, 1).getTime(), penDown: true, now })).toBe('hidden'); // pen clock reset
  });

  it('offers the way to the window only while ink arrives out of sight', () => {
    expect(livePill({ phase: 'writing', windowInView: true, todayInRange: true })).toBe(null);
    expect(livePill({ phase: 'paused', windowInView: false, todayInRange: true })).toBe(null);
    expect(livePill({ phase: 'writing', windowInView: false, todayInRange: true })).toEqual({ action: 'scroll' });
    expect(livePill({ phase: 'writing', windowInView: false, todayInRange: false })).toEqual({ action: 'today' });
  });
});
