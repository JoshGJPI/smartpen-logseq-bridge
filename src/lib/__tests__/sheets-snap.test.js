/** Snapping: each kind, the nearest winning, zoom, resizing, Ctrl. Boxes in inches on an 18 × 24 sheet with 2" margins. */
import { describe, it, expect } from 'vitest';
import { prepareSnap, snapMove, snapResize, scaleFrom, flipSnaps, DEFAULT_SNAPS, SCALE_STEPS } from '../sheets/snap.js';
import { prepareInk } from '../sheets/ink.js';
import { inkGeo, itemBox } from '../sheets/layout.js';
import { NCODE_INCH } from '../print/print-layout.js';

const box = (x, y, w = 2, h = 2) => ({ x, y, w, h });
const only = (...kinds) => ({ objects: false, spacing: false, sheet: false, grid: false, ...Object.fromEntries(kinds.map((k) => [k, true])) });
const ctx = (others = [], over = {}) => prepareSnap({ others, dims: { w: 18, h: 24 }, area: { x0: 2, y0: 2, x1: 16, y1: 22 }, spacing: 1, grid: 0.5, ...over });
const move = (others, b, on, o = {}) => {
  const s = snapMove(ctx(others), b, { reach: 0.2, on, ...o });
  return { x: b.x + s.dx, y: b.y + s.dy, guides: s.guides };
};
const gaps = (r) => r.guides.filter((g) => g.type === 'gap').map((g) => Number((g.to - g.from).toFixed(6)));

describe('moving: other items', () => {
  const o = box(5, 5, 3, 4);
  it.each([
    ['left to left', box(5.1, 12), 5], ['left to right', box(7.9, 12), 8], ['right to left', box(3.1, 12), 3], ['right to right', box(6.1, 12), 6],
    ['center to center', box(5.6, 12), 5.5]
  ])('%s', (_n, b, x) => expect(move([o], b, only('objects')).x).toBeCloseTo(x, 9));
  it('never an edge to a center', () => expect(move([o], box(6.5 + 0.1, 12, 7), only('objects')).x).toBe(6.6));
  it('across and down apart, each with its line, from one box to the other', () => {
    const r = move([o], box(5.1, 11, 2, 2), only('objects'));
    expect([r.x, r.y]).toEqual([5, 11]);
    expect(r.guides).toEqual([{ type: 'line', axis: 'x', at: 5, from: 5, to: 13 }]);
  });
  it('the nearest wins', () => {
    expect(move([box(5, 5), box(5.3, 9)], box(5.12, 14), only('objects')).x).toBeCloseTo(5, 9);
    expect(move([box(5, 5), box(5.3, 9)], box(5.18, 14), only('objects')).x).toBeCloseTo(5.3, 9);
  });
  it('8 px is less paper the closer you look', () => {
    const at = (z) => move([o], box(5.1, 12), only('objects'), { reach: 8 / z }).x;
    expect(at(40)).toBeCloseTo(5, 9);
    expect(at(100)).toBe(5.1);
  });
  it('nothing near: nothing moves', () => expect(move([o], box(11, 13), only('objects'))).toMatchObject({ x: 11, y: 13, guides: [] }));
});

describe('moving: the sheet', () => {
  it.each([['the margin', 2.1, 2], ['the edge', 0.1, 0], ['the other margin', 13.9, 14], ['the other edge', 16.1, 16], ['the center', 8.1, 8]])('%s', (_n, from, to) => {
    const r = move([], box(from, 10.6), only('sheet'));
    expect(r.x).toBeCloseTo(to, 9);
    expect(r.guides).toMatchObject([{ type: 'line', axis: 'x', sheet: true, from: 0, to: 24 }]);
  });
  it('the grid only when nothing else is near', () => {
    expect(move([], box(5.2, 2.1), only('sheet', 'grid'))).toMatchObject({ x: 5, y: 2 });
    expect(move([], box(5.2, 5.4), only('sheet'))).toMatchObject({ x: 5.2, y: 5.4 });
    expect(move([], box(5.3, 5.74), only('grid'))).toMatchObject({ x: 5.5, y: 5.5 });
  });
});

