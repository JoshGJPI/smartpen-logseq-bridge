/** Hiding strokes on a sheet: the pointer on a page, loops and clicks, the two rules, and ink that never moves. */
import { describe, it, expect } from 'vitest';
import { prepareInk, visibleStrokes, inkPaths, profileForStyle, outlinePath, INK_UNITS } from '../sheets/ink.js';
import { inkGeo, itemBox, toInk, inkLength, inkTransform, moveTo, SHEET_UNITS } from '../sheets/layout.js';
import { strokesInLoop, strokeNear, halfWidths } from '../sheets/pick.js';
import { hideStrokes, bringBack, keepOnly, showAll, hiddenStrokes, hasRule, writtenIds } from '../sheets/hide.js';
import { setShown, setLocked, setCrop, addItem } from '../sheets/edits.js';
import { newSheet, readSheet, serializeSheet } from '../sheets/normalize.js';
import { sheetSvgFile } from '../sheets/html.js';
import { isDoublePress, sheetKey } from '../sheets/view.js';
import { MYSCRIPT_INK_ORIGIN_MM, NCODE_TO_MM } from '../myscript-api.js';

const st = (id, ...pts) => ({ id, points: pts });
const A = st('a', [10, 10], [20, 10]); // the title
const B = st('b', [10, 30], [30, 50]);
const C = st('c', [40, 60], [40, 60.01]); // a dot
const page = (opts) => prepareInk([A, B, C], opts);
const sheetWith = (ink) => addItem(newSheet({ name: 'x', w: 18, h: 24 }), { kind: 'page', book: '1211', page: '17' }, ink).sheet;
const ids = (strokes) => strokes.map((s) => s.id);
const box = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** Where a stroke's first point is drawn, sheet inches: through the transform the screen and the PDF use. */
const drawnAt = (ink, item, id) => {
  const [k, , , , e, f] = inkTransform(item, inkGeo(ink, item)).match(/-?[\d.]+/g).map(Number);
  const { xy } = ink.strokes.find((s) => s.id === id);
  return { x: (xy[0] * k + e) / SHEET_UNITS, y: (xy[1] * k + f) / SHEET_UNITS };
};
const near = (p, q) => { expect(p.x).toBeCloseTo(q.x, 3); expect(p.y).toBeCloseTo(q.y, 3); };

describe('toInk', () => {
  const back = (ink, item) => {
    for (const s of ink.strokes) {
      const at = drawnAt(ink, item, s.id);
      const p = toInk(item, inkGeo(ink, item), at.x, at.y);
      near(p, { x: s.xy[0] / INK_UNITS, y: s.xy[1] / INK_UNITS });
    }
  };
  it.each([0, 90, 180, 270])('undoes the drawing of a page turned %i', (rotation) => {
    const ink = page({ rotation });
    const s = sheetWith(ink);
    back(ink, moveTo({ ...s.items[0], scale: 2.4 }, inkGeo(ink, s.items[0]), { x: 3, y: 1.5 }));
  });
  it('holds for the whole page, for hidden ink, and for a page changed or turned since it was placed', () => {
    const ink = page();
    const s = sheetWith(ink);
    back(ink, setCrop(s, 'i1', 'page').items[0]);
    back(ink, setShown(s, 'i1', ink, (i) => hideStrokes(ink, i, ['a'])).items[0]);
    back(prepareInk([A, B, C, st('new', [1, 2], [60, 80])]), s.items[0]);
    back(page({ rotation: 90 }), s.items[0]);
  });
  it('turns a length on the sheet into page units', () => {
    const ink = page();
    const item = sheetWith(ink).items[0];
    const g = inkGeo(ink, item);
    expect(toInk(item, g, 5, 5).x - toInk(item, g, 4, 5).x).toBeCloseTo(inkLength(item, 1), 9);
  });
});

