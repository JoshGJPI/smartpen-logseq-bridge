/**
 * Tests for lib/viewer/focus-mode.js: what focus mode shows, its keys and Escape order, how the thumbnails pair, and
 * the sheet sizes (both pages always fit the room).
 */
import { describe, it, expect } from 'vitest';
import {
  FOCUS_PARTS, DEFAULT_FOCUS_PARTS, parseFocusParts, focusView, viewChangeDropsEdit, focusKey, focusEscape,
  focusGivesWay, focusGroups, sheetBounds, focusSheets
} from '$lib/viewer/focus-mode.js';
import { SHORTCUT_GROUPS } from '$lib/shortcuts.js';
import { readerKey } from '$lib/viewer/page-reader.js';

const key = (k, extra = {}) => ({ key: k, target: null, defaultPrevented: false, isComposing: false, ...extra });
const input = { tagName: 'INPUT' };

describe('the stored choice', () => {
  it('is all off when missing or damaged', () => {
    for (const raw of [null, undefined, 'x', 5, [], {}]) expect(parseFocusParts(raw)).toEqual(DEFAULT_FOCUS_PARTS);
  });
  it('keeps only true, only for known parts', () => {
    expect(parseFocusParts({ pages: true, text: 'yes', details: 1, single: false, other: true }))
      .toEqual({ pages: true, text: false, details: false, single: false });
  });
});

describe('focusView', () => {
  it('always shows the ink, two pages unless One page', () => {
    expect(focusView(DEFAULT_FOCUS_PARTS)).toEqual({ contentMode: 'strokes', spread: true });
    expect(focusView({ text: true, single: true })).toEqual({ contentMode: 'inktext', spread: false });
  });
});

describe('viewChangeDropsEdit', () => {
  const drops = (editingSide, toMode, toSpread) => viewChangeDropsEdit({ editingSide, toMode, toSpread });
  it('never without an editor', () => expect(drops(null, 'strokes', false)).toBe(false));
  it('when the transcript goes, or the right page with the editor does', () => {
    expect(drops('left', 'strokes', true)).toBe(true);
    expect(drops('right', 'inktext', false)).toBe(true);
  });
  it('not while the edited page keeps its transcript', () => {
    expect(drops('left', 'inktext', false)).toBe(false);
    expect(drops('right', 'transcript', true)).toBe(false);
  });
});

describe('focusKey', () => {
  it('F opens it, and leaves it again', () => {
    expect(focusKey(key('f'))).toBe('enter');
    expect(focusKey(key('F'), { focus: true })).toBe('leave');
  });
  it('the parts only in focus mode', () => {
    for (const p of FOCUS_PARTS) {
      expect(focusKey(key(p.key))).toBe(null);
      expect(focusKey(key(p.key.toLowerCase()), { focus: true })).toBe(p.id);
    }
  });
  it('stands down while typing, mid-IME, handled, with a modifier, held, under a menu or while editing', () => {
    const on = { focus: true };
    expect(focusKey(key('p', { target: input }), on)).toBe(null);
    expect(focusKey(key('p', { isComposing: true }), on)).toBe(null);
    expect(focusKey(key('p', { defaultPrevented: true }), on)).toBe(null);
    for (const m of ['ctrlKey', 'altKey', 'metaKey', 'repeat']) expect(focusKey(key('p', { [m]: true }), on)).toBe(null);
    expect(focusKey(key('p'), { focus: true, menuOpen: true })).toBe(null);
    expect(focusKey(key('p'), { focus: true, editing: true })).toBe(null);
    expect(focusKey(null, on)).toBe(null);
  });
  it('shares no key with the reader, and every one is in the shortcuts sheet', () => {
    const listed = SHORTCUT_GROUPS.find((g) => g.id === 'focus').items.flatMap((i) => i.combos.map((c) => c.join('+')));
    for (const k of ['F', ...FOCUS_PARTS.map((p) => p.key)]) {
      expect(readerKey(key(k))).toBe(null);
      expect(listed).toContain(k);
    }
  });
});

