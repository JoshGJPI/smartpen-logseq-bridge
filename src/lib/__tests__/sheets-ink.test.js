import { describe, it, expect } from 'vitest';
import { prepareInk, visibleStrokes, inkPaths, pathsKey, widthFactor, isDot, outlinePath, profileForStyle, INK_UNITS, PLAIN_LINE_MM } from '../sheets/ink.js';
import { NCODE_INCH } from '../print/print-layout.js';

const line = (id, force, extra = {}) => ({ id, points: force.map((f, i) => [i, i * 2, 1000 + i, f]), ...extra });
const ramp = [50, 120, 220, 340, 460, 560, 600, 420, 200, 80];
const look = (over = {}) => ({ scale: 1, ink: { pressure: 'marked', style: 'fine', profile: profileForStyle('fine'), weight: 1, grow: true, ...over } });
const mm = (width, scale = 1) => (width / INK_UNITS) * NCODE_INCH * 25.4 * scale;
/** Path data read back: `[[x, y], …]` per run, the points on the line only. */
const runs = (d) => d.split('M').filter(Boolean).map((run) => {
  const out = [];
  for (const [, letter, text] of `M${run}`.matchAll(/([Mlc])([^Mlc]*)/g)) {
    const n = text.match(/-?[\d.]+/g).map(Number);
    const step = letter === 'c' ? 6 : 2;
    expect(n.length % step).toBe(0);
    for (let i = 0; i < n.length; i += step) {
      const [x, y] = letter === 'M' ? [0, 0] : out.at(-1);
      out.push([x + n[i + step - 2], y + n[i + step - 1]]);
    }
  }
  return out;
});
const total = (paths) => paths.flatMap((p) => runs(p.d)).reduce((sum, r) => sum + r.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - r[i][0], q[1] - r[i][1]), 0), 0);

describe('prepareInk', () => {
  it('reads every tuple length, drops what cannot be drawn, counts pressure', () => {
    const ink = prepareInk([
      { id: 'a', points: [[1, 2], [3, 4]] }, { id: 'b', points: [[1, 2, 5], [3, 4, 6]] },
      line('c', ramp, { sketch: true }), line('flat', [127, 127, 127, 127], { sketch: true }),
      { id: 'dot', points: [[1, 1]] }, { id: 'bad' }
    ]);
    expect(ink.strokes.map((s) => s.id)).toEqual(['a', 'b', 'c', 'flat', 'dot']);
    expect([ink.marked, ink.pressed]).toEqual([2, 1]);
    expect(ink.strokes.filter(isDot).map((s) => s.id)).toEqual(['dot']);
    expect(ink.strokes[0].xy).toEqual([100, 200, 300, 400]);
  });
  it('turns the page with its rotation and takes in ink off the paper', () => {
    const ink = prepareInk([{ id: 'a', points: [[0, 0], [10, 0]] }], { rotation: 90 });
    const b = ink.strokes[0].box;
    expect(b.x1 - b.x0).toBeCloseTo(0, 6);
    expect(b.y1 - b.y0).toBeCloseTo(10, 6);
    expect(prepareInk([{ id: 'a', points: [[-5, 0], [10, 0]] }]).page.x0).toBe(-5);
  });
  it('copes with no strokes', () => expect(prepareInk(undefined).strokes).toEqual([]));
});

describe('visibleStrokes', () => {
  const ink = prepareInk([line('a', ramp), line('b', ramp), line('c', ramp)]);
  const ids = (item) => visibleStrokes(ink, item).map((s) => s.id);
  it('honours only and hidden', () => {
    expect(ids({})).toEqual(['a', 'b', 'c']);
    expect(ids({ hidden: ['b', 'zz'] })).toEqual(['a', 'c']);
    expect(ids({ only: ['c'], hidden: ['c'] })).toEqual(['c']);
    expect(ids({ only: [] })).toEqual([]);
  });
});

