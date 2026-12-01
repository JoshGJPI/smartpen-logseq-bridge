import { describe, it, expect, vi } from 'vitest';
import {
  strokePageKey, calculateScaleFromDrag, screenDeltaToNcode, anchoredOffset,
  boxSelectMode, pastedSelectionAfterBox, pageStartOffset, idleHoverCursor
} from '../canvas-view-helpers.js';

describe('strokePageKey', () => {
  it('builds the canvas key and reads missing parts as 0', () => {
    expect(strokePageKey({ section: 3, owner: 1012, book: '388v2', page: 41 })).toBe('S3/O1012/B388v2/P41');
    expect(strokePageKey(null)).toBe('S0/O0/B0/P0');
    expect(strokePageKey({})).toBe('S0/O0/B0/P0');
  });
});

describe('calculateScaleFromDrag', () => {
  const bounds = { width: 200, height: 100 };
  it('free resize uses the larger change', () => {
    expect(calculateScaleFromDrag('se', 100, 10, bounds, 1, false)).toBeCloseTo(1.5);
  });
  it('proportional resize uses the diagonal and its sign', () => {
    expect(calculateScaleFromDrag('se', 30, 40, bounds, 1, true)).toBeCloseTo(1.25);
    expect(calculateScaleFromDrag('se', -30, -40, bounds, 1, true)).toBeCloseTo(0.75);
  });
  it('clamps to 25%..500%', () => {
    expect(calculateScaleFromDrag('se', -5000, -5000, bounds, 1, false)).toBe(0.25);
    expect(calculateScaleFromDrag('se', 5000, 5000, bounds, 1, false)).toBe(5);
  });
});

describe('screenDeltaToNcode', () => {
  it('divides by scale * pageScale * zoom', () => {
    expect(screenDeltaToNcode(10, 20, 2, 1, 5)).toEqual({ x: 1, y: 2 });
    expect(screenDeltaToNcode(10, 20, 2, 0.5, 10)).toEqual({ x: 1, y: 2 });
  });
});

describe('anchoredOffset', () => {
  it('scales the offset by original / new', () => {
    expect(anchoredOffset({ x: 10, y: 20 }, 1, 2)).toEqual({ x: 5, y: 10 });
    expect(anchoredOffset({ x: 10, y: 20 }, 1, 1)).toEqual({ x: 10, y: 20 });
  });
});

describe('boxSelectMode', () => {
  it('maps modifiers', () => {
    expect(boxSelectMode({})).toBe('replace');
    expect(boxSelectMode({ ctrlKey: true })).toBe('add');
    expect(boxSelectMode({ metaKey: true })).toBe('add');
    expect(boxSelectMode({ shiftKey: true })).toBe('remove');
    expect(boxSelectMode({ ctrlKey: true, shiftKey: true })).toBe('add');
  });
});

describe('pastedSelectionAfterBox', () => {
  const sel = new Set([1, 2]);
  it('replace, add and remove, never changing the input', () => {
    expect([...pastedSelectionAfterBox(sel, [5], 'replace')]).toEqual([5]);
    expect([...pastedSelectionAfterBox(sel, [3], 'add')]).toEqual([1, 2, 3]);
    expect([...pastedSelectionAfterBox(sel, [2], 'remove')]).toEqual([1]);
    expect([...sel]).toEqual([1, 2]);
  });
});

describe('pageStartOffset', () => {
  const renderer = { pageOffsets: new Map([['k', { offsetX: 4, offsetY: 6 }]]) };
  it('prefers the stored position, else the renderer offset, else null', () => {
    expect(pageStartOffset(renderer, 'k', { k: { x: 1, y: 2 } })).toEqual({ x: 1, y: 2 });
    expect(pageStartOffset(renderer, 'k', {})).toEqual({ x: 4, y: 6 });
    expect(pageStartOffset(renderer, 'nope', {})).toBeNull();
  });
});

describe('idleHoverCursor', () => {
  const mk = (over = {}) => ({
    hitTestCorner: vi.fn(() => null),
    hitTestPasted: vi.fn(() => -1),
    hitTestPageHeader: vi.fn(() => null),
    ...over
  });
  const ctx = (over = {}) => ({ pastedStrokes: [], pastedSelection: new Set(), current: 'default', ...over });

  it('corner handle wins, but not with a modifier', () => {
    const r = mk({ hitTestCorner: () => ({ cursor: 'se-resize' }), hitTestPageHeader: () => 'p' });
    expect(idleHoverCursor(r, 0, 0, {}, ctx())).toBe('se-resize');
    expect(idleHoverCursor(r, 0, 0, { shiftKey: true }, ctx())).toBeNull();
  });
  it('a selected copy shows move; an unselected one does not', () => {
    const r = mk({ hitTestPasted: () => 0 });
    expect(idleHoverCursor(r, 0, 0, {}, ctx({ pastedSelection: new Set([0]) }))).toBe('move');
    expect(idleHoverCursor(r, 0, 0, {}, ctx())).toBeNull();
  });
  it('a page header shows grab', () => {
    expect(idleHoverCursor(mk({ hitTestPageHeader: () => 'p' }), 0, 0, {}, ctx())).toBe('grab');
  });
  it('resets a leftover grab / move / resize cursor, leaves others alone', () => {
    expect(idleHoverCursor(mk(), 0, 0, {}, ctx({ current: 'grab' }))).toBe('default');
    expect(idleHoverCursor(mk(), 0, 0, {}, ctx({ current: 'se-resize' }))).toBe('default');
    expect(idleHoverCursor(mk(), 0, 0, {}, ctx({ current: 'crosshair' }))).toBeNull();
  });
});
