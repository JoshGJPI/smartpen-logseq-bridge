/** Align, space evenly, Tidy up, the stack, and the edits that write a drag down. */
import { describe, it, expect } from 'vitest';
import { alignPlaces, spreadPlaces, tidyPlaces } from '../sheets/arrange.js';
import * as E from '../sheets/edits.js';
import { newSheet, readSheet, serializeSheet } from '../sheets/normalize.js';
import { prepareInk } from '../sheets/ink.js';
import { inkGeo, itemBox, boxesOverlap, isInside, shiftBox, shiftCss, unionBox, holdsBox } from '../sheets/layout.js';
import { arrowMove, cornerAt, sheetKey } from '../sheets/view.js';
import { rulerTicks } from '../sheets/ruler.js';

const it3 = (id, x, y, w = 2, h = 2, fixed = false) => ({ id, box: { x, y, w, h }, fixed });
const area = { x0: 2, y0: 2, x1: 16, y1: 22 };
const obj = (m) => Object.fromEntries(m);

describe('align', () => {
  const two = [it3('a', 3, 3, 2, 4), it3('b', 7, 5, 4, 2)];
  it.each([['left', 'b', 3, 5], ['center', 'a', 6, 3], ['right', 'a', 9, 3], ['top', 'b', 7, 3], ['middle', 'b', 7, 4], ['bottom', 'a', 3, 3]])('%s', (how, id, x, y) => {
    expect(obj(alignPlaces(two, how, area))[id]).toEqual({ x, y });
  });
  it('one alone goes to the margins', () => expect(obj(alignPlaces([two[1]], 'right', area)).b).toEqual({ x: 12, y: 5 }));
  it('others come to a locked one, which stays', () => {
    const p = alignPlaces([...two, it3('c', 12, 9, 1, 1, true)], 'left', area);
    expect([...p.keys()]).toEqual(['a', 'b']);
    expect(p.get('a').x).toBe(12);
    expect(alignPlaces([it3('c', 1, 1, 1, 1, true)], 'left', area).size).toBe(0);
  });
});

describe('space evenly', () => {
  it('the outer two stay', () => {
    expect(obj(spreadPlaces([it3('c', 14, 0), it3('a', 2, 5), it3('b', 5, 9, 4)], 'x'))).toEqual({ b: { x: 7, y: 9 } });
    expect(obj(spreadPlaces([it3('a', 0, 2), it3('b', 3, 5), it3('c', 1, 12)], 'y'))).toEqual({ b: { x: 3, y: 7 } });
  });
  it('a locked one in between stays, and the rest share the room beside it', () => {
    const p = spreadPlaces([it3('a', 0, 0), it3('b', 2.5, 0), it3('c', 6, 0, 2, 2, true), it3('d', 8.5, 0), it3('e', 16, 0)], 'x');
    expect(obj(p)).toEqual({ b: { x: 3, y: 0 }, d: { x: 11, y: 0 } });
  });
  it('two or fewer: nothing', () => expect(spreadPlaces([it3('a', 0, 0), it3('b', 9, 0)], 'x').size).toBe(0));
});

describe('tidy up', () => {
  const apply = (items, places) => items.map((i) => ({ ...i, box: { ...i.box, ...places.get(i.id) } }));
  const check = (items, spacing) => {
    for (const a of items) {
      if (!a.fixed) expect(isInside(a.box, area)).toBe(true);
      for (const b of items) if (a !== b) expect(boxesOverlap({ x: a.box.x - spacing + 1e-6, y: a.box.y - spacing + 1e-6, w: a.box.w + 2 * spacing - 2e-6, h: a.box.h + 2 * spacing - 2e-6 }, b.box)).toBe(false);
    }
  };
  it('rows in reading order, the spacing apart; again changes nothing', () => {
    const items = [it3('d', 3, 12, 5, 3), it3('b', 9, 2.5, 6, 3), it3('a', 2.2, 3, 5, 4), it3('c', 1, 9, 4, 2)];
    const p = tidyPlaces(items, area, 1);
    expect(obj(p)).toEqual({ a: { x: 2, y: 2 }, b: { x: 8, y: 2 }, c: { x: 2, y: 7 }, d: { x: 7, y: 7 } });
    const done = apply(items, p);
    check(done, 1);
    expect(tidyPlaces(done, area, 1)).toEqual(p);
  });
  it('round a locked item, wherever it is', () => {
    for (const [x, y] of [[2, 2], [7, 3], [2, 6], [13, 1], [0, 0]]) {
      const items = [it3('L', x, y, 4, 5, true), it3('a', 3, 3, 5, 4), it3('b', 9, 3, 6, 3), it3('c', 3, 9, 4, 2), it3('d', 5, 15, 5, 3)];
      const p = tidyPlaces(items, area, 0.5);
      expect(p.has('L')).toBe(false);
      check(apply(items, p), 0.5);
    }
  });
  it('a locked item across the whole width: rows go on below it', () => {
    expect(obj(tidyPlaces([it3('L', 0, 0, 18, 6, true), it3('a', 3, 3)], area, 1)).a).toEqual({ x: 2, y: 7 });
  });
  it('packs closer when reading order does not fit, and says so when nothing does', () => {
    const items = [it3('a', 2, 2, 9, 2), it3('b', 2, 5, 9, 9), it3('c', 2, 15, 4, 2), it3('d', 2, 18, 4, 8), it3('e', 2, 27, 9, 7)];
    const p = tidyPlaces(items, area, 1);
    check(apply(items, p), 1);
    expect(tidyPlaces([it3('a', 2, 2, 15, 2)], area, 1)).toBeNull();
    expect(tidyPlaces([it3('L', 0, 0, 18, 24, true), it3('a', 2, 2)], area, 1)).toBeNull();
  });
});

