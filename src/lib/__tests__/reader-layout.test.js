import { describe, it, expect } from 'vitest';
import { resolveSlots, visiblePageIds, readerKeyAction } from '$lib/viewer/reader-layout.js';

const L = { book: '3', pageId: '1' };
const R = { book: '3', pageId: '2' };
const base = { leftRecord: L, rightRecord: R, editingSide: null, contentMode: 'strokes', twoPageMode: true };

describe('resolveSlots', () => {
  it('browses normally', () => {
    const r = resolveSlots(base);
    expect(r.slotA).toEqual({ record: L, mode: 'strokes' });
    expect(r.slotB).toEqual({ record: R, mode: 'strokes' });
    expect(r.pinEdit).toBe(false);
    expect(r.canTurn).toBe(true);
  });
  it('single page has no slot B', () => {
    const r = resolveSlots({ ...base, twoPageMode: false });
    expect(r.slotB).toBeNull();
    expect(r.showSlotB).toBe(false);
  });
  it('pins the edited page in its slot with strokes beside it', () => {
    const r = resolveSlots({ ...base, editingSide: 'right' });
    expect(r.slotA).toEqual({ record: R, mode: 'strokes' });
    expect(r.slotB).toEqual({ record: R, mode: 'transcript' });
    expect(r.canTurn).toBe(false);
  });
  it('does not re-lay out Ink + text while editing, but stops turning', () => {
    const r = resolveSlots({ ...base, contentMode: 'inktext', editingSide: 'left' });
    expect(r.pinEdit).toBe(false);
    expect(r.slotA.record).toBe(L);
    expect(r.canTurn).toBe(false);
  });
  it('nothing open', () => {
    const r = resolveSlots({ ...base, leftRecord: null, rightRecord: null });
    expect(r.slotA).toBeNull();
    expect(r.slotB).toBeNull();
  });
});

describe('visiblePageIds', () => {
  it('lists both pages of the notebook', () => {
    const s = resolveSlots(base);
    expect(visiblePageIds({ ...s, selectedBook: '3' })).toEqual(['1', '2']);
  });
  it('leaves out another notebook\'s right page', () => {
    const s = resolveSlots({ ...base, rightRecord: { book: '4', pageId: '9' } });
    expect(visiblePageIds({ ...s, selectedBook: '3' })).toEqual(['1']);
  });
  it('shows the edited page only when pinned', () => {
    const s = resolveSlots({ ...base, editingSide: 'right' });
    expect(visiblePageIds({ ...s, selectedBook: '3' })).toEqual(['2']);
  });
  it('is empty with nothing open', () => {
    const s = resolveSlots({ ...base, leftRecord: null, rightRecord: null });
    expect(visiblePageIds({ ...s, selectedBook: null })).toEqual([]);
  });
});

describe('readerKeyAction', () => {
  it('maps reader keys, turns, and stands down', () => {
    expect(readerKeyAction({ key: 'g' })).toEqual({ kind: 'key', act: 'goto' });
    expect(readerKeyAction({ key: 'ArrowRight' })).toEqual({ kind: 'turn', dir: 'next' });
    expect(readerKeyAction({ key: 'e' }, { menuOpen: true })).toBeNull();
    expect(readerKeyAction({ key: 'e' }, { editing: true })).toBeNull();
    expect(readerKeyAction({ key: 'ArrowLeft', ctrlKey: true })).toBeNull();
  });
});
