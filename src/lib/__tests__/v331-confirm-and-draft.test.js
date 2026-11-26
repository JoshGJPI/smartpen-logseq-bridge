/**
 * v3.31.0 Wave 1: the folder draft (V4-01), the in-app confirm and the async-capable routes (V4-02).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { get } from 'svelte/store';
import { normalizeFolderPath, folderDraftState, verifyFolderDraft } from '$lib/folder-draft.js';
import { afterConfirm, DISCARD_PROMPT } from '$lib/navigation.js';
import { confirmAction, confirmDiscard, confirmRequest, answerConfirm, registerConfirmHost } from '$stores/confirm.js';
import {
  navigateTo, openPageInLibrary, openLibraryView, destination, viewerSelection,
  markViewerDirtyPage, clearAllViewerDirty, viewerDirty, setViewerMode
} from '$stores/viewer.js';
import { decisionsChanged, defaultDecisions } from '$lib/relink.js';

describe('folder draft (V4-01)', () => {
  it('normalizes a typed path', () => {
    expect(normalizeFolderPath('  C:\\data  ')).toBe('C:\\data');
    expect(normalizeFolderPath('"C:\\My data"')).toBe('C:\\My data');
    expect(normalizeFolderPath(null)).toBe('');
  });

  it('says whether the draft is applied', () => {
    expect(folderDraftState('C:\\a', 'C:\\a')).toBe('same');
    expect(folderDraftState(' C:\\a ', 'C:\\a')).toBe('same');
    expect(folderDraftState('C:\\a\\b', 'C:\\a')).toBe('pending');
    expect(folderDraftState('', 'C:\\a')).toBe('empty');
    expect(folderDraftState('', '')).toBe('same');
  });

  it('applies only a folder that answers, and never a blank one', async () => {
    const yes = vi.fn(async () => true);
    const no = vi.fn(async () => false);
    expect(await verifyFolderDraft('C:\\new', 'C:\\old', yes)).toEqual({ apply: true, ok: true, path: 'C:\\new' });
    expect(await verifyFolderDraft('C:\\half-typ', 'C:\\old', no)).toMatchObject({ apply: false, ok: false, reason: 'missing' });
    expect(await verifyFolderDraft('   ', 'C:\\old', yes)).toMatchObject({ apply: false, reason: 'empty' });
    expect(yes).toHaveBeenCalledTimes(1);
    // Re-verifying the live folder: ok, nothing to apply.
    expect(await verifyFolderDraft('C:\\old', 'C:\\old', yes)).toMatchObject({ apply: false, ok: true });
    const boom = async () => { throw new Error('denied'); };
    expect(await verifyFolderDraft('C:\\x', 'C:\\old', boom)).toMatchObject({ apply: false, reason: 'error', error: 'denied' });
  });
});

describe('afterConfirm (V4-02)', () => {
  it('stays synchronous under a synchronous confirm', () => {
    expect(afterConfirm(true, () => 'done')).toBe('done');
    expect(afterConfirm(false, () => 'done')).toBe('cancelled');
  });

  it('waits for an async confirm', async () => {
    await expect(afterConfirm(Promise.resolve(true), () => 'done')).resolves.toBe('done');
    await expect(afterConfirm(Promise.resolve(false), () => 'done')).resolves.toBe('cancelled');
    await expect(afterConfirm(Promise.reject(new Error('x')), () => 'done')).resolves.toBe('cancelled');
  });
});

describe('confirmDiscard (V4-02)', () => {
  let unregister = null;
  afterEach(() => {
    unregister?.();
    unregister = null;
    if (get(confirmRequest)) answerConfirm(false);
  });

  it('falls back to window.confirm with no host mounted', async () => {
    const was = window.confirm;
    const spy = vi.fn(() => true);
    window.confirm = spy;
    try {
      await expect(confirmDiscard()).resolves.toBe(true);
      expect(spy.mock.calls[0][0]).toContain(DISCARD_PROMPT);
    } finally {
      window.confirm = was;
    }
  });

  it('asks the host with Keep editing / Discard edits, Keep being the cancel answer', async () => {
    unregister = registerConfirmHost();
    const p = confirmDiscard('Your edits aren’t saved.');
    await Promise.resolve();
    await Promise.resolve();
    const req = get(confirmRequest);
    expect(req).toMatchObject({ confirmLabel: 'Discard edits', cancelLabel: 'Keep editing', destructive: true });
    answerConfirm(false);
    await expect(p).resolves.toBe(false);
    expect(get(confirmRequest)).toBe(null);
  });

  it('asks one question at a time', async () => {
    unregister = registerConfirmHost();
    const a = confirmAction({ message: 'first' });
    const b = confirmAction({ message: 'second' });
    await new Promise((r) => setTimeout(r, 0));
    expect(get(confirmRequest).message).toBe('first');
    answerConfirm(true);
    await expect(a).resolves.toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(get(confirmRequest).message).toBe('second');
    answerConfirm(false);
    await expect(b).resolves.toBe(false);
  });
});

describe('routes under the in-app confirm (V4-02)', () => {
  beforeEach(() => {
    clearAllViewerDirty();
    setViewerMode('book');
    navigateTo('library', { confirm: () => true });
  });

  it('return a promise and keep the draft on Keep editing', async () => {
    markViewerDirtyPage('3017:42');
    const r = navigateTo('timeline', { confirm: () => Promise.resolve(false) });
    expect(typeof r.then).toBe('function');
    expect(await r).toBe('cancelled');
    expect(get(destination)).toBe('library');
    expect(get(viewerDirty)).toBe(true);
  });

  it('go on Discard edits, clearing the draft', async () => {
    markViewerDirtyPage('3017:42');
    expect(await openPageInLibrary('388v2', '151b', { confirm: () => Promise.resolve(true) })).toBe('opened');
    expect(get(viewerSelection)).toMatchObject({ book: '388v2', pageId: '151b' });
    expect(get(viewerDirty)).toBe(false);
    markViewerDirtyPage('388v2:151b');
    expect(await openLibraryView({ kind: 'tasks' }, { confirm: () => Promise.resolve(true) })).toBe('opened');
  });
});

describe('decisionsChanged (V4-02, Relink)', () => {
  const model = { rows: [{ type: 'confirm', lineId: 'a' }, { type: 'leftover', ms: 3, reading: 'x' }] };

  it('is false for the defaults and for nothing', () => {
    expect(decisionsChanged(model, defaultDecisions(model))).toBe(false);
    expect(decisionsChanged(null, null)).toBe(false);
  });

  it('is true once a choice differs', () => {
    const d = defaultDecisions(model);
    expect(decisionsChanged(model, { ...d, link: { a: false } })).toBe(true);
    expect(decisionsChanged(model, { ...d, fixes: { a: [0] } })).toBe(true);
    expect(decisionsChanged(model, { ...d, newText: { 3: 'Order bolts' } })).toBe(true);
  });

  it('ignores a typed then cleared field', () => {
    const d = defaultDecisions(model);
    expect(decisionsChanged(model, { ...d, newText: { 3: '' }, joinTo: {} })).toBe(false);
  });
});

describe('review fixes (v3.31.0)', () => {
  it('folderApplyPlan sets the status ready before a reset, and loads a live folder that answers again', async () => {
    const { folderApplyPlan } = await import('$lib/folder-draft.js');
    // First setup: a new folder is applied and loaded.
    expect(folderApplyPlan({ ok: true, apply: true, path: 'C:/d' }, { live: '', wasReady: false }))
      .toEqual({ status: 'ready', setRoot: true, reset: true });
    // The live folder back after it was missing: no new root, but it is loaded.
    expect(folderApplyPlan({ ok: true, apply: false, path: 'C:/d' }, { live: 'C:/d', wasReady: false }))
      .toEqual({ status: 'ready', setRoot: false, reset: true });
    // Verify of a ready live folder: nothing to reload.
    expect(folderApplyPlan({ ok: true, apply: false, path: 'C:/d' }, { live: 'C:/d', wasReady: true }).reset).toBe(false);
    // The live folder gone missing reads missing; a bad draft leaves the live status alone.
    expect(folderApplyPlan({ ok: false, reason: 'missing', path: 'C:/d' }, { live: 'C:/d', wasReady: true }).status).toBe('missing');
    expect(folderApplyPlan({ ok: false, reason: 'error', path: 'C:/d' }, { live: 'C:/d', wasReady: true }).status).toBe('error');
    expect(folderApplyPlan({ ok: false, reason: 'missing', path: 'C:/x' }, { live: 'C:/d', wasReady: true }))
      .toEqual({ status: null, setRoot: false, reset: false });
  });

  it('the confirm swallows every key but Tab, Escape and pressing its own buttons', async () => {
    const { confirmKeyAction } = await import('$lib/confirm-keys.js');
    expect(confirmKeyAction('Escape')).toBe('keep');
    expect(confirmKeyAction('Tab')).toBe('tab');
    expect(confirmKeyAction('Enter', { onButton: true })).toBe('press');
    expect(confirmKeyAction(' ', { onButton: true })).toBe('press');
    expect(confirmKeyAction('Enter')).toBe('swallow');
    for (const k of ['z', 'K', 'ArrowUp', '[', ']', 'Delete']) expect(confirmKeyAction(k, { onButton: true })).toBe('swallow');
  });

  it('confirmWhileUnchanged asks again when the state changed during the question', async () => {
    const { confirmWhileUnchanged } = await import('$stores/confirm.js');
    let state = ['a'];
    const asks = [];
    const yes = async (again) => { asks.push(again); if (asks.length === 1) state = [...state, 'pen']; return true; };
    expect(await confirmWhileUnchanged(() => state, yes)).toBe(true);
    expect(asks).toEqual([false, true]);
    // A no to the second question keeps the new ink.
    state = ['a'];
    let n = 0;
    const thenNo = async () => { n++; if (n === 1) { state = [...state, 'pen']; return true; } return false; };
    expect(await confirmWhileUnchanged(() => state, thenNo)).toBe(false);
    // Unchanged: one ask.
    let calls = 0;
    expect(await confirmWhileUnchanged(() => state, async () => { calls++; return true; })).toBe(true);
    expect(calls).toBe(1);
  });
});
