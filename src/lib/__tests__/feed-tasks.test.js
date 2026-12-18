/**
 * feed-tasks.test.js: the open tasks of a Timeline entry (lib/feed-tasks.js) and which lists are open
 * (stores/feed-tasks.js). The write path runs for real against a mocked local-store.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';

vi.mock('$lib/storage/local-store.js', () => ({ getPage: vi.fn(), savePage: vi.fn(), getTags: vi.fn(), patchTags: vi.fn() }));

import { getPage, savePage } from '$lib/storage/local-store.js';
import { savedPages, markViewerDirtyPage, clearAllViewerDirty } from '$stores';
import { toast } from '$stores/toast.js';
import { changeTask, toggleTask, undoTaskChange, clearTasks, openTaskCount } from '$stores/tasks.js';
import { pageTaskRows, openTaskLists, toggleTaskList, noteTaskList, clearTaskLists } from '$stores/feed-tasks.js';
import { sittingTaskRows, taskRowsByPage, entryTasks, withOpenSeen, entryKey, withLiveTasks } from '$lib/feed-tasks.js';
import { buildTaskSummary } from '$lib/tasks.js';

const row = (id, state, order = 0, page = '7') => ({ key: `901/${page}#${id}`, book: '901', pageId: page, lineId: id, state, order });

describe('taskRowsByPage', () => {
  it('lists each page in line order; a scanned page with no task is empty, an unscanned one is missing', () => {
    const m = taskRowsByPage([{ book: '901', page: 7 }, { book: '901v2', pageId: '8b' }], [row('b', 'todo', 2), row('a', 'done', 1)]);
    expect(m.get('901/7').map((r) => r.lineId)).toEqual(['a', 'b']);
    expect(m.get('901v2/8b')).toEqual([]);
    expect(m.get('901/9')).toBeUndefined();
    expect(taskRowsByPage(null, null).size).toBe(0);
  });
});

describe('entryTasks', () => {
  const rows = [row('a', 'todo'), row('b', 'waiting', 1), row('c', 'done', 2), row('d', 'cancelled', 3)];

  it('counts TODO and WAITING, and opens to exactly those', () => {
    expect(entryTasks(rows, null)).toEqual({ open: 2, expanded: false, rows: [] });
    const t = entryTasks(rows, withOpenSeen(null, rows));
    expect(t.rows.map((r) => r.lineId)).toEqual(['a', 'b']);
    expect(t.rows).toHaveLength(t.open);
  });

  it('keeps a row completed while the list is open, in its place', () => {
    const seen = withOpenSeen(null, rows);
    const after = [{ ...rows[0], state: 'done' }, { ...rows[1], state: 'cancelled' }, ...rows.slice(2)];
    const t = entryTasks(after, withOpenSeen(seen, after));
    expect(t.open).toBe(0);
    expect(t.rows.map((r) => [r.lineId, r.state])).toEqual([['a', 'done'], ['b', 'cancelled']]);
  });

  it('a page with no rows', () => {
    expect(entryTasks(undefined, null)).toEqual({ open: 0, expanded: false, rows: [] });
    expect(entryTasks(undefined, new Set())).toEqual({ open: 0, expanded: true, rows: [] });
  });
});

describe('withOpenSeen', () => {
  it('adds rows that opened since, else gives the same set back', () => {
    const seen = withOpenSeen(null, [row('a', 'todo')]);
    expect(withOpenSeen(seen, [row('a', 'done')])).toBe(seen);
    expect([...withOpenSeen(seen, [row('b', 'waiting')])]).toEqual(['901/7#a', '901/7#b']);
    expect(withOpenSeen(null, []).size).toBe(0);
  });
});

describe('withLiveTasks', () => {
  const lines = [{ id: 'h', task: null }, { id: 'a', task: 'todo' }, { id: 's', task: null, sketch: true }];

  it('takes the state now, and leaves the lines alone when nothing differs', () => {
    expect(withLiveTasks(lines, [row('a', 'todo')])).toBe(lines);
    expect(withLiveTasks(lines, [row('a', 'done')]).map((l) => l.task)).toEqual([null, 'done', null]);
    expect(withLiveTasks(lines, []).map((l) => l.task)).toEqual([null, null, null]); // Not a task since
  });

  it('a page not scanned yet keeps what it said', () => {
    expect(withLiveTasks(lines, undefined)).toBe(lines);
  });
});

describe('sittingTaskRows', () => {
  const rows = ['a', 'b', 'c'].map((id) => ({ key: id, lineId: id }));
  const ink = (...ids) => ids.map((lineId) => ({ lineId }));
  const page = [...ink('a', 'a', 'b'), { lineId: null }];

  it('keeps only the tasks written in this sitting, and those with no ink anywhere', () => {
    expect(sittingTaskRows(rows, { trusted: true, sitting: new Set(ink('a')), page }).map((r) => r.key)).toEqual(['a', 'c']);
    expect(sittingTaskRows(rows, { trusted: true, sitting: ink('b', 'a'), page }).map((r) => r.key)).toEqual(['a', 'b', 'c']);
  });

  it('is the whole page when the links cannot be trusted or say nothing', () => {
    expect(sittingTaskRows(rows, { trusted: false, sitting: ink('a'), page })).toBe(rows);
    expect(sittingTaskRows(rows, { trusted: true, sitting: [{ lineId: null }], page })).toBe(rows);
    expect(sittingTaskRows(rows, { trusted: true, sitting: ink('a'), page: null })).toBe(rows);
    expect(sittingTaskRows(undefined, { trusted: true, sitting: ink('a'), page })).toBeUndefined();
  });
});

describe('the lists on the Timeline', () => {
  const lines = [
    { id: 'h', text: 'Site visit', indentLevel: 0, parentId: null, checked: null },
    { id: 'a', text: 'Send sketch', indentLevel: 1, parentId: 'h', checked: false },
    { id: 'b', text: 'Hear from the yard', indentLevel: 1, parentId: 'h', checked: false, marker: 'WAITING' }
  ];
  let disk;
  const key = entryKey({ book: '901', pageId: '7', firstStart: 1000 });
  const rows = () => get(pageTaskRows).get('901/7');
  const shown = () => {
    noteTaskList(key, rows());
    return entryTasks(rows(), get(openTaskLists).get(key));
  };

  beforeEach(() => {
    disk = { version: '2.0', pageInfo: { book: 901, page: 7 }, metadata: { lastUpdated: 'old' }, transcript: { lastTranscribed: 'T0', lines }, strokes: [] };
    vi.mocked(getPage).mockReset().mockImplementation(async () => structuredClone(disk));
    vi.mocked(savePage).mockReset().mockImplementation(async (b, p, d) => { disk = d; return { success: true }; });
    clearAllViewerDirty();
    clearTasks();
    clearTaskLists();
    savedPages.set([{ book: '901', page: 7, pageId: '7', transcriptionText: 'Site visit\n  Send sketch\n  Hear from the yard', tasks: buildTaskSummary(lines) }]);
  });

  it('ticking here changes the row, the count and the badge together, and Undo puts WAITING back', async () => {
    toggleTaskList(key, rows());
    expect(shown()).toMatchObject({ open: 2, expanded: true });
    const wrote = toggleTask('901', '7', 'b');
    expect(shown()).toMatchObject({ open: 1 }); // shown before the write lands
    await wrote;
    expect(shown().rows.map((r) => r.state)).toEqual(['todo', 'done']);
    expect(get(openTaskCount)).toBe(1);
    expect(disk.transcript.lastTranscribed).toBe('T0');
    await undoTaskChange();
    expect(shown().rows.map((r) => r.state)).toEqual(['todo', 'waiting']);
  });

  it('a list with nothing new announces nothing, or two open lists would wake each other forever', () => {
    toggleTaskList(key, rows());
    toggleTaskList('901/7@9000', rows());
    let told = 0;
    const stop = openTaskLists.subscribe(() => { told++; });
    noteTaskList(key, rows());
    noteTaskList('901/7@9000', rows());
    noteTaskList('not open', rows());
    expect(told).toBe(1); // the subscription's own first call
    stop();
  });

  it('closing the list forgets what was completed', async () => {
    toggleTaskList(key, rows());
    await changeTask('901', '7', 'a', 'done');
    expect(shown().rows).toHaveLength(2);
    toggleTaskList(key, rows());
    expect(shown()).toEqual({ open: 1, expanded: false, rows: [] });
    toggleTaskList(key, rows());
    expect(shown().rows.map((r) => r.lineId)).toEqual(['b']);
  });

  it('a page with an unsaved transcript draft is refused, and says why', async () => {
    toggleTaskList(key, rows());
    markViewerDirtyPage('901:7');
    expect(await toggleTask('901', '7', 'a')).toBe(false);
    expect(savePage).not.toHaveBeenCalled();
    expect(shown().open).toBe(2);
    expect(get(toast).text).toContain('unsaved transcript edits');
  });
});
