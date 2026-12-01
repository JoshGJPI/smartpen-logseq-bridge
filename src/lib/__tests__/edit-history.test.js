import { describe, it, expect } from 'vitest';
import {
  ABSENT, changedKeys, diffStrokes, makeEntry, applyEntry, entryApplies, pushEntry,
  emptyHistory, undoButtonLabel, strokeKey, MAX_HISTORY,
  savesNothing, entryPages, dropEntriesForPages, applyPasted, selectionFromKeys, cleanPointOf, atCleanPoint
} from '../edit-history.js';

const s = (t, extra = {}) => ({ pageInfo: { book: '388', page: 12 }, startTime: t, dotArray: [{ x: 1, y: 1 }, { x: 2, y: 2 }], ...extra });

describe('changedKeys / diffStrokes', () => {
  it('records only differing keys, presence included, never render caches', () => {
    const a = s(1, { _sw: 1 });
    const b = { ...a, sketch: true, _sw: 2 };
    expect(changedKeys(a, b)).toEqual(['sketch']);
    const d = diffStrokes([a], [b]);
    expect(d).toHaveLength(1);
    expect(d[0].before.sketch).toBe(ABSENT);
    expect(d[0].after.sketch).toBe(true);
  });

  it('is null when the array length changed', () => {
    expect(diffStrokes([s(1)], [s(1), s(2)])).toBeNull();
  });

  it('skips untouched objects', () => {
    const a = s(1);
    expect(diffStrokes([a], [a])).toEqual([]);
  });
});

describe('makeEntry', () => {
  it('is null when nothing changed', () => {
    const arr = [s(1)];
    expect(makeEntry({ label: 'x', strokesBefore: arr, strokesAfter: arr, marksBefore: new Set(), marksAfter: new Set() })).toBeNull();
  });
});

describe('undo / redo of a flag', () => {
  it('restores absent keys and markers exactly, then redoes', () => {
    const before = [s(1), s(2)];
    const after = [before[0], { ...before[1], textless: true, blockUuid: null, textlessFrom: 'L1' }];
    const entry = makeEntry({ label: 'Not text on 1 stroke', strokesBefore: before, strokesAfter: after });
    const undone = applyEntry(entry, after, new Set(), 'undo');
    expect('textless' in undone.strokes[1]).toBe(false);
    expect('textlessFrom' in undone.strokes[1]).toBe(false);
    expect('blockUuid' in undone.strokes[1]).toBe(false);
    expect(undone.strokes[0]).toBe(after[0]);
    const redone = applyEntry(entry, undone.strokes, undone.marks, 'redo');
    expect(redone.strokes[1].textless).toBe(true);
    expect(redone.strokes[1].textlessFrom).toBe('L1');
  });

  it('refuses when a recorded key changed since (e.g. a save cleared a marker)', () => {
    const before = [s(1)];
    const after = [{ ...before[0], startTime: 1001, retimedFrom: { id: 's1' } }];
    const entry = makeEntry({ label: 'set time', strokesBefore: before, strokesAfter: after });
    const saved = [{ ...after[0] }];
    delete saved[0].retimedFrom;
    expect(entryApplies(entry, saved, 'undo')).toBe(false);
    expect(applyEntry(entry, saved, new Set(), 'undo')).toBeNull();
  });

  it('finds a retimed stroke by its new key after the array was re-sorted', () => {
    const before = [s(5), s(10)];
    const after = [{ ...before[0], startTime: 20, retimedFrom: { id: 's5' } }, before[1]];
    const entry = makeEntry({ label: 'set time', strokesBefore: before, strokesAfter: after });
    const resorted = [after[1], s(15), after[0]];
    const r = applyEntry(entry, resorted, new Set(), 'undo');
    expect(r.strokes[2].startTime).toBe(5);
    expect('retimedFrom' in r.strokes[2]).toBe(false);
    expect(r.strokes[1]).toBe(resorted[1]);
  });

  it('restores a volume move (pageInfo, movedFrom, blockUuid)', () => {
    const before = [s(1, { blockUuid: 'L2' })];
    const pi = { book: '388v2', page: 12, volume: 2 };
    const after = [{ ...before[0], pageInfo: pi, blockUuid: null, movedFrom: { book: '388', page: 12 } }];
    const entry = makeEntry({ label: 'move', strokesBefore: before, strokesAfter: after });
    expect(entry.strokes[0].keyAfter).toBe(strokeKey(after[0]));
    const r = applyEntry(entry, after, new Set(), 'undo');
    expect(r.strokes[0].pageInfo).toBe(before[0].pageInfo);
    expect(r.strokes[0].blockUuid).toBe('L2');
    expect('movedFrom' in r.strokes[0]).toBe(false);
  });

  it('restores point data and pointsEdited, dropping render caches', () => {
    const before = [s(1)];
    const after = [{ ...before[0], dotArray: [{ x: 1, y: 1 }], pointsEdited: true }];
    const entry = makeEntry({ label: 'delete 1 point', strokesBefore: before, strokesAfter: after });
    const cached = [{ ...after[0], _sw: { key: 'k' }, _nb: {} }];
    const r = applyEntry(entry, cached, new Set(), 'undo');
    expect(r.strokes[0].dotArray).toBe(before[0].dotArray);
    expect('pointsEdited' in r.strokes[0]).toBe(false);
    expect('_sw' in r.strokes[0]).toBe(false);
    expect('_nb' in r.strokes[0]).toBe(false);
  });
});

