/**
 * The pen dialogs (v3.31.0, V4-07): lib/pen-memory.js.
 */
import { describe, it, expect } from 'vitest';
import {
  penBookStatus, penBookName, penBookStatusText, canDeleteFromPen, deleteNotebooksLabel, penImportSummary,
  comparePenPages, missingPagesText, importNotebooksLabel, penImportActions, readPenPageList, PEN_PAGE_LIST_MAX
} from '$lib/pen-memory.js';

const saved = [
  { book: '388', pageId: '1' }, { book: '388', pageId: '2' }, { book: '388v2', pageId: '1' },
  { book: '3017', pageId: '42' }
];

describe('penBookStatus', () => {
  it('counts the data folder pages of every volume of the NCode book', () => {
    const st = penBookStatus({ Note: 388 }, saved, []);
    expect(st).toMatchObject({ ncode: '388', keys: ['388', '388v2'], pages: 3, unsaved: 0, kind: 'saved', risky: false });
  });

  it('is risky with nothing in the data folder', () => {
    expect(penBookStatus({ Note: 999 }, saved, [])).toMatchObject({ pages: 0, kind: 'none', risky: true });
  });

  it('is risky with new strokes from it unsaved on the canvas (any volume)', () => {
    const pending = [{ book: '388v2', additions: [1, 2] }, { book: '3017', additions: [] }, { book: '388', additions: [3] }];
    expect(penBookStatus({ Note: 388 }, saved, pending)).toMatchObject({ unsaved: 3, kind: 'unsaved', risky: true });
    expect(penBookStatus({ Note: 3017 }, saved, pending)).toMatchObject({ unsaved: 0, kind: 'saved' });
  });

  it('copes with missing inputs', () => {
    expect(penBookStatus(null, null, null)).toMatchObject({ ncode: '', pages: 0, kind: 'none' });
  });
});

describe('penBookName', () => {
  const aliases = { 388: 'Field notes', '3017': 'JPI Dotted' };
  const nameOf = (k) => aliases[k] || null;
  it('names by notebook, listing volumes when there are several', () => {
    expect(penBookName('388', ['388', '388v2'], nameOf)).toBe('Field notes (Vol 1, Vol 2)');
    expect(penBookName('3017', ['3017'], nameOf)).toBe('JPI Dotted');
  });
  it('falls back to a volume name, then to the id', () => {
    expect(penBookName('55', ['55v2'], (k) => (k === '55v2' ? 'Site book' : null))).toBe('Site book');
    expect(penBookName('77', [], nameOf)).toBe('Notebook 77');
  });
});

describe('Manage pen memory', () => {
  it('says what is saved', () => {
    expect(penBookStatusText({ kind: 'saved', pages: 96 })).toBe('✓ 96 pages in the data folder');
    expect(penBookStatusText({ kind: 'none', pages: 0 })).toMatch(/No pages of it in the data folder/);
    expect(penBookStatusText({ kind: 'unsaved', unsaved: 1 })).toMatch(/1 new stroke from it on the canvas/);
    expect(penBookStatusText(null)).toBe('');
  });

  it('needs Delete anyway for every risky notebook ticked', () => {
    const statuses = [{ risky: false }, { risky: true }];
    expect(canDeleteFromPen(new Set(), statuses, new Set())).toBe(false);
    expect(canDeleteFromPen(new Set([0]), statuses, new Set())).toBe(true);
    expect(canDeleteFromPen(new Set([0, 1]), statuses, new Set())).toBe(false);
    expect(canDeleteFromPen(new Set([0, 1]), statuses, new Set([1]))).toBe(true);
  });

  it('labels the button', () => {
    expect(deleteNotebooksLabel(1)).toBe('Delete 1 notebook');
    expect(deleteNotebooksLabel(3)).toBe('Delete 3 notebooks');
  });
});

describe('penImportSummary', () => {
  it('reports what came in', () => {
    expect(penImportSummary({ received: 1204, pages: 6 })).toMatch(/^Imported from pen: 1,204 strokes on 6 pages, on the canvas and not saved yet/);
    expect(penImportSummary({ received: 0 })).toBe('Imported from pen: no strokes received.');
    expect(penImportSummary({ received: 5, pages: 1, cancelled: true, failed: 1 }))
      .toMatch(/^Import from pen stopped: 5 strokes on 1 page.*1 notebook failed/);
  });
});

