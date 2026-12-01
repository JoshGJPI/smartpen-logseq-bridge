import { describe, it, expect } from 'vitest';
import { editorKeyAction, editorHint } from '../editor-keys.js';

const k = (key, mods = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, defaultPrevented: false, isComposing: false, ...mods });

describe('editorKeyAction', () => {
  it('maps the shortcuts', () => {
    expect(editorKeyAction(k('s', { ctrlKey: true }))).toBe('save');
    expect(editorKeyAction(k('z', { ctrlKey: true }))).toBe('undo');
    expect(editorKeyAction(k('y', { ctrlKey: true }))).toBe('redo');
    expect(editorKeyAction(k('Z', { ctrlKey: true, shiftKey: true }))).toBe('redo');
    expect(editorKeyAction(k('d', { metaKey: true }))).toBe('duplicate');
    expect(editorKeyAction(k('a', { ctrlKey: true }))).toBe('select-all');
    expect(editorKeyAction(k('f', { ctrlKey: true }))).toBe('find');
    expect(editorKeyAction(k('F', { ctrlKey: true, shiftKey: true }))).toBe('find-all');
    expect(editorKeyAction(k('Escape'))).toBe('escape');
    expect(editorKeyAction(k('Delete'))).toBe('delete');
    expect(editorKeyAction(k('Backspace'))).toBe('delete');
    expect(editorKeyAction(k('x'))).toBeNull();
  });

  it('stands down under a modal, while typing, mid-IME and when handled', () => {
    expect(editorKeyAction(k('s', { ctrlKey: true }), { modal: true })).toBeNull();
    expect(editorKeyAction(k('Delete'), { typing: true })).toBeNull();
    expect(editorKeyAction(k('z', { ctrlKey: true, isComposing: true }))).toBeNull();
    expect(editorKeyAction(k('Escape', { defaultPrevented: true }))).toBeNull();
    // Find still works from a field.
    expect(editorKeyAction(k('f', { ctrlKey: true }), { typing: true })).toBe('find');
  });

  it('leaves Ctrl Z to a toast that offers Undo', () => {
    expect(editorKeyAction(k('z', { ctrlKey: true }), { toastUndo: true })).toBeNull();
    expect(editorKeyAction(k('y', { ctrlKey: true }), { toastUndo: true })).toBe('redo');
  });

  it('point-edit mode owns Escape and Delete', () => {
    const ctx = { pointEditMode: true, selectedPointCount: 2 };
    expect(editorKeyAction(k('Escape'), ctx)).toBe('points-deselect');
    expect(editorKeyAction(k('Backspace'), ctx)).toBe('points-delete');
    expect(editorKeyAction(k('Escape'), { pointEditMode: true, selectedPointCount: 0 })).toBe('points-exit');
    expect(editorKeyAction(k('Delete'), { pointEditMode: true, selectedPointCount: 0 })).toBe('delete');
  });

  it('Backspace in point-edit mode with no points never deletes strokes (review fix)', () => {
    expect(editorKeyAction(k('Backspace'), { pointEditMode: true, selectedPointCount: 0 })).toBeNull();
  });
});

describe('editorHint', () => {
  it('is one line for the mode and never says Ctrl+click adds', () => {
    for (const h of [editorHint(), editorHint({ pointEditMode: true }), editorHint({ textView: true }), editorHint({ copies: true })]) {
      expect(h).not.toMatch(/Ctrl\+click (to )?add/);
    }
    expect(editorHint({ pointEditMode: true })).toMatch(/Editing points/);
  });
});
