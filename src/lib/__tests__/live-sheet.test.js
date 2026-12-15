/**
 * lib/viewer/live-sheet.js — the live pen window's two canvases: what is repainted and when, the page's
 * turn, notebooks wider than the common sheet, and where the window looks.
 */
import { describe, it, expect, vi } from 'vitest';
import { createLiveSheet } from '$lib/viewer/live-sheet.js';
import { createLiveTracker, liveFrame, liveProjection, liveContextInk, livePaintDiff, FRAME_STEP } from '$lib/live-ink.js';
import { rotatePoint, rotateFrame } from '$lib/page-orientation.js';

const SHEET = { x0: 0, y0: 0, x1: 66, y1: 92 };

function fakeCanvas() {
  const ctx = {
    paths: [], clears: 0,
    setTransform() {}, beginPath() { this.paths.push({ color: this.strokeStyle, at: [] }); },
    moveTo(x, y) { this.paths.at(-1).at.push([x, y]); },
    lineTo(x, y) { this.paths.at(-1).at.push([x, y]); },
    clearRect() { this.clears++; }, stroke() {}
  };
  return { style: {}, width: 0, height: 0, getContext: () => ctx, ctx };
}
let t = 1000;
const stroke = (...points) => ({ startTime: (t += 100), dotArray: points.map(([x, y]) => ({ x, y })) });

/** A 660 px wide window, 300 px tall. */
function setup(own, extra = {}) {
  const view = { clientHeight: 300 };
  const moving = { style: {}, classList: { toggle: vi.fn() } };
  const base = fakeCanvas(), live = fakeCanvas();
  const at = [], sizes = [];
  const sheet = createLiveSheet({ view, sheet: moving, base, live, onPlace: (p) => at.push(p), onSize: (s) => sizes.push(s) });
  const opts = { key: '388/42', width: 660, own, context: () => [], lineWidth: () => 1, ...extra };
  sheet.show(opts);
  return { sheet, view, moving, base, live, at, sizes, opts };
}

describe('the page frame', () => {
  it('is the common sheet, the saved ink\'s, or the printed page', () => {
    expect(liveFrame({ ink: [{ x: 60, y: 80 }] })).toEqual(SHEET);
    expect(liveFrame({ width: 93.5, height: 110 })).toEqual({ x0: 0, y0: 0, x1: 93.5, y1: 110 });
    const paper = { x0: -2, y0: -3, x1: 90, y1: 120 };
    expect(liveFrame({ paper, ink: [{ x: 200, y: 200 }] })).toBe(paper);
  });

  it('widens by whole steps for ink past the edge, so it rarely rescales', () => {
    expect(liveFrame({ ink: [{ x: 70, y: 5 }] }).x1).toBe(66 + FRAME_STEP);
    expect(liveFrame({ ink: [{ x: 75, y: 5 }] }).x1).toBe(66 + FRAME_STEP);
    expect(liveFrame({ ink: [{ x: 91, y: 5 }] }).x1).toBe(66 + 3 * FRAME_STEP);
    const widths = new Set();
    for (let x = 1; x <= 91; x++) widths.add(liveFrame({ ink: [{ x, y: 5 }] }).x1);
    expect(widths.size).toBe(4);
  });

  it.each([0, 90, 180, 270])('puts the upright page\'s corner at 0,0 when turned %i°', (rotation) => {
    const frame = { x0: -2, y0: 3, x1: 64, y1: 95 };
    const p = liveProjection(rotation, frame);
    const shown = rotateFrame(frame, rotation);
    expect([p.width, p.height]).toEqual(rotation % 180 ? [92, 66] : [66, 92]);
    const [x, y] = rotatePoint(10, 20, rotation, frame);
    const got = p.project({ x: 10, y: 20 });
    expect(got.x).toBeCloseTo(x - shown.x0);
    expect(got.y).toBeCloseTo(y - shown.y0);
    for (const corner of [[-2, 3], [64, 95]]) {
      const q = p.project({ x: corner[0], y: corner[1] });
      expect(q.x).toBeGreaterThanOrEqual(0);
      expect(q.x).toBeLessThanOrEqual(p.width);
      expect(q.y).toBeLessThanOrEqual(p.height);
    }
  });
});

