/**
 * Manage pen memory's page-list request (v4.0.0, V4-07): pen-sdk.js requestPenPageLists() and the
 * routing of message type 49 (web_pen_sdk OFFLINE_DATA_PAGE_LIST). The request must stay away from
 * the import path: protocol 2 only, never during a transfer, one at a time, a timeout, and a reply
 * never touches the transfer state.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('web_pen_sdk', () => ({
  PenHelper: { pens: [], connectDevice: vi.fn(), scanPen: vi.fn(), disconnect: vi.fn() },
  PenMessageType: {
    PEN_CONNECTION_SUCCESS: 1, PEN_SETTING_INFO: 2, PEN_AUTHORIZED: 3, PEN_DISCONNECTED: 4, PEN_PASSWORD_REQUEST: 5,
    OFFLINE_DATA_NOTE_LIST: 6, OFFLINE_DATA_SEND_START: 50, OFFLINE_DATA_SEND_STATUS: 51,
    OFFLINE_DATA_SEND_SUCCESS: 52, OFFLINE_DATA_SEND_FAILURE: 53, EVENT_DOT_PUI: 99
  }
}));
vi.mock('$stores/strokes.js', () => ({
  addStroke: vi.fn(), updateLastStroke: vi.fn(), addOfflineStrokes: vi.fn(),
  currentPageInfo: { subscribe: (f) => { f(null); return () => {}; } }, startBatchMode: vi.fn(), endBatchMode: vi.fn(),
  strokes: { subscribe: (f) => { f([]); return () => {}; } },
  pages: { subscribe: (f) => { f(new Map()); return () => {}; } }
}));
vi.mock('$stores/live-ink.js', () => ({ noteLiveStroke: vi.fn(), liveInkDot: vi.fn() }));
vi.mock('$stores/canvas-pages.js', () => ({ showAllPages: vi.fn(), setPagesShown: vi.fn() }));
vi.mock('$stores/ui.js', () => ({ log: vi.fn(), openBookSelectionDialog: vi.fn(), setBluetoothStatus: vi.fn() }));
vi.mock('$stores/volumes.js', () => ({ applyActiveVolume: (s) => s }));
vi.mock('$stores/viewer.js', () => {
  const { writable } = require('svelte/store');
  return { showEditorForLiveInk: vi.fn(), destination: writable('editor'), navigateTo: vi.fn() };
});
vi.mock('$stores/settings.js', () => {
  const { writable } = require('svelte/store');
  return { autoPickPen: writable(false), rememberedPen: writable(null) };
});
vi.mock('$stores/retimed.js', () => {
  const { writable } = require('svelte/store');
  return { retimedPages: writable({}) };
});
vi.mock('$stores/toast.js', () => ({ showToast: vi.fn() }));

import { PenHelper } from 'web_pen_sdk';
import { initializePenSDK, requestPenPageLists, cancelPenPageLists } from '$lib/pen-sdk.js';
import { setPenController, updateTransferProgress, resetTransferProgress } from '$stores/pen.js';
import { openBookSelectionDialog } from '$stores/ui.js';

const notes = [{ Section: 3, Owner: 1012, Note: 388 }, { Section: 3, Owner: 1012, Note: 3017 }];

function pen({ protocol = 2, answer = true } = {}) {
  const c = {
    Protocol: protocol,
    RequestOfflinePageList: vi.fn((s, o, note) => {
      if (answer) setTimeout(() => PenHelper.messageCallback('mac', 49, { Section: s, Owner: o, Note: note, Pages: [1, 2, note === 388 ? 3 : 4] }), 0);
    })
  };
  setPenController(c);
  return c;
}

beforeEach(() => {
  initializePenSDK();
  resetTransferProgress();
  setPenController(null);
});

describe('requestPenPageLists', () => {
  it('asks one notebook at a time and maps the answers', async () => {
    const c = pen();
    const lists = await requestPenPageLists(notes, { timeoutMs: 200 });
    expect(c.RequestOfflinePageList).toHaveBeenCalledTimes(2);
    expect(lists.get('388')).toEqual([1, 2, 3]);
    expect(lists.get('3017')).toEqual([1, 2, 4]);
    expect(openBookSelectionDialog).not.toHaveBeenCalled();
  });

  it('never asks on protocol 1 (that request would be a note list, i.e. an import)', async () => {
    const c = pen({ protocol: 1 });
    const lists = await requestPenPageLists(notes, { timeoutMs: 50 });
    expect(c.RequestOfflinePageList).not.toHaveBeenCalled();
    expect([...lists.values()]).toEqual([null, null]);
  });

  it('never asks while a transfer runs', async () => {
    const c = pen();
    updateTransferProgress({ active: true });
    const lists = await requestPenPageLists(notes, { timeoutMs: 50 });
    expect(c.RequestOfflinePageList).not.toHaveBeenCalled();
    expect(lists.get('388')).toBeNull();
  });

  it('stops at the first notebook that times out', async () => {
    const c = pen({ answer: false });
    const lists = await requestPenPageLists(notes, { timeoutMs: 20 });
    expect(c.RequestOfflinePageList).toHaveBeenCalledTimes(1);
    expect([...lists.values()]).toEqual([null, null]);
  });

  it('stops when cancelled', async () => {
    const c = pen({ answer: false });
    const p = requestPenPageLists(notes, { timeoutMs: 1000 });
    await new Promise((r) => setTimeout(r, 5));
    cancelPenPageLists();
    const lists = await p;
    expect(c.RequestOfflinePageList).toHaveBeenCalledTimes(1);
    expect(lists.get('388')).toBeNull();
  });

  it('a page list nobody asked for is ignored', async () => {
    await PenHelper.messageCallback('mac', 49, { Note: 1, Pages: [1] });
    expect(openBookSelectionDialog).not.toHaveBeenCalled();
  });
});
