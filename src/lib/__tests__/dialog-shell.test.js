import { describe, it, expect, beforeEach } from 'vitest';
import {
  pushDialog, popDialog, isTopDialog, resetDialogStack, escapeCloses, backdropCloses, selectionSummary
} from '../dialog-shell.js';

describe('dialog-shell stack', () => {
  beforeEach(() => resetDialogStack());

  it('only the last opened dialog is on top', () => {
    const a = pushDialog();
    const b = pushDialog();
    expect(isTopDialog(a)).toBe(false);
    expect(isTopDialog(b)).toBe(true);
    popDialog(b);
    expect(isTopDialog(a)).toBe(true);
  });

  it('popping twice or an unknown id is harmless', () => {
    const a = pushDialog();
    popDialog(a);
    popDialog(a);
    popDialog(999);
    expect(isTopDialog(a)).toBe(false);
  });

  it('a lower dialog closing keeps the top one on top', () => {
    const a = pushDialog();
    const b = pushDialog();
    popDialog(a);
    expect(isTopDialog(b)).toBe(true);
  });
});

describe('escapeCloses', () => {
  it('closes on Escape for the top dialog', () => {
    expect(escapeCloses({ key: 'Escape' }, { top: true })).toBe(true);
  });
  it('respects defaultPrevented, IME, busy and not-top', () => {
    expect(escapeCloses({ key: 'Escape', defaultPrevented: true })).toBe(false);
    expect(escapeCloses({ key: 'Escape', isComposing: true })).toBe(false);
    expect(escapeCloses({ key: 'Escape' }, { busy: true })).toBe(false);
    expect(escapeCloses({ key: 'Escape' }, { top: false })).toBe(false);
  });
  it('ignores other keys and nothing', () => {
    expect(escapeCloses({ key: 'Enter' })).toBe(false);
    expect(escapeCloses(null)).toBe(false);
  });
});

describe('backdropCloses', () => {
  it('only when nothing to lose and not busy', () => {
    expect(backdropCloses({})).toBe(true);
    expect(backdropCloses({ dirty: true })).toBe(false);
    expect(backdropCloses({ busy: true })).toBe(false);
  });
});

describe('selectionSummary', () => {
  it('reads all / none', () => {
    expect(selectionSummary(0, 3)).toEqual({ all: false, none: true, label: '0 selected' });
    expect(selectionSummary(3, 3).all).toBe(true);
    expect(selectionSummary(0, 0)).toEqual({ all: false, none: true, label: '0 selected' });
  });
  it('clamps bad input', () => {
    expect(selectionSummary(-2, 'x').none).toBe(true);
  });
});
