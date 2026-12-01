/**
 * The scan after a save (v4.0.2): lib/storage/scan.js patchScanRecords (pure) and
 * refreshScanPages, which reads only the written pages' records instead of every
 * page file, and falls back to the full scan when it can't patch.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const ls = vi.hoisted(() => ({ listPages: vi.fn(), listNamedPages: vi.fn(), getAliases: vi.fn(async () => ({})) }));
vi.mock('$lib/storage/local-store.js', async (orig) => ({ ...(await orig()), ...ls }));
vi.mock('$stores/orientation.js', () => ({ loadOrientations: vi.fn(async () => {}) }));
vi.mock('$stores/tags.js', async (orig) => ({ ...(await orig()), loadTags: vi.fn(async () => {}) }));
vi.mock('$stores/book-types.js', async (orig) => ({ ...(await orig()), loadBookTypes: vi.fn(async () => {}) }));
vi.mock('$stores/retimed.js', async (orig) => ({ ...(await orig()), loadRetimed: vi.fn(async () => {}) }));

import { get } from 'svelte/store';
import { patchScanRecords, refreshScanPages, metaToRecord } from '$lib/storage/scan.js';
import { savedPages, setSavedPages, clearSavedPages } from '$stores';
import { dataRoot, dataFolderReady } from '$stores/settings.js';

const rec = (book, page, suffix = '', extra = {}) => ({ book, page, pageId: `${page}${suffix}`, suffix, ...extra });
const keys = (rs) => rs.map((r) => `${r.book}/${r.pageId}`);
const meta = (book, page, extra = {}) => ({ book, page, pageId: String(page), suffix: '', strokeCount: 1, ...extra });

describe('patchScanRecords', () => {
  const base = [rec('388', 1), rec('388', 3), rec('388v2', 1), rec('3880', 1)];

  it('replaces a written page in place and leaves the others as the same objects', () => {
    const fresh = rec('388', 3, '', { strokeCount: 9 });
    const out = patchScanRecords(base, [fresh]);
    expect(keys(out)).toEqual(keys(base));
    expect(out[1]).toBe(fresh);
    expect(out[0]).toBe(base[0]);
    expect(out[3]).toBe(base[3]);
  });

  it('inserts a new page in the scan order (book key, page, suffix)', () => {
    const out = patchScanRecords(base, [rec('388', 2), rec('388', 3, 'b'), rec('388v3', 1), rec('390', 1)]);
    expect(keys(out)).toEqual(['388/1', '388/2', '388/3', '388/3b', '388v2/1', '388v3/1', '390/1', '3880/1']);
  });

  it('drops a page whose file is gone', () => {
    expect(keys(patchScanRecords(base, [], ['388v2/1']))).toEqual(['388/1', '388/3', '3880/1']);
  });

  it('works on an empty scan and never mutates its input', () => {
    expect(keys(patchScanRecords([], [rec('1', 1)]))).toEqual(['1/1']);
    const copy = [...base];
    patchScanRecords(base, [rec('388', 2)], ['388/1']);
    expect(base).toEqual(copy);
  });
});

describe('refreshScanPages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dataRoot.set('C:/data');
    dataFolderReady.set(true);
    setSavedPages([metaToRecord(meta('388', 1)), metaToRecord(meta('388', 2))]);
  });

  it('reads only the written pages and patches their records', async () => {
    ls.listNamedPages.mockResolvedValue({ pages: [meta('388', 2, { strokeCount: 50 }), meta('390', 1)], missing: ['388/1'], failed: [] });
    expect(await refreshScanPages([{ book: '388', page: 2 }, { book: '390', pageId: '1' }, { book: '388', page: 1 }])).toBe(true);
    expect(ls.listPages).not.toHaveBeenCalled();
    expect(ls.listNamedPages).toHaveBeenCalledWith([{ book: '388', page: 2 }, { book: '390', pageId: '1' }, { book: '388', page: 1 }]);
    const pages = get(savedPages);
    expect(keys(pages)).toEqual(['388/2', '390/1']);
    expect(pages[0].strokeCount).toBe(50);
  });

  it('a page that could not be read keeps its record', async () => {
    ls.listNamedPages.mockResolvedValue({ pages: [], missing: [], failed: ['388/1'] });
    await refreshScanPages([{ book: '388', page: 1 }]);
    expect(keys(get(savedPages))).toEqual(['388/1', '388/2']);
  });

  it('no page list, or no scan yet, is the full scan', async () => {
    ls.listPages.mockResolvedValue([meta('5', 1)]);
    await refreshScanPages([]);
    expect(ls.listPages).toHaveBeenCalledTimes(1);
    expect(keys(get(savedPages))).toEqual(['5/1']);

    clearSavedPages();
    await refreshScanPages([{ book: '5', page: 1 }]);
    expect(ls.listPages).toHaveBeenCalledTimes(2);
    expect(ls.listNamedPages).not.toHaveBeenCalled();
  });

  it('falls back to the full scan when the page read fails', async () => {
    ls.listNamedPages.mockRejectedValue(new Error('IPC gone'));
    ls.listPages.mockResolvedValue([meta('7', 1)]);
    expect(await refreshScanPages([{ book: '388', page: 1 }])).toBe(true);
    expect(keys(get(savedPages))).toEqual(['7/1']);
  });

  it('does nothing without a ready data folder', async () => {
    dataFolderReady.set(false);
    expect(await refreshScanPages([{ book: '388', page: 1 }])).toBe(false);
    expect(ls.listNamedPages).not.toHaveBeenCalled();
  });
});
