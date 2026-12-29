import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get, writable } from 'svelte/store';

/**
 * The undo stack against the real strokes / deletion stores: every save-later
 * edit goes through recordEdit(), and undo / redo put markers back exactly.
 */
let strokes, deletedIndices, selectedIndices, hist, edits, toasts, dismissed, storage, pasted;

beforeEach(async () => {
  vi.resetModules();
  toasts = [];
  dismissed = [];
  let marks = 0;
  const unsavedChanges = writable(false);
  storage = {
    unsavedChanges,
    markUnsavedChanges: vi.fn(() => { marks++; unsavedChanges.set(true); }),
    clearUnsavedChanges: vi.fn(() => unsavedChanges.set(false)),
    unsavedMarkCount: () => marks,
    storageStatus: writable({ savedPages: new Set() })
  };
  vi.doMock('../../stores/storage.js', () => storage);
  vi.doMock('../../stores/toast.js', () => ({ showToast: (t) => toasts.push(t), dismissToast: (id) => dismissed.push(id) }));
  vi.doMock('../../stores/ui.js', () => ({ log: vi.fn() }));
  vi.doMock('../../stores/editor-actions.js', () => ({ requestSaveDialog: vi.fn() }));
  ({ strokes } = await import('../../stores/strokes.js'));
  ({ deletedIndices } = await import('../../stores/pending-changes.js'));
  ({ selectedIndices } = await import('../../stores/selection.js'));
  hist = await import('../../stores/edit-history.js');
  edits = await import('../../stores/editor-edits.js');
  pasted = await import('../../stores/pasted-strokes.js');
  pasted.pastedStrokes.set([]);
  pasted.pastedSelection.set(new Set());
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

  it('Duplicate goes on the stack: undo takes the copies away and reselects the originals; redo brings them back', () => {
    expect(edits.duplicateSelection({ x: 5, y: 5 })).toBe(1);
    expect(get(pasted.pastedStrokes)).toHaveLength(1);
    expect(get(selectedIndices).size).toBe(0);
    expect(toasts.at(-1).text).toContain('Made 1 copy');
    expect(toasts.at(-1).actions).toEqual([]); // nothing a canvas save writes
    expect(storage.markUnsavedChanges).not.toHaveBeenCalled();
    // Moving a copy replaces its object; undo still finds it by key.
    pasted.pastedSelection.set(new Set([0]));
    pasted.movePastedStrokes(3, 3);
    expect(hist.undoEdit()).toBe(true);
    expect(get(pasted.pastedStrokes)).toHaveLength(0);
    expect([...get(selectedIndices)]).toEqual([1]);
    expect(hist.redoEdit()).toBe(true);
    expect(get(pasted.pastedStrokes)).toHaveLength(1);
    expect([...get(pasted.pastedSelection)]).toEqual([0]);
    expect(storage.markUnsavedChanges).not.toHaveBeenCalled();
  });

  it('deleting copies is undoable, and a copy that is gone refuses the undo of Duplicate', () => {
    edits.duplicateSelection({ x: 5, y: 5 });
    pasted.pastedSelection.set(new Set([0]));
    expect(edits.deleteSelectedCopies()).toBe(1);
    expect(get(pasted.pastedStrokes)).toHaveLength(0);
    expect(hist.undoEdit()).toBe(true);
    expect(get(pasted.pastedStrokes)).toHaveLength(1);
    pasted.clearPastedStrokes(); // as Save copies as page does
    expect(hist.undoEdit()).toBe(false);
  });

  it('Decorative is a selection-only entry: its toast offers Undo, which reselects', () => {
    const box = { pageInfo: { book: '388', page: 1 }, startTime: 300, dotArray: [] };
    strokes.update((a) => [...a, box]);
    selectedIndices.set(new Set([0, 1, 2]));
    hist.recordEdit({
      kind: 'decorative', recordSelection: true,
      run: () => { selectedIndices.set(new Set([0, 1])); return 1; },
      describe: () => ({ label: 'deselect 1 decorative stroke (1 box)', done: 'Deselected 1 decorative stroke (1 box)' })
    });
    expect(toasts.at(-1).text).toBe('Deselected 1 decorative stroke (1 box)');
    expect(toasts.at(-1).undo).toBeTypeOf('function');
    expect(hist.undoEdit()).toBe(true);
    expect([...get(selectedIndices)].sort()).toEqual([0, 1, 2]);
    expect(storage.markUnsavedChanges).not.toHaveBeenCalled();
  });

  it('describes a Decorative result naming only the kinds found', () => {
    expect(edits.describeDecorative({ indices: [1, 2, 3], stats: { boxes: 2, underlines: 1, circles: 0 } }))
      .toBe('3 decorative strokes (2 boxes, 1 underline)');
    expect(edits.describeDecorative({ indices: [1], stats: {} })).toBe('1 decorative stroke');
  });

  it('undo back to the saved state clears the amber dot', () => {
    edits.setSelectionPressure(true);
    expect(get(storage.unsavedChanges)).toBe(true);
    expect(hist.undoEdit()).toBe(true);
    expect(get(storage.unsavedChanges)).toBe(false);
    expect(toasts.at(-1).text).toContain('nothing left unsaved');
    expect(hist.redoEdit()).toBe(true);
    expect(get(storage.unsavedChanges)).toBe(true);
  });

  it('keeps the dot when anything else marked the canvas unsaved in between', () => {
    edits.setSelectionPressure(true);
    storage.markUnsavedChanges(); // pen ink, a load, Transcribe ...
    expect(hist.undoEdit()).toBe(true);
    expect(get(storage.unsavedChanges)).toBe(true);
  });

  it('keeps the dot when the foreign change came before the first edit', () => {
    storage.markUnsavedChanges();
    edits.setSelectionPressure(true);
    expect(hist.undoEdit()).toBe(true);
    expect(get(storage.unsavedChanges)).toBe(true);
  });

  it('a save drops only the entries of the pages it wrote', () => {
    strokes.update((a) => [...a, { pageInfo: { book: '388', page: 2 }, startTime: 900, dotArray: [] }]);
    selectedIndices.set(new Set([1]));
    edits.setSelectionPressure(true);
    selectedIndices.set(new Set([2]));
    edits.setSelectionPressure(true);
    hist.afterCanvasSave(new Set(['388-2']));
    const h = get(hist.editHistory);
    expect(h.undo).toHaveLength(1);
    expect(h.undo[0].strokes[0].keyAfter).toBe('388/1/200');
    expect(hist._cleanPoint()).toBe(null);
    expect(hist.undoEdit()).toBe(true);
    // The save left page 1 unsaved, so the dot stays.
    expect(get(storage.unsavedChanges)).toBe(true);
  });

  it('a save takes the “not saved” toast of what it wrote, and only that', () => {
    edits.setSelectionPressure(true); // on page 1; its toast is number 1
    hist.afterCanvasSave(new Set(['388-2']));
    expect(dismissed).toEqual([]);
    hist.undoEdit();
    hist.redoEdit(); // number 3
    hist.afterCanvasSave(new Set(['388-1']));
    expect(dismissed).toEqual([3]);
    hist.afterCanvasSave(new Set(['388-1']));
    expect(dismissed).toEqual([3]);
  });

  it('review fix: delete mark, Transcribe, Ctrl Z keeps the dot (a pending run is unsaved work)', async () => {
    const tr = await import('../../stores/transcription.js');
    tr.clearTranscription();
    edits.deleteSelection();
    tr.setPageTranscription('S0/O0/B388/P1', { text: 'x', lines: [] }, { book: '388', page: 1 }, 2);
    expect(hist.undoEdit()).toBe(true);
    expect(get(storage.unsavedChanges)).toBe(true);
    expect(toasts.at(-1).text).toContain('· not saved');
    tr.clearTranscription();
  });

  it('review fix: never clears the dot while a re-transcribe reset is pending, even at the clean point', async () => {
    const reset = await import('../../stores/transcript-reset.js');
    edits.setSelectionPressure(true);
    reset.resetPages.set(new Map([[reset.resetKey('388', 1), { links: new Map(), strokes: 1, at: 0 }]]));
    expect(hist.undoEdit()).toBe(true);
    expect(get(storage.unsavedChanges)).toBe(true);
    reset.resetPages.set(new Map());
  });

  it('review fix: a change that could not be recorded forgets the clean point', () => {
    hist.recordEdit({
      kind: 'odd',
      run: () => { strokes.update((a) => [...a, { pageInfo: { book: '388', page: 9 }, startTime: 5 }]); storage.markUnsavedChanges(); return 1; },
      describe: () => ({ label: 'x', done: 'X' })
    });
    expect(get(hist.editHistory).undo).toHaveLength(0);
    expect(hist._cleanPoint()).toBe(null);
  });
});