describe('deletion marks', () => {
  it('undoes and redoes the marks an operation added, by stroke, after a re-sort', () => {
    const arr = [s(1), s(2), s(3)];
    const entry = makeEntry({ label: 'delete 2 strokes', strokesBefore: arr, strokesAfter: arr, marksBefore: new Set([0]), marksAfter: new Set([0, 1, 2]) });
    expect(entry.marks.added).toHaveLength(2);
    const resorted = [s(0), ...arr];      // a page load put an earlier stroke first
    const marksNow = new Set([1, 2, 3]);
    const undone = applyEntry(entry, resorted, marksNow, 'undo');
    expect([...undone.marks]).toEqual([1]);
    const redone = applyEntry(entry, undone.strokes, undone.marks, 'redo');
    expect([...redone.marks].sort()).toEqual([1, 2, 3]);
  });

  it('refuses an undo of a mark that is no longer on that stroke (review fix)', () => {
    const arr = [s(1), s(2)];
    const entry = makeEntry({ label: 'delete', strokesBefore: arr, strokesAfter: arr, marksBefore: new Set(), marksAfter: new Set([1]) });
    expect(applyEntry(entry, arr, new Set(), 'undo')).toBeNull();          // the mark is gone already
    expect(applyEntry(entry, arr, new Set([1]), 'undo').marks.size).toBe(0);
  });

  it('with two copies sharing a key, undo takes the mark off the marked one (review fix)', () => {
    const one = s(1);
    const twin = s(1);
    const arr = [one, twin];
    const entry = makeEntry({ label: 'delete', strokesBefore: arr, strokesAfter: arr, marksBefore: new Set(), marksAfter: new Set([1]) });
    const undone = applyEntry(entry, arr, new Set([1]), 'undo');
    expect(undone.marks.size).toBe(0);
  });

  it('refuses when a marked stroke left the canvas', () => {
    const arr = [s(1), s(2)];
    const entry = makeEntry({ label: 'delete', strokesBefore: arr, strokesAfter: arr, marksBefore: new Set(), marksAfter: new Set([1]) });
    expect(applyEntry(entry, [arr[0]], new Set(), 'undo')).toBeNull();
  });
});

describe('stack', () => {
  it('push clears redo and caps the length', () => {
    let h = { undo: [], redo: [{ label: 'r' }] };
    h = pushEntry(h, { label: 'a' });
    expect(h.redo).toEqual([]);
    for (let i = 0; i < MAX_HISTORY + 5; i++) h = pushEntry(h, { label: String(i) });
    expect(h.undo).toHaveLength(MAX_HISTORY);
    expect(pushEntry(emptyHistory(), null)).toEqual(emptyHistory());
  });

  it('labels the button with the entry', () => {
    expect(undoButtonLabel({ label: 'set time for 40 strokes' })).toBe('Undo set time for 40 strokes');
    expect(undoButtonLabel(null, 'Redo')).toBe('Redo');
  });
});