describe('inkPaths', () => {
  const ink = prepareInk([line('m', ramp, { sketch: true }), line('p', ramp), line('k', [127, 127, 127], { sketch: true })]);
  it('draws one path per width, losing no segment', () => {
    const paths = inkPaths(ink, look({ pressure: 'all' }), 0.5);
    expect(paths.length).toBeGreaterThan(2);
    expect(new Set(paths.map((p) => p.width)).size).toBe(paths.length);
    expect(total(paths)).toBeCloseTo((9 + 9 + 2) * Math.hypot(100, 200), -1);
  });
  it('off = one even line of the plain width', () => {
    const paths = inkPaths(ink, look({ pressure: 'off' }), 0.5);
    expect(paths).toHaveLength(1);
    expect(mm(paths[0].width)).toBeCloseTo(PLAIN_LINE_MM, 3);
  });
  it('marked follows pressure only on marked strokes with real pressure', () => {
    const only = (id) => inkPaths(ink, { ...look(), only: [id] }, 0.5).length;
    expect(only('m')).toBeGreaterThan(1);
    expect(only('p')).toBe(1);
    expect(only('k')).toBe(1);
  });
  it('keeps line widths on paper when enlarging must not thicken', () => {
    const p = inkPaths(ink, { ...look({ pressure: 'off', grow: false }), scale: 5 }, 0.5);
    expect(mm(p[0].width, 5)).toBeCloseTo(0.5, 2);
    const t = inkPaths(ink, { ...look({ pressure: 'off' }), scale: 5 }, 0.5);
    expect(mm(t[0].width, 5)).toBeCloseTo(2, 2);
  });
  it.each([[0.5, 0.707, 0.5], [1, 1, 1], [2, 1.414, 2], [4, 2, 4]])('at %f× a line is %f× as wide in between, %f× when it thickens', (scale, between, thickens) => {
    for (const weight of [1, 0.6, 2]) {
      const wide = (grow) => mm(inkPaths(ink, { ...look({ pressure: 'off', weight, grow }), scale }, 0.5)[0].width, scale);
      expect(wide('between')).toBeCloseTo(PLAIN_LINE_MM * weight * between, 2);
      expect(wide(true)).toBeCloseTo(PLAIN_LINE_MM * weight * thickens, 2);
      expect(wide(false)).toBeCloseTo(0.5 * weight, 2);
      expect(widthFactor({ scale, ink: { weight, grow: 'between' } }, 0.5) * scale).toBeCloseTo(weight * between, 3);
    }
  });
  it('weight scales widths', () => {
    expect(mm(inkPaths(ink, look({ pressure: 'off', weight: 2 }), 0.5)[0].width)).toBeCloseTo(0.8, 2);
  });
  it('the key changes only with what the paths depend on', () => {
    const a = look();
    expect(pathsKey({ ...a, scale: 3, x: 9 }, 0.5)).toBe(pathsKey({ ...a, scale: 3.9 }, 0.5));
    expect(pathsKey({ ...a, scale: 4.1 }, 0.5)).not.toBe(pathsKey({ ...a, scale: 3.9 }, 0.5)); // finer from there on
    const fixed = look({ grow: false });
    expect(pathsKey({ ...fixed, scale: 3 }, 0.5)).not.toBe(pathsKey(fixed, 0.5));
    // In between depends on the size too, on the screen as in print: a resized item must not keep its old widths.
    const between = look({ grow: 'between' });
    for (const px of [0, 1, 8]) expect(pathsKey({ ...between, scale: 3.1 }, 0.5, px)).not.toBe(pathsKey({ ...between, scale: 3 }, 0.5, px));
    // What shows is not in the key: it is the same array for as long as it is the same.
    const hidden = ['m'];
    expect(visibleStrokes(ink, { ...a, hidden })).toBe(visibleStrokes(ink, { ...a, hidden, x: 9 }));
    expect(visibleStrokes(ink, { ...a, hidden })).not.toBe(visibleStrokes(ink, a));
  });
});

