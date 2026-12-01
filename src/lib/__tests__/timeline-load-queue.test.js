/**
 * stores/timeline.js loadTimeline (v4.0.2): one pass at a time, and a call made
 * during a pass is never dropped: calls made meanwhile merge into ONE next pass,
 * which they all wait for. A save's refresh asks for its pages only.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls = [];
let release = [];
vi.mock('$lib/storage/local-store.js', () => ({
  getTimelineIndex: vi.fn((opts) => {
    calls.push(opts);
    return new Promise((r) => release.push(() => r({ pages: {} })));
  })
}));

import { loadTimeline } from '../../stores/timeline.js';
import { dataRoot, dataFolderReady } from '../../stores/settings.js';

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  calls.length = 0;
  release = [];
  dataRoot.set('C:/data');
  dataFolderReady.set(true);
});

describe('loadTimeline queue', () => {
  it('a page refresh asks main for those pages only', async () => {
    const p = loadTimeline({ silent: true, pages: [{ book: '388', page: 26 }] });
    release.shift()();
    expect(await p).toBe(true);
    expect(calls).toEqual([{ pages: [{ book: '388', pageId: '26' }] }]);
  });

  it('calls during a pass merge into one next pass that they all wait for', async () => {
    const first = loadTimeline({ silent: true });
    const a = loadTimeline({ silent: true, pages: [{ book: '1', page: 1 }] });
    const b = loadTimeline({ silent: true, pages: [{ book: '1', page: 2 }] });
    expect(calls).toEqual([{ force: false }]);

    release.shift()();
    expect(await first).toBe(true);
    await flush();
    expect(calls[1]).toEqual({ pages: [{ book: '1', pageId: '1' }, { book: '1', pageId: '2' }] });

    let settled = false;
    Promise.all([a, b]).then(() => { settled = true; });
    await flush();
    expect(settled).toBe(false);
    release.shift()();
    expect(await Promise.all([a, b])).toEqual([true, true]);
    expect(calls).toHaveLength(2);
  });

  it('a full pass asked meanwhile covers the page lists', async () => {
    const first = loadTimeline({ silent: true, pages: [{ book: '1', page: 1 }] });
    const a = loadTimeline({ silent: true, pages: [{ book: '1', page: 2 }] });
    const b = loadTimeline({ force: true, silent: true });
    release.shift()();
    await first;
    await flush();
    release.shift()();
    await Promise.all([a, b]);
    expect(calls[1]).toEqual({ force: true });
  });
});