describe('copies, selection and saves (deferred items)', () => {
  const st = (book, page, t, extra = {}) => ({ pageInfo: { book, page }, startTime: t, ...extra });

  it('records copies and the selection, and such an entry saves nothing', () => {
    const a = st('388', 1, 1);
    const copy = st('388', 1, 5000);
    const e = makeEntry({
      label: 'make 1 copy', strokesBefore: [a], strokesAfter: [a],
      pastedBefore: [], pastedAfter: [copy],
      selectionBefore: new Set([0]), selectionAfter: new Set()
    });
    expect(e.pasted.added).toEqual([copy]);
    expect(e.selection).toEqual({ before: ['388/1/1'], after: [] });
    expect(savesNothing(e)).toBe(true);
    const undone = applyEntry(e, [a], new Set(), 'undo', [{ ...copy, _offset: { x: 1, y: 1 } }]);
    expect(undone.pasted).toEqual([]);
    expect([...undone.selection]).toEqual([0]);
    const redone = applyEntry(e, [a], new Set(), 'redo', []);
    expect(redone.pasted).toEqual([copy]);
    expect(redone.pastedBack).toEqual([0]);
  });

  it('refuses a copies entry whose copy is gone, or already back', () => {
    const e = { strokes: [], marks: { added: [], removed: [] }, pasted: { added: [st('1', 1, 9)], removed: [] } };
    expect(applyPasted(e, [], 'undo')).toBe(null);
    expect(applyPasted(e, [st('1', 1, 9)], 'redo')).toBe(null);
  });

  it('a selection with no recorded sets is not part of the entry; missing strokes are skipped on restore', () => {
    const a = st('1', 1, 1);
    expect(makeEntry({ label: 'x', strokesBefore: [a], strokesAfter: [a] })).toBe(null);
    expect([...selectionFromKeys(['1/1/1', '9/9/9'], [a])]).toEqual([0]);
  });

  it('names the pages an entry touches, both ends of a volume move', () => {
    const e = { strokes: [{ keyBefore: '388/4/1', keyAfter: '388v2/4/1' }], marks: { added: ['388/5/2'], removed: [] } };
    expect([...entryPages(e)].sort()).toEqual(['388-4', '388-5', '388v2-4']);
  });

  it('drops only the entries on saved pages, from undo and redo', () => {
    const p1 = { strokes: [{ keyBefore: '1/1/1', keyAfter: '1/1/1' }], marks: { added: [], removed: [] } };
    const p2 = { strokes: [], marks: { added: ['1/2/1'], removed: [] } };
    const sel = { strokes: [], marks: { added: [], removed: [] }, selection: { before: ['1/1/1'], after: [] } };
    const out = dropEntriesForPages({ undo: [p1, sel], redo: [p2] }, new Set(['1-1']));
    expect(out).toEqual({ undo: [sel], redo: [p2] });
    // A volume move is dropped when either end was saved.
    const move = { strokes: [{ keyBefore: '1/1/1', keyAfter: '1v2/1/1' }], marks: { added: [], removed: [] } };
    expect(dropEntriesForPages({ undo: [move], redo: [] }, new Set(['1v2-1'])).undo).toEqual([]);
  });

  it('the clean point ignores entries that save nothing', () => {
    const edit = { strokes: [{}], marks: { added: [], removed: [] } };
    const sel = { strokes: [], marks: { added: [], removed: [] }, selection: { before: [], after: [] } };
    const clean = cleanPointOf({ undo: [] });
    expect(atCleanPoint({ undo: [sel] }, clean)).toBe(true);
    expect(atCleanPoint({ undo: [sel, edit] }, clean)).toBe(false);
    expect(atCleanPoint({ undo: [] }, null)).toBe(false);
    const c2 = cleanPointOf({ undo: [edit] });
    expect(atCleanPoint({ undo: [edit, sel] }, c2)).toBe(true);
    expect(atCleanPoint({ undo: [{ ...edit }] }, c2)).toBe(false);
  });
});
