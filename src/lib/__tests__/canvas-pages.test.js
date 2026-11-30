import { describe, it, expect } from 'vitest';
import { nextShownPages, canvasPageRows, strokeRows, strokeTime, lineIndex, parseCanvasKey } from '../canvas-pages.js';

const st = (book, page, t, extra = {}) => ({ pageInfo: { section: 3, owner: 1012, book, page }, startTime: t, dotArray: [{}, {}], ...extra });

describe('nextShownPages', () => {
  it('shows every page on the first load', () => {
    expect([...nextShownPages(new Set(), [], ['a', 'b'])]).toEqual(['a', 'b']);
  });
  it('shows new pages and keeps hidden ones hidden', () => {
    expect([...nextShownPages(new Set(['a']), ['a', 'b'], ['a', 'b', 'c'])]).toEqual(['a', 'c']);
  });
  it('drops pages that left', () => {
    expect([...nextShownPages(new Set(['a', 'b']), ['a', 'b'], ['b'])]).toEqual(['b']);
  });
});

describe('canvasPageRows', () => {
  it('groups by page, sorts by book key then page, and counts unsaved work', () => {
    const strokes = [st('388v2', 3, 1), st('388', 12, 2), st('388', 12, 3), st('3880', 1, 4)];
    const changes = new Map([['B388/P12', { additions: [1], deletions: [2], edits: [], modifications: [], retimes: [], moves: [] }]]);
    const rows = canvasPageRows(strokes, { changes, shown: new Set(['S3/O1012/B388/P12']), tags: { '388/12': ['x', 'y'] } });
    expect(rows.map((r) => r.pageId)).toEqual(['388/12', '388v2/3', '3880/1']);
    expect(rows[0]).toMatchObject({ count: 2, added: 1, deleted: 1, other: 0, unsaved: true, shown: true, tagCount: 2 });
    expect(rows[1]).toMatchObject({ unsaved: false, shown: false, tagCount: 0 });
  });
  it('is empty for no strokes', () => {
    expect(canvasPageRows([], {})).toEqual([]);
  });
});

describe('strokeRows', () => {
  it('lists time, points and flags', () => {
    const t = new Date(2026, 10, 30, 9, 14, 2).getTime();
    const strokes = [st('388', 12, t + 5000, { sketch: true }), st('388', 12, t, { textless: true, blockUuid: 'L1' })];
    const rows = strokeRows(strokes, [0, 1], {
      change: { additions: [0] }, deleted: new Set(), selected: new Set([1]),
      lines: lineIndex([{ id: 'L0', text: 'a' }, { id: 'L1', text: 'Footing F3' }])
    });
    expect(rows[0]).toMatchObject({ index: 1, time: '09:14:02', points: 2, selected: true, flags: ['Not text', 'line 2 "Footing F3"'] });
    expect(rows[1].flags).toEqual(['Pressure ink', 'unsaved']);
  });
  it('says marked for deletion over unsaved', () => {
    expect(strokeRows([st('1', 1, 1)], [0], { deleted: new Set([0]), change: { additions: [0] } })[0].flags).toEqual(['marked for deletion']);
  });
});

describe('helpers', () => {
  it('formats times and parses keys', () => {
    expect(strokeTime(0)).toBe('');
    expect(parseCanvasKey('S3/O1012/B388v2/P12')).toEqual({ book: '388v2', page: 12 });
    expect(parseCanvasKey('nope')).toBeNull();
  });
});
