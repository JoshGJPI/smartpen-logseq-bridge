import { describe, it, expect, vi, beforeEach } from 'vitest';
import { writable } from 'svelte/store';

vi.mock('$stores/transcript-reset.js', () => ({
  resetPageTranscript: vi.fn(),
  undoResetPageTranscript: vi.fn(),
  resetRefusalText: vi.fn(() => 'refused because'),
  isPageReset: vi.fn(() => true)
}));
vi.mock('$stores/transcription.js', () => {
  const { writable: w } = require('svelte/store');
  return { pageTranscriptions: w(new Map()), clearPageTranscription: vi.fn() };
});
vi.mock('$stores/strokes.js', () => {
  const { writable: w } = require('svelte/store');
  return { strokes: w([]) };
});
vi.mock('$stores/ui.js', () => ({ log: vi.fn() }));
vi.mock('$stores/toast.js', () => ({ showToast: vi.fn() }));
vi.mock('$stores/book-aliases.js', () => ({ pageNameNow: (b, p) => `JPI Dotted · P${p}` }));

import { retranscribePage, undoRetranscribe } from '$lib/viewer/retranscribe.js';
import { resetPageTranscript, undoResetPageTranscript, isPageReset } from '$stores/transcript-reset.js';
import { pageTranscriptions, clearPageTranscription } from '$stores/transcription.js';
import { strokes } from '$stores/strokes.js';
import { showToast } from '$stores/toast.js';

void writable;

describe('retranscribePage (v4.0.0, V4-17)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    strokes.set([{ pageInfo: { book: '388', page: 12 } }]);
    pageTranscriptions.set(new Map([['k1', { pageInfo: { book: '388', page: 12 } }], ['k2', { pageInfo: { book: '388', page: 13 } }]]));
  });

  it('resets, drops the page\'s pending transcription, and offers Undo in the toast', async () => {
    resetPageTranscript.mockResolvedValue(40);
    expect(await retranscribePage('388', '12')).toBe('reset');
    expect(clearPageTranscription).toHaveBeenCalledWith('k1');
    expect(clearPageTranscription).not.toHaveBeenCalledWith('k2');
    const t = showToast.mock.calls[0][0];
    expect(t.text).toMatch(/JPI Dotted · P12 is ready to re-transcribe/);
    expect(typeof t.undo).toBe('function');
    t.undo();
    expect(undoResetPageTranscript).toHaveBeenCalledWith('388', '12');
  });

  it('opens a page that is not on the canvas first; a cancelled open does nothing', async () => {
    strokes.set([]);
    const load = vi.fn(async () => 'cancelled');
    expect(await retranscribePage('388', '12', { record: { book: '388', page: 12 }, load })).toBe('cancelled');
    expect(resetPageTranscript).not.toHaveBeenCalled();
    load.mockResolvedValue('loaded');
    resetPageTranscript.mockResolvedValue(5);
    expect(await retranscribePage('388', '12', { record: { book: '388', page: 12 }, load })).toBe('reset');
  });

  it('a refusal or a page without ink shows why, with no Undo', async () => {
    resetPageTranscript.mockResolvedValue(-3);
    expect(await retranscribePage('388', '12b')).toBe('refused');
    expect(showToast.mock.calls[0][0]).toMatchObject({ text: 'refused because', kind: 'warning' });
    expect(showToast.mock.calls[0][0].undo).toBeUndefined();
    resetPageTranscript.mockResolvedValue(0);
    expect(await retranscribePage('388', '12')).toBe('empty');
  });

  it('undoRetranscribe does nothing once the page is no longer reset (saved since)', () => {
    isPageReset.mockReturnValue(false);
    expect(undoRetranscribe('388', '12')).toBe(false);
    expect(undoResetPageTranscript).not.toHaveBeenCalled();
  });
});