describe('smooth lines', () => {
  const arc = (n, r = 10) => ({ id: 'arc', points: Array.from({ length: n }, (_, i) => [20 + r * Math.cos(i * 0.4), 20 + r * Math.sin(i * 0.4), i, 200 + 30 * i]), sketch: true });
  const at = (scale, over) => ({ ...look(over), scale });

  it('goes through every recorded point, however it is cut', () => {
    const ink = prepareInk([arc(12)]);
    const on = inkPaths(ink, at(4), 0.5).flatMap((p) => runs(p.d).flat());
    const { xy } = ink.strokes[0];
    for (let i = 0; i < xy.length; i += 2) expect(Math.min(...on.map(([x, y]) => Math.hypot(x - xy[i], y - xy[i + 1])))).toBeLessThan(0.1);
    expect(on.every((n) => n.every(Number.isFinite))).toBe(true);
  });
  it('changes width in steps too small to see at 4×, one step at a time', () => {
    const w = inkPaths(prepareInk([arc(12)]), at(4), 0.5).map((p) => mm(p.width, 4));
    expect(w.length).toBeGreaterThan(4);
    for (let i = 1; i < w.length; i++) expect(w[i] - w[i - 1]).toBeLessThanOrEqual(0.134);
  });
  it('a width that falls and rises within the strokes leaves no gap', () => {
    const wild = { id: 'w', sketch: true, points: [400, 60, 560, 20, 600, 300].map((f, i) => [i * 6, (i % 2) * 3, i, f]) };
    for (const style of ['fine', 'brush']) {
      const paths = inkPaths(prepareInk([wild]), at(4, { profile: { ...profileForStyle(style), smoothing: 1, slewLimit: 9 } }), 0.5);
      const ends = paths.flatMap((p) => runs(p.d)).flatMap((r) => [r[0], r.at(-1)]);
      // Every end but the stroke's two meets another run.
      const lone = ends.filter((e, i) => !ends.some((o, j) => i !== j && Math.hypot(e[0] - o[0], e[1] - o[1]) < 0.3));
      expect(lone).toHaveLength(2);
    }
  });
  it('is finer the larger it prints, and thickening is kept out of it', () => {
    const ink = prepareInk([arc(12)]);
    expect(inkPaths(ink, at(8), 0.5).length).toBeGreaterThan(inkPaths(ink, at(1), 0.5).length);
  });
});

describe('pen dots', () => {
  const dot = (id, f, extra) => ({ id, points: [[5, 5, 1, f]], ...extra });
  it('are round: a line of no length with the round caps every line has', () => {
    const paths = inkPaths(prepareInk([dot('d', 300)]), look(), 0.5);
    expect(paths).toHaveLength(1);
    expect(paths[0].d).toBe('M500 500l0 0');
    expect(mm(paths[0].width)).toBeCloseTo(PLAIN_LINE_MM, 3);
  });
  it('are sized by force with pressure, on a page that has any', () => {
    const ink = prepareInk([line('m', ramp, { sketch: true }), dot('light', 40, { sketch: true }), dot('hard', 500, { sketch: true }), dot('plain', 500)]);
    const width = (id) => inkPaths(ink, { ...look(), only: [id] }, 0.5)[0].width;
    expect(width('hard')).toBeGreaterThan(3 * width('light'));
    expect(mm(width('plain'))).toBeCloseTo(PLAIN_LINE_MM, 3);
  });
  it('are plain where the force is only a stand-in', () => {
    const ink = prepareInk([line('m', ramp, { sketch: true }), line('k', [127, 127, 127], { sketch: true }), dot('d', 127, { sketch: true })]);
    expect(mm(inkPaths(ink, { ...look(), only: ['d'] }, 0.5)[0].width)).toBeCloseTo(PLAIN_LINE_MM, 3);
  });
  it('are in the outline of hidden ink', () => expect(outlinePath(prepareInk([dot('d', 1)]).strokes)).toBe('M500 500l0 0'));
});