const strokes = [{ id: 's1', points: [[10, 10], [30, 40]] }, { id: 's2', points: [[5, 5], [6, 9]] }];
const ink = prepareInk(strokes);
const geoOf = (i) => inkGeo(ink, i);
const boxOf = (i) => itemBox(i, geoOf(i));
const sheetOf = (n) => { let s = newSheet({ name: 'P', w: 18, h: 24 }); for (let i = 0; i < n; i++) s = E.addItem(s, { kind: 'page', book: 1, page: 1 }, ink).sheet; return s; };

describe('writing a drag down', () => {
  it('moves several, never a locked one', () => {
    const s = E.setLocked(sheetOf(3), 'i2', true);
    const n = E.shiftItems(s, new Set(['i1', 'i2', 'i3']), geoOf, { dx: 1, dy: -2 });
    expect(boxOf(n.items[0]).x).toBeCloseTo(boxOf(s.items[0]).x + 1, 9);
    expect(boxOf(n.items[2]).y).toBeCloseTo(boxOf(s.items[2]).y - 2, 9);
    expect(n.items[1]).toBe(s.items[1]);
    const frozen = { ...s, frozen: { pages: {} } };
    expect(E.shiftItems(frozen, new Set(['i1']), geoOf, { dx: 1 })).toBe(frozen);
    expect(E.placeItems(frozen, geoOf, new Map([['i1', { x: 0, y: 0 }]]))).toBe(frozen);
    expect(E.restack(frozen, new Set(['i1']), 'front', boxOf)).toBe(frozen);
    expect(E.removeItems(s, new Set(['i1', 'i2'])).items.map((i) => i.id)).toEqual(['i2', 'i3']);
  });
  it('enlarges several about one point, keeping how they lie to each other', () => {
    const s = sheetOf(2);
    const by = { k: 1.5, ax: 3, ay: 4 };
    const n = E.shiftItems(s, new Set(['i1', 'i2']), geoOf, by);
    n.items.forEach((i, at) => {
      const want = shiftBox(boxOf(s.items[at]), by);
      for (const k of ['x', 'y', 'w', 'h']) expect(boxOf(i)[k]).toBeCloseTo(want[k], 9);
    });
  });
  it('an item whose page has changed goes by the drag alone; no drag writes nothing', () => {
    const s = sheetOf(1);
    const more = prepareInk([...strokes, { id: 's3', points: [[1, 1], [50, 60]] }]);
    const geo2 = (i) => inkGeo(more, i);
    const was = itemBox(s.items[0], geo2(s.items[0]));
    const now = E.shiftItems(s, new Set(['i1']), geo2, { dx: 0.5 }).items[0];
    expect(itemBox(now, geo2(now)).x).toBeCloseTo(was.x + 0.5, 9);
    expect(itemBox(now, geo2(now)).y).toBeCloseTo(was.y, 9);
    expect(E.shiftItems(s, new Set(['i1']), geo2, { dx: 1e-9 })).toBe(s);
    expect(E.placeItems(s, geo2, new Map([['i1', was]]))).toBe(s);
  });
  it('an item whose page is gone can still be moved', () => {
    const s = sheetOf(1);
    const n = E.shiftItems(s, new Set(['i1']), () => null, { dx: 1, dy: 1 });
    expect(n.items[0].x).toBeCloseTo(s.items[0].x + 1, 9);
  });
  it('a page dropped has its corner there', () => {
    const s = E.addItem(sheetOf(1), { kind: 'page', book: 1, page: 2 }, ink, { at: { x: 5, y: 6 } }).sheet;
    expect(boxOf(s.items[1])).toMatchObject({ x: 5, y: 6 });
  });
});

