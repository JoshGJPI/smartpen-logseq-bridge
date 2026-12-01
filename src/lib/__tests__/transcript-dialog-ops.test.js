import { describe, it, expect } from 'vitest';
import {
  mergeIndices, mergeAt, splitAt, shiftIndentAt, moveSelection, applyLineText,
  collectMergedBlockPairs, dialogKeyAction
} from '../transcript-dialog-ops.js';
import { dotsToPoints, fromCanvasStroke, computeHighlightIds, bandFor } from '../stroke-preview.js';

const ln = (text, extra = {}) => ({ text, indentLevel: 0, yBounds: { minY: 0, maxY: 1 }, ...extra });
const k = (key, mods = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });

describe('mergeIndices / mergeAt', () => {
  it('uses the ticked lines, else the start and the next', () => {
    expect(mergeIndices(4, new Set([3, 1]), 0)).toEqual([1, 3]);
    expect(mergeIndices(4, new Set(), 1)).toEqual([1, 2]);
    expect(mergeIndices(4, new Set(), 3)).toBeNull();
    expect(mergeIndices(1, new Set(), 0)).toBeNull();
  });
  it('refuses a sketch row and merges others', () => {
    expect(mergeAt([ln('a'), ln('b', { kind: 'sketch' })], [0, 1])).toBeNull();
    const out = mergeAt([ln('a'), ln('b'), ln('c')], [0, 1]);
    expect(out).toHaveLength(2);
    expect(out[1].text).toBe('c');
  });
});

describe('splitAt, shiftIndentAt, moveSelection, applyLineText', () => {
  it('splits into two lines, never a sketch', () => {
    expect(splitAt([ln('ab', { kind: 'sketch' })], 0, 'a', 'b')).toBeNull();
    expect(splitAt([ln('x'), ln('ab'), ln('y')], 1, 'a', 'b')).toHaveLength(4);
  });
  it('clamps the indent to 0..5 and flags the line', () => {
    const out = shiftIndentAt([ln('a', { indentLevel: 5 }), ln('b')], new Set([0, 1]), 1);
    expect(out.map((l) => l.indentLevel)).toEqual([5, 1]);
    expect(shiftIndentAt([ln('a')], new Set([0]), -1)[0].indentLevel).toBe(0);
    expect(out[0].userModified).toBe(true);
  });
  it('moves lines and flags the moved ones', () => {
    const r = moveSelection([ln('a'), ln('b')], [1], -1);
    expect(r.lines.map((l) => l.text)).toEqual(['b', 'a']);
    expect(r.selected).toEqual([0]);
    expect(r.lines[0].userModified).toBe(true);
    expect(moveSelection([ln('a')], [0], -1)).toBeNull();
  });
  it('marks a synced line modified when its text is edited', () => {
    const l = applyLineText({ text: 'a', blockUuid: 'u', syncStatus: 'synced' }, ' b ');
    expect(l).toMatchObject({ text: ' b ', canonical: 'b', userModified: true, syncStatus: 'modified' });
  });
});

describe('collectMergedBlockPairs', () => {
  it('reads blocksToDelete and sourceLines', () => {
    const original = [ln('a', { blockUuid: 'A' }), ln('b', { blockUuid: 'B' })];
    expect(collectMergedBlockPairs([ln('ab', { blockUuid: 'A', blocksToDelete: ['B', 'A'] })], original))
      .toEqual([{ deletedBlockUuid: 'B', survivingBlockUuid: 'A' }]);
    expect(collectMergedBlockPairs([ln('ab', { blockUuid: 'A', sourceLines: [0, 1] })], original))
      .toEqual([{ deletedBlockUuid: 'B', survivingBlockUuid: 'A' }]);
    expect(collectMergedBlockPairs([ln('x')], original)).toEqual([]);
  });
});

describe('dialogKeyAction', () => {
  it('maps the dialog keys', () => {
    expect(dialogKeyAction(k('z', { ctrlKey: true }))).toBe('undo');
    expect(dialogKeyAction(k('Z', { ctrlKey: true, shiftKey: true }))).toBe('redo');
    expect(dialogKeyAction(k('y', { metaKey: true }))).toBe('redo');
    expect(dialogKeyAction(k('K', { ctrlKey: true, shiftKey: true }))).toBe('delete');
    expect(dialogKeyAction(k('a', { ctrlKey: true }))).toBe('selectAll');
    expect(dialogKeyAction(k('j', { ctrlKey: true }))).toBe('merge');
    expect(dialogKeyAction(k(']', { ctrlKey: true }))).toBe('indent');
    expect(dialogKeyAction(k('[', { ctrlKey: true }))).toBe('outdent');
    expect(dialogKeyAction(k('ArrowUp', { altKey: true }))).toBe('moveUp');
    expect(dialogKeyAction(k('ArrowDown', { altKey: true }))).toBe('moveDown');
    expect(dialogKeyAction(k('Tab'))).toBe('indent');
    expect(dialogKeyAction(k('Tab', { shiftKey: true }))).toBe('outdent');
    expect(dialogKeyAction(k('Escape'))).toBe('close');
    expect(dialogKeyAction(k('q', { ctrlKey: true }))).toBeNull();
    expect(dialogKeyAction(k('x'))).toBeNull();
  });
});

describe('stroke-preview helpers', () => {
  it('drops dots that are not finite', () => {
    expect(dotsToPoints([{ x: 1, y: 2, timestamp: 5, f: 3 }, { x: NaN, y: 1 }, null])).toEqual([[1, 2, 5, 3]]);
    expect(dotsToPoints(undefined)).toEqual([]);
  });
  it('gives a canvas stroke an id and its line link', () => {
    expect(fromCanvasStroke({ startTime: 9, dotArray: [], blockUuid: 'L' }, 0))
      .toEqual({ id: 's9', points: [], sketch: false, lineId: 'L' });
    expect(fromCanvasStroke({ dotArray: [] }, 4).id).toBe('i4');
  });
  it('highlights by link, else by Y overlap, else nothing', () => {
    const list = [{ id: 'a', lineId: 'L', points: [[0, 50]] }, { id: 'b', lineId: null, points: [[0, 10]] }];
    expect([...computeHighlightIds(list, { blockUuid: 'L' }, null)]).toEqual(['a']);
    expect([...computeHighlightIds(list, {}, { minY: 9, maxY: 10 })]).toEqual(['b']);
    expect(computeHighlightIds(list, {}, null)).toBeNull();
    expect(computeHighlightIds(list, null, null)).toBeNull();
  });
  it('clamps the band to the page', () => {
    expect(bandFor(null, { minY: 0 }, 100)).toBeNull();
    const b = bandFor({ minY: 1000, maxY: 1001 }, { minY: 0 }, 100);
    expect(b.top + b.height).toBe(100);
    expect(bandFor({ minY: 0, maxY: 0 }, { minY: 0 }, 100).height).toBe(3);
  });
});
