/** local-store getPage(): the page crosses as text and is parsed in the window; an older preload still works. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { writable } from 'svelte/store';

vi.mock('$stores/settings.js', () => ({ dataRoot: writable('C:/data') }));
const { getPage, listPages } = await import('$lib/storage/local-store.js');

const doc = { version: '2.0', strokes: [{ id: 's1', points: [[1.5, 2, 3, 4]] }] };
const api = (extra) => { window.storageAPI = { getPage: vi.fn(async () => ({ ok: true, result: doc })), ...extra }; };
const text = (result) => ({ getPageText: vi.fn(async () => ({ ok: true, result })) });

beforeEach(() => api({}));
afterEach(() => { delete window.storageAPI; });

describe('getPage', () => {
  it('parses the text it is given', async () => {
    api(text(JSON.stringify(doc)));
    expect(await getPage('388v2', '151b')).toEqual(doc);
    expect(window.storageAPI.getPageText).toHaveBeenCalledWith('C:/data', '388v2', '151b');
    expect(window.storageAPI.getPage).not.toHaveBeenCalled();
  });

  it('is null for no such page, and throws on a damaged or unreadable one', async () => {
    api(text(null));
    expect(await getPage('388', 1)).toBeNull();
    api(text('{"version": "2.'));
    await expect(getPage('388', 1)).rejects.toThrow();
    api({ getPageText: async () => ({ ok: false, error: 'EBUSY' }) });
    await expect(getPage('388', 1)).rejects.toThrow('EBUSY');
  });

  it('falls back to the object when the app was started before the update', async () => {
    expect(await getPage('388', 1)).toBe(doc);
  });
});

it('Rescan asks for every file again', async () => {
  const list = vi.fn(async () => ({ ok: true, result: [] }));
  api({ listPages: list });
  await listPages();
  await listPages({ fresh: true });
  expect(list.mock.calls.map((c) => c[1])).toEqual([{ fresh: false }, { fresh: true }]);
});
