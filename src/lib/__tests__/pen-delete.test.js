/**
 * Deleting from the pen and the memory-used figure (v4.13.1): the delete waits long enough for a full
 * pen to erase, a refused delete counts as failed, a late reply is reported, and an empty pen reads
 * 0% instead of its 1% floor once a note list says it holds nothing.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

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
import {
  initializePenSDK, deleteBooksFromPen, DELETE_TIMEOUT_MS, checkPenEmpty, fetchOfflineData, requestPenNoteList
} from '$lib/pen-sdk.js';
import {
  setPenController, setPenInfo, setPenConnected, resetTransferProgress, penNotebookCount, penMemoryUsed,
  memoryUsedPercent
} from '$stores/pen.js';
import { log, openBookSelectionDialog } from '$stores/ui.js';

const books = [{ Section: 3, Owner: 1012, Note: 388 }, { Section: 3, Owner: 1012, Note: 3017 }];
const reply = (args) => PenHelper.messageCallback('mac', 165, args);

function pen(extra = {}) {
  const c = { Protocol: 2, RequestOfflineDelete: vi.fn(), RequestPenStatus: vi.fn(), RequestOfflineNoteList: vi.fn(), ...extra };
  setPenController(c);
  return c;
}

beforeEach(() => {
  vi.useFakeTimers();
  initializePenSDK();
  resetTransferProgress();
  setPenConnected(false);
  setPenController(null);
  window.__pendingNoteListResolver = null;
  vi.mocked(log).mockClear();
  vi.mocked(openBookSelectionDialog).mockReset();
});
afterEach(() => { vi.useRealTimers(); });

describe('memoryUsedPercent', () => {
  it('reads 0 for an empty pen at its 1% floor', () => {
    expect(memoryUsedPercent({ UsedMem: 1 }, 0)).toBe(0);
    expect(memoryUsedPercent({ UsedMem: 0 }, 0)).toBe(0);
  });
  it('keeps 1% while the notebooks are unknown or present', () => {
    expect(memoryUsedPercent({ UsedMem: 1 }, null)).toBe(1);
    expect(memoryUsedPercent({ UsedMem: 1 }, 2)).toBe(1);
  });
  it('never hides more than the floor', () => {
    expect(memoryUsedPercent({ UsedMem: 3 }, 0)).toBe(3);
  });
  it('is null when unknown or out of range', () => {
    expect(memoryUsedPercent(null, 0)).toBeNull();
    expect(memoryUsedPercent({ UsedMem: 140 }, 0)).toBeNull();
    expect(memoryUsedPercent({ UsedMem: NaN }, 0)).toBeNull();
  });
});

describe('deleteBooksFromPen', () => {
  it('waits past the old 30 s for a full pen to erase', async () => {
    const c = pen();
    const p = deleteBooksFromPen(books);
    expect(c.RequestOfflineDelete).toHaveBeenCalledWith(3, 1012, [388, 3017]);
    await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
    reply({ Result: true });
    await vi.advanceTimersByTimeAsync(600);
    const r = await p;
    expect(r.deletedBooks).toHaveLength(2);
    expect(r.failedBooks).toHaveLength(0);
    expect(DELETE_TIMEOUT_MS).toBeGreaterThanOrEqual(5 * 60 * 1000);
  });

  it('counts a refused delete as failed', async () => {
    pen();
    const p = deleteBooksFromPen(books);
    reply({ Result: false });
    await vi.advanceTimersByTimeAsync(600);
    const r = await p;
    expect(r.deletedBooks).toHaveLength(0);
    expect(r.failedBooks).toHaveLength(2);
    expect(r.success).toBe(false);
  });

  it('fails after the timeout, and a late reply is reported and refreshes memory used', async () => {
    const c = pen();
    const p = deleteBooksFromPen(books);
    await vi.advanceTimersByTimeAsync(DELETE_TIMEOUT_MS + 10);
    const r = await p;
    expect(r.failedBooks).toHaveLength(2);
    c.RequestPenStatus.mockClear();
    reply({ Result: true });
    expect(log).toHaveBeenCalledWith('The pen finished deleting after the app stopped waiting', 'info');
    expect(c.RequestPenStatus).toHaveBeenCalled();
  });

  it('takes deleted notebooks off a known count, so an emptied pen reads 0%', async () => {
    pen();
    penNotebookCount.set(2);
    setPenInfo({ UsedMem: 1 });
    const p = deleteBooksFromPen(books);
    reply({ Result: true });
    await vi.advanceTimersByTimeAsync(600);
    await p;
    expect(get(penNotebookCount)).toBe(0);
    expect(get(penMemoryUsed)).toBe(0);
  });
});

describe('the notebook count', () => {
  it('comes from any note list and is forgotten on disconnect', async () => {
    pen();
    const p = requestPenNoteList({ timeoutMs: 1000 });
    PenHelper.messageCallback('mac', 6, []);
    await p;
    expect(get(penNotebookCount)).toBe(0);
    setPenConnected(false);
    expect(get(penNotebookCount)).toBeNull();
  });

  it('checkPenEmpty asks only at the floor, once, when nothing else waits', () => {
    const c = pen();
    setPenInfo({ UsedMem: 5 });
    checkPenEmpty();
    expect(c.RequestOfflineNoteList).not.toHaveBeenCalled();
    setPenInfo({ UsedMem: 1 });
    checkPenEmpty();
    expect(c.RequestOfflineNoteList).toHaveBeenCalledTimes(1);
    checkPenEmpty(); // a list is already on its way
    expect(c.RequestOfflineNoteList).toHaveBeenCalledTimes(1);
    PenHelper.messageCallback('mac', 6, []);
    checkPenEmpty(); // known now
    expect(c.RequestOfflineNoteList).toHaveBeenCalledTimes(1);
    expect(get(penMemoryUsed)).toBe(0);
  });

  it('an import started during the check takes its reply instead of asking again', async () => {
    const c = pen();
    setPenInfo({ UsedMem: 1 });
    checkPenEmpty();
    await fetchOfflineData();
    expect(c.RequestOfflineNoteList).toHaveBeenCalledTimes(1);
    vi.mocked(openBookSelectionDialog).mockRejectedValue(new Error('cancelled'));
    PenHelper.messageCallback('mac', 6, [{ Section: 3, Owner: 1012, Note: 388 }]);
    expect(openBookSelectionDialog).toHaveBeenCalledTimes(1);
    expect(get(penNotebookCount)).toBe(1);
  });
});
