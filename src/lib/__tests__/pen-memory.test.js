/**
 * The pen dialogs (v3.31.0, V4-07): lib/pen-memory.js.
 */
import { describe, it, expect } from 'vitest';
import {
  penBookStatus, penBookName, penBookStatusText, canDeleteFromPen, deleteNotebooksLabel, penImportSummary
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
