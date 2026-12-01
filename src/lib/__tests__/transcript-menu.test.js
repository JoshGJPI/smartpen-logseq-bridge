import { describe, it, expect, vi } from 'vitest';
import { transcriptMenuItems, pageMenuItems, toOverflowItems, TRANSCRIPT_ITEMS } from '$lib/transcript-menu.js';

const byId = (items) => Object.fromEntries(items.map((i) => [i.id, i]));
const ok = { hasLines: true, hasInk: true, trusted: false, myscript: true };

describe('transcriptMenuItems (v4.0.0, V4-17)', () => {
  it('always lists the five items in one order, each with a when-to-use line', () => {
    const items = transcriptMenuItems(ok);
    expect(items.map((i) => i.id)).toEqual(TRANSCRIPT_ITEMS);
    expect(items.map((i) => i.label)).toEqual(['Edit lines…', 'Relink…', 'Re-transcribe…', 'Mark sketch', 'Copy as markdown']);
    for (const i of items) {
      expect(i.hint).toBeTruthy();
      expect(i.disabled).toBe(false);
    }
  });

  it('an empty page: Edit only where it may start a transcript; Relink and Copy say why not', () => {
    const empty = byId(transcriptMenuItems({ hasLines: false, hasInk: true }));
    expect(empty.edit.disabled).toBe(true);
    expect(empty.edit.reason).toMatch(/No transcript yet/);
    expect(empty.relink.reason).toMatch(/No transcript lines/);
    expect(empty.copy.reason).toMatch(/Nothing to copy/);
    expect(empty.retranscribe.disabled).toBe(false);
    expect(byId(transcriptMenuItems({ hasLines: false, hasInk: true, editEmpty: true })).edit.disabled).toBe(false);
  });

  it('a linked page points Relink at Relink again; no ink turns off the ink tools', () => {
    expect(byId(transcriptMenuItems({ ...ok, trusted: true })).relink.reason).toMatch(/Relink again/);
    const noInk = byId(transcriptMenuItems({ ...ok, hasInk: false }));
    expect(noInk.relink.disabled && noInk.retranscribe.disabled && noInk.sketch.disabled).toBe(true);
    expect(noInk.edit.disabled).toBe(false);
  });

  it('Re-transcribe: refused on a suffixed page and without MyScript keys', () => {
    expect(byId(transcriptMenuItems({ ...ok, suffixed: true })).retranscribe.reason).toMatch(/letter-suffixed/);
    expect(byId(transcriptMenuItems({ ...ok, myscript: false })).retranscribe.reason).toMatch(/MyScript/);
  });

  it('Mark sketch takes the host\'s reason; a lock disables every write but Copy', () => {
    expect(byId(transcriptMenuItems({ ...ok, sketchOff: 'Show Ink + text first' })).sketch.reason).toBe('Show Ink + text first');
    const locked = byId(transcriptMenuItems({ ...ok, lock: 'Save or cancel the edit first' }));
    for (const id of ['edit', 'relink', 'retranscribe', 'sketch']) expect(locked[id].reason).toBe('Save or cancel the edit first');
    expect(locked.copy.disabled).toBe(false);
  });
});

describe('pageMenuItems', () => {
  it('Open in Editor, print items, and Relink again only on a linked page', () => {
    expect(pageMenuItems({}).map((i) => i.id)).toEqual(['editor', 'print', 'list']);
    expect(pageMenuItems({ listed: true, printCount: 3, relinkAgain: true }).map((i) => i.label))
      .toEqual(['Open in Editor', 'Print this page…', 'Remove from print list', 'Open print list (3)…', 'Relink again…']);
    expect(pageMenuItems({ print: false }).map((i) => i.id)).toEqual(['editor']);
  });
});

describe('toOverflowItems', () => {
  it('wires ids to actions, shows a disabled item\'s reason as its hint, drops unwired ids', () => {
    const edit = vi.fn();
    const out = toOverflowItems(transcriptMenuItems({ hasLines: false, hasInk: false }), { edit, copy: () => {} });
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ label: 'Edit lines…', disabled: true, hint: expect.stringMatching(/No transcript/) });
    const live = toOverflowItems(transcriptMenuItems(ok), { edit });
    expect(live[0].hint).toBe('Merge, split, delete, move');
    live[0].onSelect();
    expect(edit).toHaveBeenCalled();
  });
});

describe('Page ⋯ Mark sketch (LIB-05)', () => {
  it('is offered only when asked (the Ink view)', () => {
    expect(pageMenuItems({}).some((i) => i.id === 'sketch')).toBe(false);
    expect(pageMenuItems({ sketch: true }).map((i) => i.id)).toContain('sketch');
  });
});

