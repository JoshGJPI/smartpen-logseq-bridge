/**
 * Timeline loads under a tag filter (v3.31.0, V4-08): load-range.js splitWindow, fed by
 * lib/timeline-tags.js scopedStrokes, brings in only the tags' blocks live.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('$stores', () => ({ strokes: { subscribe: () => () => {} }, log: () => {}, noteOnDiskStrokeIds: () => {} }));
vi.mock('$stores/book-aliases.js', () => ({ registerBookIds: () => {}, pageNameNow: (b, p) => `B${b}/P${p}` }));
vi.mock('$stores/context-ink.js', () => ({ addContextInk: () => 0, pruneContextInk: () => {} }));
vi.mock('$lib/storage/local-store.js', () => ({ getPage: async () => null, getTimelineIndex: async () => null }));

const { splitWindow } = await import('$lib/storage/load-range.js');
const { scopedStrokes } = await import('$lib/timeline-tags.js');

const s = (t, extra = {}) => ({ id: `s${t}`, startTime: t, points: [[1, 1], [2, 2]], ...extra });

describe('splitWindow', () => {
  const bounds = { startMs: 100, endMs: 200 };

  it('splits on startTime alone with no scope', () => {
    const r = splitWindow([s(50), s(100), s(199), s(200)], bounds);
    expect(r.inRange.map((x) => x.startTime)).toEqual([100, 199]);
    expect(r.outside.map((x) => x.startTime)).toEqual([50, 200]);
    expect(r.scopedOut).toBe(0);
  });

  it('keeps ink of other blocks inside the window as context under a scope', () => {
    const a = s(120), b = s(150), c = s(300);
    const r = splitWindow([a, b, c], bounds, new Set([a, c]));
    expect(r.inRange).toEqual([a]);
    expect(r.outside).toEqual([b, c]);
    expect(r.scopedOut).toBe(1);
  });

  it('copes with nothing', () => {
    expect(splitWindow(null, bounds)).toEqual({ inRange: [], outside: [], scopedOut: 0 });
  });
});

describe('splitWindow over scopedStrokes', () => {
  it('loads the tagged block live and the rest of the sitting as context', () => {
    const doc = {
      transcript: {
        lines: [
          { id: 'h', text: '2327-018 site walk', indentLevel: 0 },
          { id: 'x', text: 'Check F3', indentLevel: 1 },
          { id: 'o', text: 'Other notes', indentLevel: 0 }
        ]
      },
      strokes: [s(110, { lineId: 'h' }), s(120, { lineId: 'x' }), s(130, { lineId: 'o' })]
    };
    const scope = scopedStrokes(doc, ['2327-018'], { trusted: true }).strokes;
    const r = splitWindow(doc.strokes, { startMs: 100, endMs: 200 }, scope);
    expect(r.inRange.map((x) => x.lineId)).toEqual(['h', 'x']);
    expect(r.outside.map((x) => x.lineId)).toEqual(['o']);
  });
});