describe('liveContextInk', () => {
  const saved = (id, x) => ({ id: `s${id}`, startTime: id, points: [[x, 1]] });
  const onCanvas = (id, x) => ({ startTime: id, dotArray: [{ x, y: 1 }] });
  const xs = (list) => list.map((pts) => pts[0].x);

  it('is the saved ink and other canvas ink, each once, without this sitting\'s', () => {
    const out = liveContextInk({
      saved: [saved(1, 11), saved(2, 12), saved(3, 13)],
      canvas: [onCanvas(2, 22), onCanvas(3, 23), onCanvas(4, 24)],
      own: new Set([3])
    });
    expect(xs(out)).toEqual([11, 22, 24]);
  });

  it('leaves out ink on its way off the page', () => {
    expect(xs(liveContextInk({ saved: [saved(1, 11), saved(2, 12)], gone: new Set(['s2']) }))).toEqual([11]);
  });
});

describe('createLiveSheet', () => {
  it('draws only the new stroke at pen-up, and repaints when one goes', () => {
    const a = stroke([10, 10], [12, 10]), b = stroke([20, 10], [22, 10]);
    const { sheet, base } = setup([a]);
    expect(base.ctx.clears).toBe(1);
    sheet.update([a, b]);
    expect(base.ctx.clears).toBe(1);
    expect(base.ctx.paths).toHaveLength(2);
    sheet.update([{ ...a, blockUuid: 'l1' }, b]); // linked by a save: the same ink
    expect(base.ctx.paths).toHaveLength(2);
    sheet.update([b]);
    expect(base.ctx.clears).toBe(2);
    expect(livePaintDiff(new Set([1]), [])).toBe(null);
  });

  it('rescales once for ink past 66 units, and keeps it on the canvas', () => {
    const a = stroke([10, 10], [60, 10]);
    const { sheet, base, sizes } = setup([a]);
    expect(sizes.at(-1).px).toBe(10);
    const wide = stroke([61, 10], [89, 10]);
    sheet.update([a, wide]);
    expect(sizes).toHaveLength(2);
    expect(sizes.at(-1).frame.x1).toBe(102);
    for (const p of base.ctx.paths.at(-1).at) expect(p[0]).toBeLessThanOrEqual(660);
    sheet.update([a, wide, stroke([80, 14], [90, 14])]);
    expect(sizes).toHaveLength(2);
  });

  it('draws a turned page upright and follows down its long side', () => {
    // Landscape ↻: writing that runs up the stored page reads left to right, and lines go down as x grows.
    const line = (x) => stroke([x, 80], [x, 20]);
    const first = line(5);
    const { sheet, base, at, sizes } = setup([first], { rotation: 90 });
    const [from, to] = base.ctx.paths[0].at;
    expect(from[1]).toBeCloseTo(to[1]);
    expect(to[0]).toBeGreaterThan(from[0]);
    expect(sizes[0].width / sizes[0].height).toBeCloseTo(92 / 66);
    expect(at.at(-1).pageHeight).toBe(66);
    const top = at.at(-1).top;
    sheet.update([first, line(60)]);
    expect(at.at(-1).top).toBeGreaterThan(top);
  });

  it('opens at the pen, or where it was left', () => {
    const low = stroke([10, 60], [12, 60]);
    expect(setup([low]).at.at(-1).top).toBeCloseTo(60 - 30 * 0.45);
    expect(setup([low], { top: 12 }).at.at(-1).top).toBe(12);
  });

  it('keeps its place through a fresh read of the saved ink, and a whole-page view', () => {
    const { sheet, view, at, opts } = setup([stroke([10, 60], [12, 60])]);
    const top = at.at(-1).top;
    sheet.show({ ...opts, context: () => [[{ x: 1, y: 1 }]] });
    expect(at.at(-1).top).toBe(top);
    view.clientHeight = 920;
    sheet.resized();
    expect(at.at(-1).top).toBe(0);
  });

  it('paints nothing before it has a width', () => {
    const { sheet, base, opts } = setup([stroke([10, 60])], { width: 0 });
    expect(base.ctx.paths).toHaveLength(0);
    sheet.update(opts.own);
    sheet.resized();
    expect(base.ctx.paths).toHaveLength(0);
  });
});

