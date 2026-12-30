/** Sheet sources: a page, a sketch, picked strokes; how they are added, kept in the file, frozen, and shown when gone. */
import { describe, it, expect } from 'vitest';
import { inkOfSource, sourceKey, sourceText, sourceProblem, pickedSources } from '../sheets/source.js';
import { prepareInk } from '../sheets/ink.js';
import { addItem, freezeSheet, unfreezeSheet } from '../sheets/edits.js';
import { newSheet, readSheet, serializeSheet } from '../sheets/normalize.js';
import { inkGeo, itemBox } from '../sheets/layout.js';

const st = (id, x, lineId) => ({ id, points: [[x, 10, 1, 90], [x + 4, 20, 2, 300], [x + 5, 24, 3, 100]], ...(lineId ? { lineId } : {}) });
const strokes = [st('s1', 10, 'sk'), st('s2', 20, 'sk'), st('s3', 60)];
const ink = prepareInk(strokes);
const sketch = { kind: 'sketch', book: '1211', page: '17', line: 'sk' };
const picks = { kind: 'strokes', book: '1211', page: '17', ids: ['s3', 'gone'] };

describe('inkOfSource', () => {
  it('gives the part of the page, the same object each time', () => {
    expect(inkOfSource(ink, { kind: 'page' })).toBe(ink);
    expect(inkOfSource(ink, sketch).strokes.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(inkOfSource(ink, sketch)).toBe(inkOfSource(ink, { ...sketch }));
    expect(inkOfSource(ink, picks).strokes.map((s) => s.id)).toEqual(['s3']);
    expect(inkOfSource(ink, picks)).toBe(inkOfSource(ink, picks));
    expect(inkOfSource(ink, { ...sketch, line: 'x' }).strokes).toEqual([]);
  });
});

describe('words', () => {
  it('says where an item comes from and why it is empty', () => {
    expect(sourceText(sketch, 'JPI · P17')).toBe('Sketch on JPI · P17');
    expect(sourceText({ ...picks, ids: ['a'] }, 'JPI · P17')).toBe('1 stroke from JPI · P17');
    expect(sourceText({ kind: 'photo' }, '')).toBe('Another kind of source');
    expect(sourceProblem({ state: 'missing' }, sketch)).toBe('The sketch is gone');
    expect(sourceProblem({ state: 'missing', gone: true }, sketch)).toBe('Its page is gone');
    expect(sourceProblem({ state: 'missing' }, picks)).toBe('Its strokes are gone');
    expect(sourceProblem({ state: 'ok' }, picks)).toBe('');
  });
});

describe('on a sheet', () => {
  const base = newSheet({ name: 'S', w: 18, h: 24 });
  const both = addItem(addItem(base, sketch, inkOfSource(ink, sketch), { title: 'Crab' }).sheet, picks, inkOfSource(ink, picks)).sheet;
  it('pages, sketches and strokes all come in the same way: between thickening and not', () => {
    expect(both.items.map((i) => i.ink.grow)).toEqual(['between', 'between']);
    expect(both.items[0].title).toBe('Crab');
    expect(both.items.map(sourceKey)).toEqual(['1211/17', '1211/17']);
  });
  it('survives the file, ids on one line', () => {
    const text = serializeSheet(both);
    expect(text).toMatch(/"ids": ?\["s3", ?"gone"\]/);
    expect(readSheet(text)).toEqual({ ok: true, sheet: both });
  });
  it('a known kind without what it needs is refused; an unknown kind is kept as it is', () => {
    const with_ = (source) => readSheet(JSON.stringify({ ...JSON.parse(serializeSheet(both)), items: [{ ...both.items[0], source }] }));
    expect(with_({ kind: 'sketch', book: '1', page: '2' }).ok).toBe(false);
    expect(with_({ kind: 'strokes', book: '1', page: '2', ids: [3] }).ok).toBe(false);
    const photo = { kind: 'photo', file: 'a.jpg', ids: { odd: true } };
    const res = with_(photo);
    expect(res.sheet.items[0].source).toEqual(photo);
    expect(readSheet(serializeSheet(res.sheet)).sheet.items[0].source).toEqual(photo);
  });
  it('freezes and draws from its own copy; a followed item comes back on Unfreeze, and through the file', () => {
    const f = freezeSheet(both, { '1211/17': { strokes, rotation: 0, paper: null } }, 'now');
    const own = prepareInk(f.frozen.pages['1211/17'].strokes);
    expect(inkOfSource(own, sketch).strokes).toHaveLength(2);
    const items = [{ ...both.items[0], title: 'Moved' }, both.items[1]];
    const g = { ...f, frozen: { ...f.frozen, items } };
    expect(readSheet(serializeSheet(g)).sheet).toEqual(g);
    expect(unfreezeSheet(g).items).toEqual(items);
    expect(unfreezeSheet(g).frozen).toBeNull();
  });
  it('dots added to the box of a sheet made before them move nothing', () => {
    const page = { kind: 'page', book: '1', page: '1' };
    const item = addItem(base, page, ink).sheet.items[0];
    const more = prepareInk([...strokes, { id: 'dot', points: [[2, 3, 9, 100]] }]);
    const [a, b] = [itemBox(item, inkGeo(ink, item)), itemBox(item, inkGeo(more, item))];
    const k = (b.w - a.w) / (10 - 2); // inches to an Ncode unit: the box grew from x = 10 to x = 2
    expect(b.x).toBeCloseTo(a.x - 8 * k, 9);
    expect(b.x + b.w).toBeCloseTo(a.x + a.w, 9);
  });
});

describe('pickedSources', () => {
  const c = (t, page, more) => ({ startTime: t, pageInfo: { book: '1211', page }, ...more });
  it('takes saved strokes only, one source per page', () => {
    const all = [c(1, 17), c(2, 17), c(3, 18), c(4, 17), c(5, 17, { movedFrom: {} }), c(6, 17, { retimedFrom: { id: 'x' } }), c(7, 17)];
    const disk = new Map([['B1211/P17', new Map([1, 2, 5, 6, 7].map((n) => [`s${n}`, {}]))], ['B1211/P18', new Map([['s3', {}]])]]);
    expect(pickedSources(all, [0, 1, 2, 3, 4, 5, 6, 99], disk, new Set([6]))).toEqual({
      sources: [{ kind: 'strokes', book: '1211', page: '17', ids: ['s1', 's2'] }, { kind: 'strokes', book: '1211', page: '18', ids: ['s3'] }], taken: 3, left: 4
    });
    expect(pickedSources(all, [3], disk, new Set())).toEqual({ sources: [], taken: 0, left: 1 });
  });
});
