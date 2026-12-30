import { describe, it, expect } from 'vitest';
import { COMMON_SIZES, commonFor, commonDims, isSide, hasPaper, defaultMargin, sheetDims, drawArea, maxMargin, sizeLabel } from '../sheets/sizes.js';
import { parseInches, formatInches, parsePercent, formatPercent } from '../sheets/inches.js';
import { prepareInk } from '../sheets/ink.js';
import { inkGeo, itemBox, settle, moveTo, rescale, resizeTo, centerIn, fitTo, isInside, inkTransform, itemAt, SHEET_UNITS } from '../sheets/layout.js';
import { fitView, zoomAt, panBy, toSheet, sheetKey } from '../sheets/view.js';
import { NCODE_INCH } from '../print/print-layout.js';

const K = NCODE_INCH;
const st = (id, ...pts) => ({ id, points: pts });
const ink = (strokes, page) => prepareInk(strokes, page);
const item = (over = {}) => ({ id: 'i1', x: 0, y: 0, scale: 1, crop: 'ink', shown: null, ...over });
const A = st('a', [10, 10], [20, 30]);
const B = st('b', [5, 40], [40, 50]);

describe('sizes', () => {
  it('turns with the sheet and keeps a drawing area whatever the margin', () => {
    expect(sheetDims({ w: 36, h: 24 })).toEqual({ w: 36, h: 24 });
    expect(drawArea({ w: 8, h: 10, marginIn: 1 })).toEqual({ x0: 1, y0: 1, x1: 7, y1: 9 });
    const s = { w: 8, h: 10, marginIn: 50 };
    expect(drawArea(s).x1 - drawArea(s).x0).toBeGreaterThanOrEqual(8 / 3);
    expect(maxMargin(s)).toBeLessThanOrEqual(8 / 3);
    expect(sheetDims({ w: 17, h: 11 })).toEqual({ w: 17, h: 11 });
    expect(sheetDims({ w: 22, h: 24 })).toEqual({ w: 22, h: 24 });
    expect([{ w: 11, h: 17 }, { w: 36, h: 24 }, { w: 22.5, h: 30.13 }].map(sizeLabel)).toEqual(['11 × 17 in', '36 × 24 in', '22 1/2 × 30.13 in']);
  });
  it('knows a common size either way up, and any other as its own', () => {
    for (const s of COMMON_SIZES) for (const wide of [true, false]) {
      const d = commonDims(s, wide);
      expect(d.w > d.h).toBe(wide);
      expect(COMMON_SIZES[commonFor(d)]).toBe(s);
    }
    expect(commonFor({ w: 22, h: 22 })).toBe(-1);
    expect([{ w: 11, h: 8.5 }, { w: 5.5, h: 8.5 }].map((d) => COMMON_SIZES[commonFor(d)].as)).toEqual(['Letter', 'Half Letter']);
    expect(new Set(COMMON_SIZES.map((s) => `${s.short}/${s.long}`)).size).toBe(COMMON_SIZES.length);
  });
  it('takes 4 to 100 inches a side', () => {
    expect([4, 22.5, 100].every(isSide)).toBe(true);
    expect([3.99, 100.1, 0, -5, NaN, '22', null].some(isSide)).toBe(false);
    expect(hasPaper({ w: 0, h: 24 })).toBe(false);
    expect([4, 8, 16, 18].map((w) => defaultMargin({ w, h: 30 }))).toEqual([0.5, 1, 1.5, 2]);
  });
});

describe('inches', () => {
  it.each([['4 1/2', 4.5], ['4-1/2"', 4.5], ['4½', 4.5], ['1/2', 0.5], ['4.25 in', 4.25], ['.5', 0.5], ['-1 1/4', -1.25], ['12"', 12], ['0', 0]])('reads %s', (t, v) => {
    expect(parseInches(t)).toBe(v);
  });
  it.each(['', 'abc', '1/0', '4 1/2 3', '1e3', '--2', null])('refuses %s', (t) => expect(parseInches(t)).toBeNull());
  it('shows sixteenths only when it is one', () => {
    expect(formatInches(4.5)).toBe('4 1/2"');
    expect(formatInches(0.0625)).toBe('1/16"');
    expect(formatInches(4.53)).toBe('4.53"');
    expect(formatInches(-1.25)).toBe('-1 1/4"');
    expect(formatInches(0)).toBe('0"');
    expect(formatInches(0.9999)).toBe('1"');
  });
  it('reads percentages', () => {
    expect(parsePercent('150%')).toBe(1.5);
    expect(parsePercent('0')).toBeNull();
    expect(parsePercent('-5')).toBeNull();
    expect(formatPercent(1.2361)).toBe('123.6%');
  });
});