describe('moving: gaps', () => {
  it('the standard spacing on either side, its length on the guide', () => {
    const r = move([box(5, 5)], box(8.1, 5.5), only('spacing'));
    expect(r.x).toBeCloseTo(8, 9);
    expect(gaps(r)).toEqual([1]);
    expect(move([box(5, 5)], box(1.9, 5.5), only('spacing')).x).toBeCloseTo(2, 9);
  });
  it('only beside something', () => expect(move([box(5, 5)], box(8.1, 9), only('spacing')).x).toBe(8.1));
  it('in the middle of two', () => {
    const r = move([box(2.5, 5), box(11, 5)], box(6.6, 5), only('spacing'));
    expect(r.x).toBeCloseTo(6.75, 9);
    expect(gaps(r)).toEqual([2.25, 2.25]);
  });
  it('not through a third item that lies there', () => expect(move([box(2.5, 5), box(11, 5), box(8.8, 6, 1, 3)], box(6.65, 5), only('spacing')).x).not.toBeCloseTo(6.75, 6));
  it('the gap two others have, on either side, drawn twice', () => {
    const two = [box(5, 5), box(7.7, 5)];
    const r = move(two, box(10.5, 5), only('spacing'));
    expect(r.x).toBeCloseTo(10.4, 9);
    expect(gaps(r)).toEqual([0.7, 0.7]);
    expect(move(two, box(2.2, 5), only('spacing')).x).toBeCloseTo(2.3, 9);
  });
  it('down as well as across', () => expect(move([box(5, 5), box(5, 8.4)], box(5, 11.9), only('spacing')).y).toBeCloseTo(11.8, 9));
  it('the margin is a neighbor', () => {
    expect(move([box(3.5, 5)], box(7.1, 5), only('spacing')).x).toBeCloseTo(7, 9); // 1 1/2" from the margin, again
    expect(move([box(12, 5)], box(5.95, 5), only('spacing')).x).toBeCloseTo(6, 9); // centered between margin and item
  });
});

describe('straight, and Ctrl', () => {
  it('a held axis takes no snap and no guide', () => {
    const r = move([box(5, 5)], box(5.1, 5.1), DEFAULT_SNAPS, { hold: 'y' });
    expect(r).toMatchObject({ x: 5, y: 5.1 });
    expect(r.guides.every((g) => g.axis === 'x')).toBe(true);
  });
  it('Ctrl turns off what is on, or on when all is off', () => {
    expect(flipSnaps(DEFAULT_SNAPS)).toEqual(only());
    expect(flipSnaps(only('grid'))).toEqual(only());
    expect(flipSnaps(only())).toEqual(DEFAULT_SNAPS);
  });
});

