/**
 * Tests for lib/shortcuts.js: the sheet's one list, and the shell's own keys (`?`, Ctrl 1/2/3) with
 * their stand-down rules (typing, IME, already handled).
 */
import { describe, it, expect } from 'vitest';
import { SHORTCUT_GROUPS, combosText, isShortcutsKey, destinationKey } from '$lib/shortcuts.js';

const key = (k, extra = {}) => ({ key: k, target: null, defaultPrevented: false, isComposing: false, ...extra });
const input = { tagName: 'INPUT' };

describe('SHORTCUT_GROUPS', () => {
  it('has the six groups in order, none empty', () => {
    expect(SHORTCUT_GROUPS.map((g) => g.title)).toEqual(['Everywhere', 'Library reader', 'Focus mode', 'Editor', 'Sheets', 'Dialogs']);
    for (const g of SHORTCUT_GROUPS) expect(g.items.length).toBeGreaterThan(0);
  });
  it('every item has keys and a label; no combo listed twice in a group', () => {
    for (const g of SHORTCUT_GROUPS) {
      const seen = new Set();
      for (const it of g.items) {
        expect(it.label).toBeTruthy();
        expect(it.combos.length).toBeGreaterThan(0);
        for (const c of it.combos) {
          expect(c.length).toBeGreaterThan(0);
          const k = c.join('+');
          expect(seen.has(k)).toBe(false);
          seen.add(k);
        }
      }
    }
  });
  it('lists the shell keys it handles', () => {
    const all = SHORTCUT_GROUPS[0].items.map((i) => combosText(i.combos));
    expect(all).toContain('Ctrl K');
    expect(all).toContain('Ctrl 1 / Ctrl 2 / Ctrl 3 / Ctrl 4');
    expect(all).toContain('?');
    expect(all).toContain('Ctrl L / [');
  });
});

describe('combosText', () => {
  it('joins keys with spaces and combos with " / "', () => {
    expect(combosText([['Ctrl', 'Shift', 'F'], ['Esc']])).toBe('Ctrl Shift F / Esc');
    expect(combosText(null)).toBe('');
  });
});

describe('isShortcutsKey', () => {
  it('is ? (typed with Shift)', () => {
    expect(isShortcutsKey(key('?', { shiftKey: true }))).toBe(true);
  });
  it('stands down while typing, mid-IME, handled, or with Ctrl / Alt / Meta', () => {
    expect(isShortcutsKey(key('?', { target: input }))).toBe(false);
    expect(isShortcutsKey(key('?', { isComposing: true }))).toBe(false);
    expect(isShortcutsKey(key('?', { defaultPrevented: true }))).toBe(false);
    expect(isShortcutsKey(key('?', { ctrlKey: true }))).toBe(false);
    expect(isShortcutsKey(key('/'))).toBe(false);
    expect(isShortcutsKey(null)).toBe(false);
  });
});

describe('destinationKey', () => {
  it('maps Ctrl 1/2/3/4 to the destinations', () => {
    expect(destinationKey(key('1', { ctrlKey: true }))).toBe('library');
    expect(destinationKey(key('2', { ctrlKey: true }))).toBe('timeline');
    expect(destinationKey(key('3', { metaKey: true }))).toBe('editor');
    expect(destinationKey(key('4', { ctrlKey: true }))).toBe('sheets');
  });
  it('reads the code on layouts whose digit row is shifted', () => {
    expect(destinationKey(key('&', { ctrlKey: true, code: 'Digit1' }))).toBe('library');
  });
  it('ignores other digits, plain digits, Shift / Alt chords, typing and handled keys', () => {
    expect(destinationKey(key('5', { ctrlKey: true }))).toBe(null);
    expect(destinationKey(key('1'))).toBe(null);
    expect(destinationKey(key('1', { ctrlKey: true, shiftKey: true }))).toBe(null);
    expect(destinationKey(key('1', { ctrlKey: true, altKey: true }))).toBe(null);
    expect(destinationKey(key('1', { ctrlKey: true, target: input }))).toBe(null);
    expect(destinationKey(key('1', { ctrlKey: true, defaultPrevented: true }))).toBe(null);
    expect(destinationKey(key('1', { ctrlKey: true, isComposing: true }))).toBe(null);
  });
});
