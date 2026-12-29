import { describe, it, expect } from 'vitest';
import {
  buildSelectionActions, actionById, actionLabel, countFlag, volumeItems, TOOLBAR_ACTIONS
} from '../selection-actions.js';

const ids = (list) => list.filter((a) => a.type !== 'sep').map((a) => a.id);

describe('buildSelectionActions', () => {
  it('lists every selection action in the fixed order', () => {
    expect(ids(buildSelectionActions({ count: 0 }))).toEqual([
      'delete', 'duplicate', 'set-time', 'volume', 'make-sketch', 'add-to-sheet', 'relink', 'point-edit',
      'not-text-on', 'not-text-off', 'pressure'
    ]);
  });

  it('disables everything with nothing selected', () => {
    const list = buildSelectionActions({ count: 0 });
    for (const a of list.filter((x) => x.type !== 'sep')) expect(a.disabled).toBe(true);
  });

  it('enables by the counts and marks saved-now actions', () => {
    const list = buildSelectionActions({ count: 3, textless: { on: 1, off: 2 }, pressure: { on: 0, off: 3 } });
    expect(actionById(list, 'delete').disabled).toBe(false);
    expect(actionById(list, 'not-text-on').hint).toBe('2');
    expect(actionById(list, 'not-text-off').hint).toBe('1');
    expect(actionById(list, 'make-sketch').savedNow).toBe(true);
    expect(actionLabel(actionById(list, 'relink'))).toBe('Relink selection… ⤓');
    expect(actionLabel(actionById(list, 'delete'))).toBe('Delete');
  });

  it('shows Pressure ink as a checkbox: ticked, unticked or mixed', () => {
    expect(actionById(buildSelectionActions({ count: 2, pressure: { on: 2, off: 0 } }), 'pressure').checked).toBe(true);
    const mixed = actionById(buildSelectionActions({ count: 3, pressure: { on: 1, off: 2 } }), 'pressure');
    expect(mixed.checked).toBe(false);
    expect(mixed.mixed).toBe(true);
    expect(mixed.hint).toBe('1 of 3');
  });

  it('offers volumes only for one notebook, the current one disabled', () => {
    const list = buildSelectionActions({ count: 2, canReassignVolume: true, volumeChoices: [1, 2], selectionVolume: 1, maxVolume: 2 });
    const vol = actionById(list, 'volume');
    expect(vol.disabled).toBe(false);
    expect(vol.children.map((c) => [c.arg, c.label, c.disabled])).toEqual([
      [1, 'Vol 1 (current)', true], [2, 'Vol 2', false], [3, 'New Vol 3', false]
    ]);
    expect(actionById(buildSelectionActions({ count: 2 }), 'volume').disabled).toBe(true);
  });

  it('toolbar ids are all in the list', () => {
    const list = buildSelectionActions({ count: 1 });
    for (const id of TOOLBAR_ACTIONS) expect(actionById(list, id)).not.toBeNull();
  });
});

describe('countFlag / volumeItems', () => {
  it('counts only an explicit textless true', () => {
    const all = [{ textless: true }, { textless: false }, {}, { sketch: true }];
    expect(countFlag(all, [0, 1, 2], 'textless')).toEqual({ on: 1, off: 2 });
    expect(countFlag(all, [2, 3, 9], 'sketch')).toEqual({ on: 1, off: 1 });
  });
  it('adds no New volume when it is already offered', () => {
    expect(volumeItems({ canReassignVolume: true, volumeChoices: [1, 2], maxVolume: 1 }).map((v) => v.volume)).toEqual([1, 2]);
    expect(volumeItems({ canReassignVolume: false })).toEqual([]);
  });
});