describe('comparePenPages (v4.0.0: the pen page list)', () => {
  const folder = [{ pageId: '1' }, { pageId: '2' }, { pageId: '151b' }, { page: 7 }];
  it('is saved when every pen page has a page file (suffixed ids count by their number)', () => {
    expect(comparePenPages([1, 2, 151, 7], folder)).toMatchObject({ onPen: 4, inFolder: 4, missing: [], kind: 'saved', truncated: false, empty: false });
  });
  it('is partly saved with the missing pages listed in order', () => {
    expect(comparePenPages([9, 1, 3], folder)).toMatchObject({ onPen: 3, inFolder: 1, missing: [3, 9], kind: 'partly' });
  });
  it('is not saved when none are there', () => {
    expect(comparePenPages([4, 5], folder)).toMatchObject({ inFolder: 0, kind: 'none' });
    expect(comparePenPages([4], [])).toMatchObject({ kind: 'none' });
  });
  it('an empty list is nothing to lose; duplicates and junk are ignored', () => {
    expect(comparePenPages([], folder)).toMatchObject({ onPen: 0, empty: true, kind: 'saved' });
    expect(comparePenPages(null, folder)).toMatchObject({ onPen: 0, empty: true });
    expect(comparePenPages([1, '1', 'x'], folder)).toMatchObject({ onPen: 1, kind: 'saved' });
  });
  it('flags a list that hit the pen cap', () => {
    const many = Array.from({ length: PEN_PAGE_LIST_MAX }, (_, i) => i + 1);
    expect(comparePenPages(many, []).truncated).toBe(true);
  });
});

describe('penBookStatus with a pen page list', () => {
  const saved = [{ book: '388', pageId: '1' }, { book: '388v2', pageId: '2' }, { book: '3017', pageId: '5' }];
  it('compares against every volume of the NCode book only', () => {
    expect(penBookStatus({ Note: 388 }, saved, [], [1, 2])).toMatchObject({ source: 'pen', kind: 'saved', risky: false });
    expect(penBookStatus({ Note: 388 }, saved, [], [1, 5])).toMatchObject({ kind: 'partly', missing: [5], risky: true });
  });
  it('unsaved canvas strokes still win', () => {
    expect(penBookStatus({ Note: 388 }, saved, [{ book: '388', additions: [1] }], [1, 2])).toMatchObject({ kind: 'unsaved', risky: true });
  });
  it('without a list it keeps the folder rule', () => {
    expect(penBookStatus({ Note: 388 }, saved, [], null)).toMatchObject({ source: 'folder', kind: 'saved' });
  });
  it('says so', () => {
    expect(penBookStatusText(penBookStatus({ Note: 388 }, saved, [], [1, 2]))).toBe('✓ All 2 pages on the pen are in the data folder');
    expect(penBookStatusText(penBookStatus({ Note: 388 }, saved, [], [1]))).toBe('✓ Its page on the pen is in the data folder');
    expect(penBookStatusText(penBookStatus({ Note: 388 }, saved, [], [1, 5, 6]))).toBe('⚠ 2 of 3 pages on the pen aren’t in the data folder (P5, P6). Import from pen first.');
    expect(penBookStatusText(penBookStatus({ Note: 999 }, saved, [], [1]))).toMatch(/^⚠ None of its 1 page on the pen is/);
    expect(penBookStatusText(penBookStatus({ Note: 999 }, saved, [], []))).toBe('✓ The pen holds no pages of it');
  });
  it('shortens long missing lists', () => {
    expect(missingPagesText([1, 2, 3, 4, 5, 6])).toBe('P1, P2, P3, P4 and 2 more');
    expect(missingPagesText([])).toBe('');
  });
});

describe('import from pen', () => {
  it('labels the button', () => {
    expect(importNotebooksLabel(1)).toBe('Import 1 notebook');
    expect(importNotebooksLabel(2)).toBe('Import 2 notebooks');
  });
  it('offers Save… and Show in Editor only when they do something', () => {
    expect(penImportActions({ received: 0, unsaved: true, inEditor: false })).toEqual([]);
    expect(penImportActions({ received: 5, unsaved: true, inEditor: true })).toEqual(['save']);
    expect(penImportActions({ received: 5, unsaved: false, inEditor: false })).toEqual(['editor']);
    expect(penImportActions({ received: 5, unsaved: true, inEditor: false })).toEqual(['save', 'editor']);
  });
  it('reads a page list and nothing else', () => {
    expect(readPenPageList({ Section: 3, Owner: 1012, Note: 388, Pages: [1, '2', 'x'] })).toEqual({ note: '388', pages: [1, 2] });
    expect(readPenPageList({ stroke: 12, bytes: 400 })).toBeNull();
    expect(readPenPageList(null)).toBeNull();
  });
});
