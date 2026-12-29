/** Sheets following strokes that got other ids or another page (lib/sheets/follow.js). */
import { describe, it, expect } from 'vitest';
import { inkChanges, followInk } from '../sheets/follow.js';

const item = (source, more = {}) => ({ id: 'i1', source: { book: '388', page: '4', ...source }, x: 1, y: 2, ...more });
const sheet = (...items) => ({ items: items.map((i, n) => ({ ...i, id: `i${n + 1}` })), frozen: null });
const m = (o) => new Map(Object.entries(o));
const retime = { from: '388/4', to: '388/4', ids: m({ s1: 's101', s2: 's102' }) };
const move = (ids, left = [], more = {}) => ({ from: '388/4', to: '388v2/4', ids: m(ids), left: new Set(left), had: [], lines: {}, ...more });
const only = (s) => { expect(s.items).toHaveLength(1); return s.items[0]; };

describe('inkChanges', () => {
  const s = (startTime, book, more) => ({ startTime, pageInfo: { book, page: 4 }, ...more });
  it('reads retimes and moves off the canvas, by the page they were on', () => {
    const all = [s(101, '388', { retimedFrom: { id: 's1' } }), s(2, '388v2', { movedFrom: { book: '388', page: 4 } }),
      s(103, '388v2', { movedFrom: { book: '388', page: 4 }, retimedFrom: { id: 's3' } }), s(9, '388'), s(110, '388', { retimedFrom: { id: 's10' } })];
    const got = inkChanges(all, new Set([4]), '388', 4);
    expect(got).toEqual([{ from: '388/4', to: '388/4', ids: m({ s1: 's101' }) }, { from: '388/4', to: '388v2/4', ids: m({ s2: 's2', s3: 's103' }) }]);
    expect(inkChanges(all, new Set(), '388v2', '4')).toEqual([]);
  });
});

describe('followInk: Set time', () => {
  it('changes ids in hidden, only and picked strokes, and nothing else', () => {
    const s = sheet(item({ kind: 'page' }, { hidden: ['s1', 's9'] }), item({ kind: 'page' }, { only: ['s2'] }), item({ kind: 'strokes', ids: ['s1', 's3'] }), item({ kind: 'sketch', line: 'L' }));
    const f = followInk(s, [retime]);
    expect(f.items[0].hidden).toEqual(['s101', 's9']);
    expect(f.items[1].only).toEqual(['s102']);
    expect(f.items[2].source.ids).toEqual(['s101', 's3']);
    expect(f.items[3]).toBe(s.items[3]);
    expect(s.items[0].hidden).toEqual(['s1', 's9']);
  });
  it('hands back the same sheet when it shows none of it', () => {
    const s = sheet(item({ kind: 'page', page: '5' }, { hidden: ['s1'] }), item({ kind: 'photo' }), item({ kind: 'page' }));
    expect(followInk(s, [retime])).toBe(s);
  });
  it('ids that trade places are not followed twice', () => {
    const s = sheet(item({ kind: 'page' }, { hidden: ['s1', 's2'] }));
    expect(only(followInk(s, [{ ...retime, ids: m({ s1: 's2', s2: 's3' }) }])).hidden).toEqual(['s2', 's3']);
  });
});

describe('followInk: Move to volume', () => {
  const all = { s1: 's1', s2: 's2' };
  it('a whole page goes along, hiding what the other page held already', () => {
    const f = only(followInk(sheet(item({ kind: 'page' }, { hidden: ['s2'] })), [move(all, [], { had: ['s7'] })]));
    expect(f.source).toEqual({ kind: 'page', book: '388v2', page: '4' });
    expect(f.hidden).toEqual(['s2', 's7']);
    expect(only(followInk(sheet(item({ kind: 'page' })), [move(all)]))).not.toHaveProperty('hidden');
  });
  it('a page some strokes left stays', () => {
    const s = sheet(item({ kind: 'page' }));
    expect(followInk(s, [move(all, ['s3'])])).toBe(s);
  });
  it('picked strokes go with it, or split so the sheet looks the same', () => {
    expect(only(followInk(sheet(item({ kind: 'strokes', ids: ['s1', 's2'] })), [move(all, ['s3'])])).source).toEqual({ kind: 'strokes', book: '388v2', page: '4', ids: ['s1', 's2'] });
    const f = followInk(sheet(item({ kind: 'strokes', ids: ['s1', 's3'] }), item({ kind: 'page', page: '9' })), [move(all, ['s3'])]);
    expect(f.items.map((i) => [i.id, i.source.book, i.source.ids])).toEqual([['i1', '388', ['s3']], ['i3', '388v2', ['s1']], ['i2', '388', undefined]]);
    expect([f.items[1].x, f.items[1].y]).toEqual([1, 2]);
  });
  it('Keep only does the same on a page', () => {
    const f = followInk(sheet(item({ kind: 'page' }, { only: ['s1', 's3'] })), [move(all, ['s3'])]);
    expect(f.items.map((i) => [i.source.book, i.only])).toEqual([['388', ['s3']], ['388v2', ['s1']]]);
  });
  it('a sketch becomes its strokes, as the move takes them out of their line', () => {
    const f = only(followInk(sheet(item({ kind: 'sketch', line: 'L' }, { title: 'Crab' })), [move(all, [], { lines: { L: ['s1', 's2'] } })]));
    expect(f).toMatchObject({ title: 'Crab', source: { kind: 'strokes', book: '388v2', page: '4', ids: ['s1', 's2'] } });
  });
  it('two volumes at once, one also retimed', () => {
    const f = followInk(sheet(item({ kind: 'strokes', ids: ['s1', 's2'] })), [move({ s1: 's101' }, ['s2']), { ...move({ s2: 's2' }, ['s1']), to: '388v3/4' }]);
    expect(f.items.map((i) => [i.source.book, i.source.ids])).toEqual([['388v2', ['s101']], ['388v3', ['s2']]]);
  });
  it('a frozen sheet keeps its items; what they become waits beside them', () => {
    const s = { ...sheet(item({ kind: 'page' }, { hidden: ['s1'] })), frozen: { at: 'x', pages: {} } };
    const f = followInk(s, [move(all)]);
    expect(f.items).toBe(s.items);
    expect(f.frozen.items[0].source.book).toBe('388v2');
    const g = followInk(f, [{ from: '388v2/4', to: '388v2/4', ids: m({ s1: 's5' }) }]);
    expect(g.frozen.items[0].hidden).toEqual(['s5']);
  });
});