describe('resizing', () => {
  const BR = { x: 1, y: 1 };
  const size = (others, b, corner, k, on, o = {}) => {
    const s = snapResize(ctx(others), b, corner, k, { reach: 0.2, on, ...o });
    return { ...scaleFrom(b, corner, s.k), k: s.k, guides: s.guides };
  };
  it.each([[{ x: 1, y: 1 }, 4, 6], [{ x: -1, y: -1 }, 2, 3], [{ x: 1, y: -1 }, 4, 3], [{ x: -1, y: 1 }, 2, 6]])('the corner opposite %o stays', (c, x, y) => {
    expect(scaleFrom(box(4, 6, 2, 3), c, 2)).toEqual({ x, y, w: 4, h: 6 });
  });
  it('the moving edge to an edge, the fixed one to nothing', () => {
    const r = size([box(9, 14, 3, 1)], box(4, 4, 3, 4), BR, 1.65, only('objects'));
    expect(r.x + r.w).toBeCloseTo(9, 9);
    expect(r.h / r.w).toBeCloseTo(4 / 3, 9);
    expect(r.guides).toContainEqual({ type: 'line', axis: 'x', at: 9, from: 4, to: 15 });
    expect(size([box(4, 14, 9, 1)], box(4, 4, 3, 4), BR, 1.3, only('objects')).guides).toEqual([]);
  });
  it('as wide or as high as another', () => {
    const r = size([box(10, 14, 4.2, 1)], box(4, 4, 3, 4), BR, 1.38, only('objects'));
    expect(r.w).toBeCloseTo(4.2, 9);
    expect(r.guides.filter((g) => g.size)).toHaveLength(2);
  });
  it('to the margins and the edges, from any corner', () => {
    expect(size([], box(12, 4, 3, 4), BR, 1.32, only('sheet'))).toMatchObject({ k: 4 / 3 });
    const r = size([], box(3, 4, 3, 4), { x: -1, y: -1 }, 1.32, only('sheet'));
    expect(r.x).toBeCloseTo(2, 9);
    expect(r.x + r.w).toBeCloseTo(6, 9);
  });
  it('to the spacing, and the gap on its other side', () => {
    const r = size([box(10, 4)], box(4, 4, 3, 2), BR, 1.65, only('spacing'));
    expect(r.x + r.w).toBeCloseTo(9, 9);
    const even = size([box(2, 4, 1.5, 2), box(12, 4)], box(5.1, 4, 3, 2), BR, 1.8, only('spacing'));
    expect(even.x + even.w).toBeCloseTo(12 - 1.6, 9);
    expect(gaps(even)).toEqual([1.6, 1.6]);
  });
  it('to a round percentage of life size, one item only', () => {
    expect(size([], box(4, 4, 1, 1), BR, 1.62, only('sheet'), { steps: SCALE_STEPS.map((s) => s / 1.25) }).k * 1.25).toBeCloseTo(2, 9);
    expect(size([], box(4, 4, 1, 1), BR, 1.62, only('sheet')).k).toBe(1.62);
  });
  it('measured by the corner: a flat item does not jump', () => {
    // Its lower edge is 0.05" from a match, which would take the corner 0.5" across.
    expect(size([box(4, 7.05, 1, 1)], box(4, 6, 10, 1), BR, 1, only('objects')).k).toBe(1);
  });
  it('to the grid when nothing else is near, and never past its limits', () => {
    const r = size([], box(4.1, 4.1, 3, 3), BR, 1.1, only('grid'));
    expect(r.x + r.w).toBeCloseTo(7.5, 9);
    expect(size([], box(12, 4, 3, 4), BR, 1.32, only('sheet'), { max: 1.31 }).k).toBe(1.31);
    expect(size([], box(4, 4), BR, -3, only(), { min: 0.1 }).k).toBe(0.1);
  });
});

describe('what an item shows', () => {
  const ink = (rotation) => prepareInk([{ id: 'title', points: [[10, 10], [20, 10]] }, { id: 'man', points: [[30, 30], [40, 60]] }], { rotation });
  const item = (over = {}) => ({ id: 'i', x: 4, y: 4, scale: 1, crop: 'ink', shown: null, ...over });
  const boxFor = (i, k) => itemBox(i, inkGeo(k, i));
  it('hidden strokes do not count', () => {
    const o = boxFor(item({ hidden: ['title'] }), ink(0));
    expect(o.w).toBeCloseTo(10 * NCODE_INCH, 9);
    expect(move([o], box(4 + o.w + 0.1, 15), only('objects')).x).toBeCloseTo(4 + o.w, 9);
  });
  it('a turned page snaps as it lies', () => {
    const o = boxFor(item(), ink(90));
    expect(o.w).toBeCloseTo(50 * NCODE_INCH, 9);
    expect(move([o], box(4 + o.w - 0.1, 15), only('objects')).x).toBeCloseTo(4 + o.w, 9);
  });
});