describe('focusEscape', () => {
  it('leaves, but a marked line goes first', () => {
    expect(focusEscape(key('Escape'))).toBe('leave');
    expect(focusEscape(key('Escape'), { marked: true })).toBe('clear-mark');
  });
  it('is not its turn under a menu or dialog, while Mark sketch is on, while typing, or when handled', () => {
    expect(focusEscape(key('Escape'), { menuOpen: true, marked: true })).toBe(null);
    expect(focusEscape(key('Escape'), { marking: true })).toBe(null);
    expect(focusEscape(key('Escape', { target: input }))).toBe(null);
    expect(focusEscape(key('Escape', { defaultPrevented: true }))).toBe(null);
    expect(focusEscape(key('Escape', { isComposing: true }))).toBe(null);
    expect(focusEscape(key('Enter'))).toBe(null);
  });
});

describe('focusGivesWay', () => {
  it('to the search keys, whose fields are hidden', () => {
    expect(focusGivesWay(key('k', { ctrlKey: true }))).toBe(true);
    expect(focusGivesWay(key('F', { ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(focusGivesWay(key('f'))).toBe(false);
    expect(focusGivesWay(key('f', { ctrlKey: true }))).toBe(false);
  });
  it('not while a transcript is edited', () => {
    expect(focusGivesWay(key('k', { ctrlKey: true }), { editing: true })).toBe(false);
    expect(focusGivesWay(key('F', { ctrlKey: true, shiftKey: true }), { editing: true })).toBe(false);
  });
});

describe('focusGroups', () => {
  it('pairs from the open page, so the pair shown is one group', () => {
    expect(focusGroups(5, 0, true)).toEqual([[0, 1], [2, 3], [4]]);
    expect(focusGroups(5, 3, true)).toEqual([[0], [1, 2], [3, 4]]);
    expect(focusGroups(4, 3, true)).toEqual([[0], [1, 2], [3]]);
  });
  it('one page each in One page; nothing for nothing', () => {
    expect(focusGroups(3, 1, false)).toEqual([[0], [1], [2]]);
    expect(focusGroups(0, -1, true)).toEqual([]);
    expect(focusGroups(1, 0, true)).toEqual([[0]]);
  });
});

describe('sheetBounds', () => {
  it('is the standard page, grown only where the ink runs past it', () => {
    const base = sheetBounds(null);
    expect(sheetBounds({ minX: base.minX + 5, minY: base.minY + 5, maxX: base.minX + 9, maxY: base.minY + 9 })).toEqual(base);
    const big = sheetBounds({ minX: base.minX + 5, minY: base.minY + 5, maxX: base.maxX + 20, maxY: base.minY + 9 });
    expect(big.maxX).toBeGreaterThan(base.maxX + 20);
    expect(big.maxY).toBe(base.maxY);
    expect(sheetBounds({ minX: NaN, minY: 0, maxX: 1, maxY: 1 })).toEqual(base);
  });
});

describe('focusSheets', () => {
  const tall = { w: 60, h: 90 };
  const wide = { w: 90, h: 60 };
  const fits = (room, s) => {
    expect(s.a.w + (s.b ? s.b.w + 1 : 0)).toBeLessThanOrEqual(room.width);
    expect(Math.max(s.a.h, s.b ? s.b.h : 0)).toBeLessThanOrEqual(room.height);
  };
  it('both pages fit, touching the width or the height, at one scale', () => {
    for (const room of [{ width: 1300, height: 850 }, { width: 600, height: 850 }, { width: 1800, height: 400 }]) {
      for (const [a, b] of [[tall, tall], [tall, wide], [wide, tall], [wide, wide], [tall, null]]) {
        const s = focusSheets(room, a, b, true);
        fits(room, s);
        const w = s.a.w + s.b.w + 1;
        expect(w > room.width - 4 || Math.max(s.a.h, s.b.h) > room.height - 3).toBe(true);
        expect(s.a.w / a.w).toBeCloseTo(s.b.w / (b || a).w, 1);
      }
    }
  });
  it('a blank right page is as big as the left one', () => {
    const s = focusSheets({ width: 1000, height: 800 }, tall, null, true);
    expect(s.b).toEqual(s.a);
  });
  it('one page has the room to itself', () => {
    const s = focusSheets({ width: 1000, height: 800 }, wide, null, false);
    expect(s.b).toBe(null);
    expect(s.a.w).toBe(1000);
  });
  it('waits for a room to measure; a page not read yet takes the standard size', () => {
    expect(focusSheets(null, tall, tall, true)).toBe(null);
    expect(focusSheets({ width: 0, height: 10 }, tall, tall, true)).toBe(null);
    expect(focusSheets({ width: 1000, height: 800 }, null, null, true).a.h).toBeGreaterThan(0);
  });
});
