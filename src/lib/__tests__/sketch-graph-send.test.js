import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../storage/publish-graph.js', () => ({
  readGraphPage: vi.fn(),
  writeGraphPage: vi.fn(),
  isGraphConfigured: vi.fn(() => true)
}));
vi.mock('../storage/local-store.js', () => ({ getPage: vi.fn() }));

import { readGraphPage, writeGraphPage } from '../storage/publish-graph.js';
import { getPage } from '../storage/local-store.js';
import {
  sketchSendRefusal,
  sketchStrokesOf,
  strokesBounds,
  sketchMacro,
  sendSketchToGraph
} from '../storage/sketch-graph-send.js';
import { groupCanvasStrokesByPage } from '../storage/graph-export.js';

const stroke = (id, lineId, points, extra = {}) => ({ id, startTime: Number(id.slice(1)), endTime: 0, lineId, points, ...extra });

function makeDoc() {
  return {
    version: '2.0',
    pageInfo: { section: 3, owner: 27, book: 388, page: 12 },
    metadata: {},
    transcript: {
      lastTranscribed: null,
      lines: [
        { id: 'L1', text: 'Beam check', indentLevel: 0, parentId: null, checked: null, yBounds: null },
        { id: 'K1', kind: 'sketch', text: 'Floor plan', indentLevel: 1, parentId: 'L1', checked: null, yBounds: null,
          bounds: { minX: 10, maxX: 20, minY: 30, maxY: 40 } }
      ]
    },
    strokes: [
      stroke('s1', 'L1', [[1, 1]]),
      stroke('s2', 'K1', [[10.004, 30.111], [19.996, 39.991]]),
      stroke('s3', 'K1', [[15, 35, 3, 200]]),
      stroke('s4', 'K1', [[50, 50]], { textless: true }),
      stroke('s5', null, [[12, 32]])
    ]
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  readGraphPage.mockResolvedValue(null);
  writeGraphPage.mockResolvedValue({});
});

describe('sketchSendRefusal', () => {
  it('lets volume 1 through and refuses later volumes', () => {
    expect(sketchSendRefusal('388')).toBeNull();
    expect(sketchSendRefusal('388v2')).toMatch(/Vol 2/);
    expect(sketchSendRefusal('nope')).toMatch(/NCode/);
  });
});

describe('sketchStrokesOf', () => {
  it('takes only the sketch line’s linked, non-textless strokes', () => {
    const { line, strokes } = sketchStrokesOf(makeDoc(), 'K1');
    expect(line.text).toBe('Floor plan');
    expect(strokes.map((s) => s.id)).toEqual(['s2', 's3']);
  });
  it('refuses a text line or a missing id', () => {
    expect(sketchStrokesOf(makeDoc(), 'L1').line).toBeNull();
    expect(sketchStrokesOf(makeDoc(), 'zz').strokes).toEqual([]);
    expect(sketchStrokesOf(null, 'K1').line).toBeNull();
  });
});

describe('sketchMacro', () => {
  it('rounds the box outward and uses the plugin page ref', () => {
    const b = strokesBounds(sketchStrokesOf(makeDoc(), 'K1').strokes);
    expect(sketchMacro('388', '12', b)).toBe('{{renderer :smartpen-sketch, smartpen/B388/P12, 10, 30.11, 20, 40}}');
  });
  it('keeps a letter suffix and drops a P prefix', () => {
    expect(sketchMacro('388', 'P151b', { minX: 1, minY: 2, maxX: 3, maxY: 4 }))
      .toBe('{{renderer :smartpen-sketch, smartpen/B388/P151b, 1, 2, 3, 4}}');
  });
  it('is the whole page without bounds', () => {
    expect(sketchMacro('388', '12', null)).toBe('{{renderer :smartpen-sketch, smartpen/B388/P12}}');
    expect(strokesBounds([])).toBeNull();
  });
});

describe('sendSketchToGraph', () => {
  it('publishes only the sketch strokes, transcript-free, and returns the block', async () => {
    getPage.mockResolvedValue(makeDoc());
    const r = await sendSketchToGraph({ book: '388', pageId: '12', lineId: 'K1', ready: true });
    expect(r.ok).toBe(true);
    expect(r.added).toBe(2);
    expect(r.macro).toContain('smartpen/B388/P12');
    const [book, pid, doc] = writeGraphPage.mock.calls[0];
    expect(book).toBe(388);
    expect(pid).toBe('12');
    expect(doc.transcript.lines).toEqual([]);
    expect(doc.strokes.map((s) => s.id)).toEqual(['s2', 's3']);
    expect(doc.strokes.every((s) => s.lineId === null)).toBe(true);
  });

  it('skips strokes already in the graph (sending twice never doubles ink)', async () => {
    getPage.mockResolvedValue(makeDoc());
    readGraphPage.mockResolvedValue({ pageInfo: {}, strokes: [stroke('s2', null, [[10, 30]])] });
    const r = await sendSketchToGraph({ book: '388', pageId: '12', lineId: 'K1', ready: true });
    expect(r).toMatchObject({ ok: true, added: 1, duplicates: 1, total: 2 });
  });

  it('refuses without a graph folder, on volume 2, and with no ink, writing nothing', async () => {
    getPage.mockResolvedValue(makeDoc());
    expect((await sendSketchToGraph({ book: '388', pageId: '12', lineId: 'K1', ready: false })).ok).toBe(false);
    expect((await sendSketchToGraph({ book: '388v2', pageId: '12', lineId: 'K1', ready: true })).error).toMatch(/Vol 2/);
    const doc = makeDoc();
    doc.strokes = [];
    getPage.mockResolvedValue(doc);
    expect((await sendSketchToGraph({ book: '388', pageId: '12', lineId: 'K1', ready: true })).error).toMatch(/no ink/);
    expect(writeGraphPage).not.toHaveBeenCalled();
  });
});

describe('groupCanvasStrokesByPage volumes', () => {
  const c = (book) => ({ pageInfo: { book, page: 5 }, startTime: 1, dotArray: [] });
  it('sends volume 1 by number and keeps a later volume’s key (main refuses it by name)', () => {
    const { groups, orphans } = groupCanvasStrokesByPage([c('388'), c('388v2')]);
    expect(orphans).toBe(0);
    expect(groups.map((g) => g.book)).toEqual([388, '388v2']);
  });
});
