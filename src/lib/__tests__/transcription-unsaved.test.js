import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get, writable } from 'svelte/store';

/**
 * v4.0.0 review fix: a pending MyScript run lights the amber dot, and throwing it away clears the dot
 * only when nothing else is unsaved.
 */
let tr, storage, pending, reset;

beforeEach(async () => {
  vi.resetModules();
  const unsavedChanges = writable(false);
  storage = {
    unsavedChanges,
    markUnsavedChanges: vi.fn(() => unsavedChanges.set(true)),
    clearUnsavedChanges: vi.fn(() => unsavedChanges.set(false)),
    unsavedMarkCount: () => 0,
    storageStatus: writable({ savedPages: new Set() })
  };
  pending = writable(false);
  vi.doMock('../../stores/storage.js', () => storage);
  vi.doMock('../../stores/pending-changes.js', () => ({ hasPendingChanges: pending }));
  tr = await import('../../stores/transcription.js');
  reset = await import('../../stores/transcript-reset.js');
});

const run = () => tr.setPageTranscription('S0/O0/B1/P2', { text: 'a', lines: [{ id: 'l', text: 'a' }] }, { book: '1', page: 2 }, 3);

describe('transcriptions and the unsaved flag', () => {
  it('a run and an edit of its lines mark the canvas unsaved', () => {
    run();
    expect(get(storage.unsavedChanges)).toBe(true);
    storage.unsavedChanges.set(false);
    tr.updatePageTranscriptionLines('S0/O0/B1/P2', [{ id: 'l', text: 'b' }]);
    expect(get(storage.unsavedChanges)).toBe(true);
    storage.markUnsavedChanges.mockClear();
    tr.updatePageTranscriptionLines('nope', []);
    expect(storage.markUnsavedChanges).not.toHaveBeenCalled();
  });

  it('discarding the only run clears the dot; a save-style clear does not', () => {
    run();
    tr.clearPageTranscription('S0/O0/B1/P2');
    expect(get(storage.unsavedChanges)).toBe(true);
    run();
    tr.discardPageTranscription('S0/O0/B1/P2');
    expect(get(storage.unsavedChanges)).toBe(false);
  });

  it('discarding keeps the dot while other unsaved work is left', () => {
    run();
    tr.setPageTranscription('S0/O0/B1/P3', { text: 'c', lines: [] }, { book: '1', page: 3 }, 1);
    tr.discardPageTranscription('S0/O0/B1/P2');
    expect(get(storage.unsavedChanges)).toBe(true);
    tr.discardPageTranscription('S0/O0/B1/P3');
    expect(get(storage.unsavedChanges)).toBe(false);
    run();
    pending.set(true);
    tr.discardPageTranscription('S0/O0/B1/P2');
    expect(get(storage.unsavedChanges)).toBe(true);
    pending.set(false);
    run();
    reset.resetPages.set(new Map([['1/9', {}]]));
    tr.discardPageTranscription('S0/O0/B1/P2');
    expect(get(storage.unsavedChanges)).toBe(true);
  });
});
