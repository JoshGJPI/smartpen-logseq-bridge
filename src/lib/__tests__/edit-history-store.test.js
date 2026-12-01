import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get, writable } from 'svelte/store';

/**
 * The undo stack against the real strokes / deletion stores: every save-later
 * edit goes through recordEdit(), and undo / redo put markers back exactly.
 */
let strokes, deletedIndices, selectedIndices, hist, edits, toasts;

beforeEach(async () => {
  vi.resetModules();
  toasts = [];
  const storage = { markUnsavedChanges: vi.fn(), storageStatus: writable({ savedPages: new Set() }) };
  vi.doMock('../../stores/storage.js', () => storage);
  vi.doMock('../../stores/toast.js', () => ({ showToast: (t) => toasts.push(t) }));
  vi.doMock('../../stores/ui.js', () => ({ log: vi.fn() }));
  vi.doMock('../../stores/editor-actions.js', () => ({ requestSaveDialog: vi.fn() }));
  ({ strokes } = await import('../../stores/strokes.js'));
  ({ deletedIndices } = await import('../../stores/pending-changes.js'));
  ({ selectedIndices } = await import('../../stores/selection.js'));
  hist = await import('../../stores/edit-history.js');
  edits = await import('../../stores/editor-edits.js');
  strokes.set([
    { pageInfo: { book: '388', page: 1 }, startTime: 100, dotArray: [{ x: 1, y: 1 }, { x: 2, y: 2 }] },
    { pageInfo: { book: '388', page: 1 }, startTime: 200, dotArray: [{ x: 1, y: 1 }, { x: 2, y: 2 }], blockUuid: 'L1' }
  ]);
  deletedIndices.set(new Set());
  selectedIndices.set(new Set([1]));
});

describe('edit history store', () => {
  it('records Not text with a toast, undoes it to the exact stroke, and redoes it', () => {
    expect(edits.setSelectionNotText(true)).toBe(1);
    expect(get(strokes)[1]).toMatchObject({ textless: true, blockUuid: null, textlessFrom: 'L1' });
    expect(get(hist.undoEntry).label).toBe('Not text on 1 stroke');
    expect(toasts[0].undo).toBeTypeOf('function');
    expect(hist.undoEdit()).toBe(true);
    const s = get(strokes)[1];
    expect(s.blockUuid).toBe('L1');
    expect('textless' in s).toBe(false);
    expect('textlessFrom' in s).toBe(false);
    expect(hist.redoEdit()).toBe(true);
    expect(get(strokes)[1].textless).toBe(true);
  });

  it('undoes a delete mark and survives a page load re-sorting the array', () => {
    edits.deleteSelection();
    expect([...get(deletedIndices)]).toEqual([1]);
    // A load merges an earlier stroke in and re-sorts by time.
    strokes.update((all) => [{ pageInfo: { book: '388', page: 2 }, startTime: 50, dotArray: [] }, ...all]);
    expect([...get(deletedIndices)]).toEqual([2]);   // the mark followed its stroke
    expect(hist.undoEdit()).toBe(true);
    expect(get(deletedIndices).size).toBe(0);
  });

  it('records nothing when nothing changed, and clears', () => {
    selectedIndices.set(new Set([0]));
    edits.setSelectionPressure(false);
    expect(get(hist.undoEntry)).toBeNull();
    edits.setSelectionPressure(true);
    expect(get(hist.undoEntry)).not.toBeNull();
    hist.clearEditHistory();
    expect(get(hist.undoEntry)).toBeNull();
  });

  it('refuses an undo once the save spent the marker', () => {
    edits.moveSelectionToVolume(2);
    expect(get(strokes)[1].movedFrom).toEqual({ book: '388', page: 1 });
    strokes.update((all) => all.map((s, i) => (i === 1 ? (({ movedFrom, ...r }) => r)(s) : s)));
    expect(hist.undoEdit()).toBe(false);
    // Review fix: a refused entry stays on top (the next Ctrl Z refuses again, never the edit below);
    // the toast's "Skip it" drops it on purpose.
    const refused = get(hist.undoEntry);
    expect(refused).not.toBeNull();
    const t = toasts[toasts.length - 1];
    expect(t.kind).toBe('warning');
    expect(t.actions.map((a) => a.label)).toContain('Skip it');
    t.actions.find((a) => a.label === 'Skip it').run();
    expect(get(hist.undoEntry)).toBeNull();
  });

  it('a refused undo never falls through to the entry below (review fix)', () => {
    edits.setSelectionPressure(true);
    edits.moveSelectionToVolume(2);
    strokes.update((all) => all.map((s, i) => (i === 1 ? (({ movedFrom, ...r }) => r)(s) : s)));
    expect(hist.undoEdit()).toBe(false);
    expect(hist.undoEdit()).toBe(false);
    expect(get(strokes)[1].sketch).toBe(true);   // the Pressure ink edit below is untouched
  });
});