describe('the stack', () => {
  const s = { frozen: null, items: ['a', 'b', 'c', 'd'].map((id) => ({ id, locked: false })) };
  const at = { a: { x: 0, y: 0, w: 2, h: 2 }, b: { x: 9, y: 9, w: 1, h: 1 }, c: { x: 1, y: 1, w: 2, h: 2 }, d: { x: 5, y: 5, w: 1, h: 1 } };
  const order = (ids, how, from = s) => E.restack(from, new Set(ids), how, (i) => at[i.id]).items.map((i) => i.id).join('');
  it('past the next one it overlaps, else one place', () => {
    expect(order(['a'], 'forward')).toBe('bcad');
    expect(order(['b'], 'forward')).toBe('acbd');
    expect(order(['c'], 'back')).toBe('cabd');
    expect(order(['d'], 'back')).toBe('abdc');
  });
  it('to the ends, several keeping their order', () => {
    expect(order(['a', 'c'], 'front')).toBe('bdac');
    expect(order(['b', 'd'], 'bottom')).toBe('bdac');
    expect(order(['a', 'b'], 'forward')).toBe('cabd');
  });
  it('the same sheet when nothing changes, or it is locked', () => {
    expect(E.restack(s, new Set(['d']), 'forward', (i) => at[i.id])).toBe(s);
    expect(E.restack(s, new Set(['c', 'd']), 'front', (i) => at[i.id])).toBe(s);
    const locked = { ...s, items: s.items.map((i) => ({ ...i, locked: i.id === 'a' })) };
    expect(E.restack(locked, new Set(['a']), 'front', (i) => at[i.id])).toBe(locked);
  });
});

describe('spacing and grid in the file', () => {
  it('have a value that suits the paper, are kept, and are held to sense', () => {
    expect(readSheet({ version: 1, w: 8, h: 10 }).sheet).toMatchObject({ spacing: 0.5, grid: 0.5 });
    const s = E.setPaper(newSheet({ name: 'x' }), { spacing: 0.75, grid: 0 });
    expect(s).toMatchObject({ spacing: 0.75, grid: 1 / 16 });
    expect(readSheet(serializeSheet(s)).sheet).toEqual(s);
    expect(readSheet({ version: 1, w: 18, h: 24, spacing: 'wide' }).ok).toBe(false);
  });
});

describe('looking and keys', () => {
  it('boxes', () => {
    expect(unionBox([])).toBeNull();
    expect(unionBox([{ x: 1, y: 5, w: 2, h: 1 }, { x: 2, y: 0, w: 5, h: 2 }])).toEqual({ x: 1, y: 0, w: 6, h: 6 });
    expect(holdsBox({ x: 0, y: 0, w: 5, h: 5 }, { x: 1, y: 1, w: 4, h: 5 })).toBe(false);
    expect(shiftCss({ dx: 1, dy: 0.5 })).toBe('translate(1000.00px, 500.00px)');
    expect(shiftCss({ k: 2, ax: 1, ay: 0 })).toBe('translate(-1000.00px, 0.00px) scale(2)');
  });
  it('arrows', () => {
    expect(arrowMove({ key: 'ArrowLeft' })).toEqual({ dx: -0.125, dy: 0 });
    expect(arrowMove({ key: 'ArrowDown', shiftKey: true })).toEqual({ dx: 0, dy: 1 });
    expect(arrowMove({ key: 'ArrowLeft', altKey: true })).toBeNull();
    expect(arrowMove({ key: 'a' })).toBeNull();
  });
  it('the stack and select all, not while hiding', () => {
    expect(sheetKey({ key: ']', ctrlKey: true })).toBe('forward');
    expect(sheetKey({ key: '{', code: 'BracketLeft', ctrlKey: true, shiftKey: true })).toBe('bottom');
    expect(sheetKey({ key: 'a', ctrlKey: true })).toBe('all');
    expect(sheetKey({ key: 'a', ctrlKey: true }, true)).toBeNull();
  });
  it('handles: at each corner, and only from outside a small box', () => {
    const view = { x: 0, y: 0, z: 10 };
    const b = { x: 10, y: 10, w: 10, h: 10 };
    expect(cornerAt(view, b, 197, 203)).toEqual({ x: 1, y: 1 });
    expect(cornerAt(view, b, 150, 100)).toBeNull();
    expect(cornerAt(view, { ...b, w: 2 }, 104, 104)).toBeNull();
    expect(cornerAt(view, { ...b, w: 2 }, 96, 96)).toEqual({ x: -1, y: -1 });
  });
  it('rulers: finer as you zoom, only what is in view and on the paper', () => {
    const at = (z, start = 0) => rulerTicks({ z, start, length: 500, inches: 18 });
    expect(at(20).labels.map((l) => l.text).slice(0, 3)).toEqual(['0', '2', '4']);
    expect(at(20).labels.at(-1)).toEqual({ at: 360, text: '18' });
    expect(at(100, -250).labels.map((l) => l.text)).toEqual(['3', '4', '5', '6', '7']);
    expect(at(3).d.length).toBeLessThan(400);
  });
});