describe('item boxes', () => {
  it('is life size at scale 1', () => {
    const i = ink([A]);
    const b = itemBox(item(), inkGeo(i, item()));
    expect(b.w).toBeCloseTo(10 * K, 9);
    expect(b.h).toBeCloseTo(20 * K, 9);
  });
  it('keeps the ink that was there where it was when more ink is added to the page', () => {
    const one = ink([A]);
    const placed = settle(item({ x: 3, y: 4, scale: 2 }), inkGeo(one, item()));
    const two = ink([A, B]);
    const geo = inkGeo(two, placed);
    const b = itemBox(placed, geo);
    // A's corner (10, 10) in the new box is still at 3, 4
    expect(b.x + (10 - geo.x0) * K * 2).toBeCloseTo(3, 9);
    expect(b.y + (10 - geo.y0) * K * 2).toBeCloseTo(4, 9);
    expect(settle(placed, geo).x).toBeCloseTo(b.x, 9);
  });
  it('keeps the middle when the page is turned', () => {
    const placed = settle(item({ x: 3, y: 4 }), inkGeo(ink([A]), item()));
    const was = itemBox(placed, placed.shown);
    const now = itemBox(placed, inkGeo(ink([A], { rotation: 90 }), placed));
    expect(now.w).toBeCloseTo(was.h, 6);
    expect(now.x + now.w / 2).toBeCloseTo(was.x + was.w / 2, 9);
    expect(now.y + now.h / 2).toBeCloseTo(was.y + was.h / 2, 9);
  });
  it('still has its box with the page gone', () => {
    const placed = settle(item({ x: 3, y: 4 }), inkGeo(ink([A]), item()));
    expect(itemBox(placed, inkGeo(null, placed))).toEqual(itemBox(placed, placed.shown));
  });
  it('gives a flat line a box, and an empty page its paper', () => {
    expect(itemBox(item(), inkGeo(ink([st('l', [1, 5], [9, 5])]), item())).h).toBeGreaterThan(0);
    expect(itemBox(item(), inkGeo(ink([]), item())).w).toBeGreaterThan(5);
  });
});

describe('placing', () => {
  const i = ink([A, B]);
  const geo = inkGeo(i, item());
  const area = { x0: 2, y0: 2, x1: 16, y1: 22 };
  it('moves, scales from the corner, and sizes by width or height', () => {
    expect(moveTo(item({ x: 1, y: 1 }), geo, { x: 5 })).toMatchObject({ x: 5, y: 1 });
    const r = rescale(item({ x: 1, y: 1 }), geo, 3);
    expect(r).toMatchObject({ x: 1, y: 1, scale: 3 });
    expect(itemBox(resizeTo(item(), geo, { w: 7 }), geo).w).toBeCloseTo(7, 9);
    expect(itemBox(resizeTo(item(), geo, { h: 7 }), geo).h).toBeCloseTo(7, 9);
    expect(resizeTo(item(), geo, { w: 0 })).toMatchObject({ scale: 1 });
  });
  it('fits the margins and centers', () => {
    const f = fitTo(item(), geo, area);
    const b = itemBox(f, geo);
    expect(isInside(b, area)).toBe(true);
    expect(Math.max(b.w / 14, b.h / 20)).toBeCloseTo(1, 9);
    expect(b.x + b.w / 2).toBeCloseTo(9, 9);
    const c = centerIn(item({ x: 0, y: 0 }), geo, area, { down: false });
    expect(c.y).toBe(0);
    expect(isInside({ x: 1.5, y: 3, w: 2, h: 2 }, area)).toBe(false);
  });
  it('puts a point of the page where the box says', () => {
    const it2 = settle(item({ x: 3, y: 4, scale: 2 }), geo);
    const [a, , , d, e, f] = inkTransform(it2, geo).match(/-?[\d.]+/g).map(Number);
    expect((geo.x0 * 100 * a + e) / SHEET_UNITS).toBeCloseTo(3, 3);
    expect((geo.y1 * 100 * d + f) / SHEET_UNITS).toBeCloseTo(4 + itemBox(it2, geo).h, 3);
  });
  it('finds the topmost item under a point', () => {
    const items = [{ id: 'a', b: { x: 0, y: 0, w: 5, h: 5 } }, { id: 'b', b: { x: 3, y: 3, w: 5, h: 5 } }];
    expect(itemAt(items, (x) => x.b, 4, 4).id).toBe('b');
    expect(itemAt(items, (x) => x.b, 1, 1).id).toBe('a');
    expect(itemAt(items, (x) => x.b, 9, 1)).toBeNull();
  });
});

describe('view', () => {
  const paper = { w: 18, h: 24 };
  const pane = { w: 800, h: 600 };
  it('fits, zooms about the pointer, and never loses the paper', () => {
    const v = fitView(paper, pane);
    expect(24 * v.z).toBeLessThanOrEqual(600);
    const z = zoomAt(v, 2, 100, 50);
    expect(toSheet(z, 100, 50).x).toBeCloseTo(toSheet(v, 100, 50).x, 9);
    const p = panBy(v, 1e6, -1e6, paper, pane);
    expect(p.x).toBeLessThan(800);
    expect(p.y + 24 * p.z).toBeGreaterThan(0);
  });
  it('reads keys', () => {
    const k = (key, o = {}) => sheetKey({ key, ...o });
    expect(k('z', { ctrlKey: true })).toBe('undo');
    expect(k('Z', { ctrlKey: true, shiftKey: true })).toBe('redo');
    expect(k('y', { ctrlKey: true })).toBe('redo');
    expect(k('0')).toBe('fit');
    expect(k('0', { ctrlKey: true })).toBeNull();
    expect(k('Delete')).toBe('remove');
    expect(k('a')).toBeNull();
  });
});