describe('dots on the sheet', () => {
  /** The steps of one stroke on `pageKey`, from createLiveTracker() itself. */
  function steps(points, { pageKey = '388/42', startTime = (t += 100) } = {}) {
    const [book, page] = pageKey.split('/');
    const info = { book, page: Number(page) };
    const tracker = createLiveTracker();
    const out = [tracker.dot({ dotType: 0, x: -1, y: -1, timeStamp: startTime }, info)];
    for (const [x, y] of points) out.push(tracker.dot({ dotType: 1, x, y, timeStamp: startTime + 1 }, info));
    const current = tracker.current();
    out.push(tracker.dot({ dotType: 2, x: 0, y: 0, timeStamp: startTime + 2 }, info));
    return { list: out.filter(Boolean), current, stored: { startTime, dotArray: points.map(([x, y]) => ({ x, y })) } };
  }

  it('draw one segment each and repaint nothing; the store\'s stroke is then already there', () => {
    const a = stroke([10, 10], [12, 10]);
    const { sheet, base, live } = setup([a]);
    const s = steps([[10, 12], [11, 12], [12, 12]]);
    s.list.forEach((x) => sheet.step(x));
    expect(live.ctx.paths).toHaveLength(3);
    expect(base.ctx.paths).toHaveLength(2);
    sheet.update([a, s.stored]);
    expect(base.ctx.paths).toHaveLength(2);
    expect(base.ctx.clears).toBe(1);
  });

  it('move the window only between strokes, unless the pen has left it', () => {
    const { sheet, at } = setup([stroke([10, 10])]); // 30 units tall, at the top
    const s = steps([[10, 20], [10, 26]]);
    sheet.step(s.list[0]);
    sheet.step(s.list[1]); // 26 of 30: near the edge, still writing
    expect(at).toHaveLength(1);
    sheet.step(s.list[2]);
    expect(at).toHaveLength(2);
    expect(at[1].top).toBeCloseTo(26 - 30 * 0.38);
    sheet.step(steps([[10, 70]]).list[0]);
    expect(at).toHaveLength(3);
  });

  it('on another page are not drawn here', () => {
    const { sheet, base, live } = setup([stroke([10, 10])]);
    steps([[10, 12], [11, 12]], { pageKey: '388/43' }).list.forEach((x) => sheet.step(x));
    expect(live.ctx.paths).toHaveLength(0);
    expect(base.ctx.paths).toHaveLength(1);
  });

  it('so far are drawn again when the page opens or repaints in the middle of a stroke', () => {
    const s = steps([[10, 50], [11, 50], [12, 50]]);
    const { sheet, live, at, opts } = setup([], { current: () => s.current });
    expect(live.ctx.paths.at(-1).at).toHaveLength(3);
    expect(at.at(-1).top).toBeCloseTo(50 - 30 * 0.45); // opened at the pen, with no stored stroke yet
    sheet.show({ ...opts, width: 330 });
    expect(live.ctx.paths).toHaveLength(2);
    expect(live.ctx.paths.at(-1).at[2][0]).toBeCloseTo(60);
  });

  it('past the page\'s edge widen it once the stroke is stored', () => {
    const a = stroke([10, 10]);
    const { sheet, base, sizes } = setup([a]);
    const s = steps([[60, 10], [75, 10]]);
    s.list.forEach((x) => sheet.step(x));
    expect(sizes).toHaveLength(1);
    sheet.update([a, s.stored]);
    expect(sizes).toHaveLength(2);
    expect(sizes[1].frame.x1).toBe(78);
    for (const p of base.ctx.paths.at(-1).at) expect(p[0]).toBeLessThanOrEqual(660);
  });
});