describe('strokesInLoop', () => {
  const ink = page();
  const inLoop = (poly, strokes = ink.strokes) => ids(strokesInLoop(strokes, poly));
  it('takes a stroke at 70% of its length, not at less', () => {
    expect(inLoop(box(5, 5, 17, 15))).toEqual(['a']);
    expect(inLoop(box(5, 5, 16.9, 15))).toEqual([]);
    expect(inLoop(box(5, 5, 25, 15))).toEqual(['a']);
  });
  it('goes by length, not by points, which crowd where the pen was slow', () => {
    const slow = prepareInk([st('s', ...Array.from({ length: 20 }, (_, i) => [i / 20, 0]), [100, 0])]).strokes;
    expect(inLoop(box(-1, -1, 2, 1), slow)).toEqual([]);
    expect(inLoop(box(2, -1, 101, 1), slow)).toEqual(['s']);
  });
  it('takes a dot, a stroke with all its points in one place, and one crossing the loop twice', () => {
    expect(inLoop(box(39, 59, 41, 61))).toEqual(['c']);
    expect(inLoop(box(4, 4, 6, 6), prepareInk([st('d', [5, 5], [5, 5])]).strokes)).toEqual(['d']);
    expect(inLoop(box(41, 59, 43, 61))).toEqual([]);
    expect(inLoop(box(11, 5, 19, 15))).toEqual(['a']); // both ends outside, 80% inside
  });
  it('follows the shape of the loop, not its box', () => {
    const c = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 8 }, { x: 8, y: 8 }, { x: 8, y: 25 }, { x: 50, y: 25 }, { x: 50, y: 28 }, { x: 0, y: 28 }];
    expect(inLoop(c)).toEqual([]);
  });
  it('counts a loop drawn round twice, either way about', () => {
    const once = box(5, 5, 25, 15);
    expect(inLoop([...once, ...once])).toEqual(['a']);
    expect(inLoop([...once, ...once].reverse())).toEqual(['a']);
  });
  it('is nothing for a line', () => expect(inLoop([{ x: 0, y: 0 }, { x: 99, y: 99 }])).toEqual([]));
});

describe('strokeNear', () => {
  const ink = page();
  it('takes the nearest within reach, a dot too', () => {
    expect(strokeNear(ink.strokes, 15, 10.5, 1).id).toBe('a');
    expect(strokeNear(ink.strokes, 15, 12, 1)).toBeNull();
    expect(strokeNear(ink.strokes, 40.6, 60.4, 1).id).toBe('c');
    expect(strokeNear(ink.strokes, 10, 21, 50).id).toBe('b');
  });
  it('reaches from the drawn edge of a thick line, and goes by the middle where two are drawn over each other', () => {
    const two = prepareInk([st('thick', [0, 0], [10, 0]), st('thin', [0, 1], [10, 1])]).strokes;
    const half = (s) => (s.id === 'thick' ? 3 : 0.1);
    expect(strokeNear(two, 5, -3.4, 0.5, half).id).toBe('thick');
    expect(strokeNear(two, 5, 0.95, 0.5, half).id).toBe('thin');
    expect(strokeNear(two, 5, 0.2, 0.5, half).id).toBe('thick');
  });
  it('halves the width a line is drawn at', () => {
    const pressed = prepareInk([{ id: 'p', points: [100, 300, 550, 550, 300, 90].map((f, i) => [i, 0, i, f]) }]);
    for (const over of [{ pressure: 'all' }, { pressure: 'marked' }, { pressure: 'all', weight: 2, grow: false }, { pressure: 'all', grow: 'between' }]) {
      const item = { scale: 2, ink: { pressure: 'marked', profile: profileForStyle('brush'), weight: 1, grow: true, ...over } };
      const widest = Math.max(...inkPaths(pressed, item, 0.5).map((p) => p.width)) / INK_UNITS;
      const got = halfWidths(item, 0.5)(pressed.strokes[0]) * 2;
      expect(got).toBeGreaterThanOrEqual(widest * 0.95);
      expect(got).toBeLessThan(widest * 1.4);
    }
  });
});

