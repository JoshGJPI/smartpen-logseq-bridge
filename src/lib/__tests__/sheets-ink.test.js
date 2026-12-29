import { describe, it, expect } from 'vitest';
import { prepareInk, visibleStrokes, inkPaths, pathsKey, profileForStyle, INK_UNITS, PLAIN_LINE_MM } from '../sheets/ink.js';
import { NCODE_INCH } from '../print/print-layout.js';

const line = (id, force, extra = {}) => ({ id, points: force.map((f, i) => [i, i * 2, 1000 + i, f]), ...extra });
const ramp = [50, 120, 220, 340, 460, 560, 600, 420, 200, 80];
const look = (over = {}) => ({ scale: 1, ink: { pressure: 'marked', style: 'fine', profile: profileForStyle('fine'), weight: 1, grow: true, ...over } });
const mm = (width, scale = 1) => (width / INK_UNITS) * NCODE_INCH * 25.4 * scale;
const joints = (d) => d.split('M').filter(Boolean).reduce((n, s) => n + (s.split('L')[1].trim().split(/\s+/).length / 2), 0);

describe('prepareInk', () => {
  it('reads every tuple length, drops what cannot be drawn, counts pressure', () => {
    const ink = prepareInk([
      { id: 'a', points: [[1, 2], [3, 4]] }, { id: 'b', points: [[1, 2, 5], [3, 4, 6]] },
      line('c', ramp, { sketch: true }), line('flat', [127, 127, 127, 127], { sketch: true }),
      { id: 'dot', points: [[1, 1]] }, { id: 'bad' }
    ]);
    expect(ink.strokes.map((s) => s.id)).toEqual(['a', 'b', 'c', 'flat']);
    expect([ink.marked, ink.pressed]).toEqual([2, 1]);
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
    expect(paths.reduce((n, p) => n + joints(p.d), 0)).toBe(9 + 9 + 2);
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
  it('weight scales widths', () => {
    expect(mm(inkPaths(ink, look({ pressure: 'off', weight: 2 }), 0.5)[0].width)).toBeCloseTo(0.8, 2);
  });
  it('the key changes only with what the paths depend on', () => {
    const a = look();
    expect(pathsKey({ ...a, scale: 3, x: 9 }, 0.5)).toBe(pathsKey(a, 0.5));
    const fixed = look({ grow: false });
    expect(pathsKey({ ...fixed, scale: 3 }, 0.5)).not.toBe(pathsKey(fixed, 0.5));
    // What shows is not in the key: it is the same array for as long as it is the same.
    const hidden = ['m'];
    expect(visibleStrokes(ink, { ...a, hidden })).toBe(visibleStrokes(ink, { ...a, hidden, x: 9 }));
    expect(visibleStrokes(ink, { ...a, hidden })).not.toBe(visibleStrokes(ink, a));
  });
});