describe('the two rules', () => {
  const ink = page();
  const later = prepareInk([A, B, C, st('new', [1, 1], [2, 2])]);
  const shows = (item, on = ink) => ids(visibleStrokes(on, item));
  it('hides, brings back, and lets later ink show', () => {
    const h = hideStrokes(ink, { id: 'i1' }, ['a', 'zz']);
    expect(h).toEqual({ id: 'i1', hidden: ['a'] });
    expect(shows(h, later)).toEqual(['b', 'c', 'new']);
    expect(ids(hiddenStrokes(ink, h))).toEqual(['a']);
    expect(hideStrokes(ink, h, ['c']).hidden).toEqual(['a', 'c']);
    expect(bringBack(ink, h, ['a'])).toEqual({ id: 'i1' });
  });
  it('keeps only what shows inside the loop, and later ink stays hidden', () => {
    const k = keepOnly(ink, { id: 'i1', hidden: ['a'] }, ['a', 'b']);
    expect(k).toEqual({ id: 'i1', only: ['b'] });
    expect(shows(k, later)).toEqual(['b']);
  });
  it('under Keep only, Hide and Bring back change the kept list', () => {
    const k = { id: 'i1', only: ['a', 'b'] };
    expect(hideStrokes(ink, k, ['a'])).toEqual({ id: 'i1', only: ['b'] });
    expect(bringBack(later, k, ['c'])).toEqual({ id: 'i1', only: ['a', 'b', 'c'] });
    expect(shows(bringBack(later, k, ['c']), later)).not.toContain('new');
  });
  it('follows the page again once all of it is back, by loop or by Show all', () => {
    expect(bringBack(ink, { id: 'i1', only: ['a', 'b'] }, ['c'])).toEqual({ id: 'i1' });
    expect(showAll(ink, { id: 'i1', only: ['a'] })).toEqual({ id: 'i1' });
    expect(showAll(ink, { id: 'i1', hidden: ['a'] })).toEqual({ id: 'i1' });
    expect([hasRule({ only: ['a', 'b', 'c'] }), hasRule({ hidden: [] }), hasRule({})]).toEqual([true, false, false]);
  });
  it('gives back the very same item when nothing changes, and never hides the last ink', () => {
    const plain = { id: 'i1' };
    for (const same of [hideStrokes(ink, plain, ['zz']), hideStrokes(ink, plain, ['a', 'b', 'c']), bringBack(ink, plain, ['a']),
      keepOnly(ink, plain, []), showAll(ink, plain)]) expect(same).toBe(plain);
    const k = { id: 'i1', only: ['a'] };
    expect(hideStrokes(ink, k, ['a'])).toBe(k);
  });
  it('leaves ids of ink no longer on the page alone', () => {
    expect(bringBack(ink, { hidden: ['gone', 'a'] }, ['a'])).toEqual({ hidden: ['gone'] });
    expect(hideStrokes(ink, { only: ['gone', 'a', 'b'] }, ['a'])).toEqual({ only: ['gone', 'b'] });
  });
});

describe('setShown', () => {
  const stays = (before, after, on, id = 'b') => near(drawnAt(on, after.items[0], id), drawnAt(on, before.items[0], id));
  it.each([0, 90, 180, 270])('leaves the ink that shows where it was, page turned %i', (rotation) => {
    const ink = page({ rotation });
    let s = sheetWith(ink);
    for (const fn of [(i) => hideStrokes(ink, i, ['a']), (i) => keepOnly(ink, i, ['b']), (i) => bringBack(ink, i, ['c']), (i) => showAll(ink, i)]) {
      const next = setShown(s, 'i1', ink, fn);
      expect(next).not.toBe(s);
      stays(s, next, ink);
      s = next;
    }
    expect(s.items[0].hidden ?? s.items[0].only).toBeUndefined();
  });
  it('shrinks the box to what shows, unless it is cropped to the page', () => {
    const ink = page();
    const s = sheetWith(ink);
    const h = (sheet) => itemBox(sheet.items[0], inkGeo(ink, sheet.items[0])).h;
    const hide = (sheet) => setShown(sheet, 'i1', ink, (i) => hideStrokes(ink, i, ['a']));
    expect(h(hide(s))).toBeLessThan(h(s));
    const whole = setCrop(s, 'i1', 'page');
    expect(h(hide(whole))).toBeCloseTo(h(whole), 9);
    stays(whole, hide(whole), ink);
  });
  it('on a page changed since it was placed: the ink stays, then and with the page turned or gone', () => {
    const s = sheetWith(page());
    const more = prepareInk([A, B, C, st('new', [1, 2], [60, 80])]);
    const next = setShown(s, 'i1', more, (i) => hideStrokes(more, i, ['a', 'new']));
    stays(s, next, more);
    const item = next.items[0];
    expect(itemBox(item, null)).toEqual(itemBox(item, inkGeo(more, item)));
  });
  it('refuses a locked item and a frozen sheet, and is no step when nothing changes', () => {
    const ink = page();
    const s = sheetWith(ink);
    const hide = (i) => hideStrokes(ink, i, ['a']);
    const locked = setLocked(s, 'i1', true);
    expect(setShown(locked, 'i1', ink, hide)).toBe(locked);
    const frozen = { ...s, frozen: { pages: {} } };
    expect(setShown(frozen, 'i1', ink, hide)).toBe(frozen);
    expect(setShown(s, 'i1', ink, (i) => hideStrokes(ink, i, ['zz']))).toBe(s);
  });
  it('is saved with the ids on one line, read back the same, and left out of the print', () => {
    const ink = page();
    const s = sheetWith(ink);
    const next = setShown(s, 'i1', ink, (i) => hideStrokes(ink, i, ['a', 'c']));
    const text = serializeSheet(next);
    expect(text).toContain('"hidden": ["a","c"]');
    expect(readSheet(text).sheet).toEqual(next);
    const frozen = { ...next, frozen: { at: '', pages: { '1211/17': { strokes: [A] } } } };
    expect(readSheet(serializeSheet(frozen)).sheet).toEqual(frozen);
    const svg = sheetSvgFile(next, () => ink);
    expect(svg).toContain('M1000 3000l2000 2000');
    expect(svg).not.toContain('M1000 1000');
    expect(outlinePath(hiddenStrokes(ink, next.items[0]))).toContain('M1000 1000l1000 0');
  });
});

describe('writtenIds', () => {
  const mm = (y0, y1) => ({ minY: (y0 - 20) * NCODE_TO_MM + MYSCRIPT_INK_ORIGIN_MM, maxY: (y1 - 20) * NCODE_TO_MM + MYSCRIPT_INK_ORIGIN_MM });
  const doc = (lastTranscribed) => {
    const lines = [{ id: 'S', kind: 'sketch', text: 'Man', yBounds: null }];
    const strokes = [{ id: 'free', points: [[0, 0], [1, 1]], lineId: null }, { id: 'drawn', points: [[0, 0], [9, 9]], lineId: 'S' }];
    for (let i = 0; i < 6; i++) {
      lines.push({ id: `L${i}`, text: `line ${i}`, yBounds: mm(20 + i * 6, 24 + i * 6) });
      strokes.push({ id: `w${i}`, points: [[10, 20 + i * 6], [20, 24 + i * 6]], lineId: `L${i}` });
    }
    return { transcript: { lastTranscribed, lines }, strokes };
  };
  it('is the ink of written lines, not of a sketch, on a page whose links can be trusted', () => {
    expect(writtenIds(doc('2026-09-15T10:00:00Z'))).toEqual(['w0', 'w1', 'w2', 'w3', 'w4', 'w5']);
    expect(writtenIds(doc('2026-01-15T10:00:00Z'))).toEqual([]);
    expect(writtenIds({ strokes: [] })).toEqual([]);
  });
});

describe('presses and keys', () => {
  it('two quick presses in one place on one item', () => {
    const a = { id: 'i1', t: 1000, x: 50, y: 50 };
    expect(isDoublePress(a, { ...a, t: 1300, x: 53 })).toBe(true);
    for (const b of [{ ...a, t: 1600 }, { ...a, t: 1300, x: 60 }, { ...a, t: 1300, id: 'i2' }]) expect(isDoublePress(a, b)).toBe(false);
    expect(isDoublePress(null, a)).toBe(false);
  });
  it('while hiding, Delete never takes the item off and Escape is Done', () => {
    const k = (key, hiding, over = {}) => sheetKey({ key, ...over }, hiding ? 'hide' : '');
    expect(['Delete', 'Escape', 'h', 'b', 'K', '0'].map((x) => k(x, true))).toEqual([null, 'done', 'hide', 'show', 'only', 'fit']);
    expect(['Delete', 'Escape', 'h', 'b', 'k'].map((x) => k(x, false))).toEqual(['remove', 'deselect', 'start-hiding', null, null]);
    expect(k('z', true, { ctrlKey: true })).toBe('undo');
    expect(k('h', true, { ctrlKey: true })).toBeNull();
    expect(['Delete', 'Escape', 'm', 'b', '0'].map((key) => sheetKey({ key }, 'measure'))).toEqual([null, 'done', 'measure', null, 'fit']);
  });
});
