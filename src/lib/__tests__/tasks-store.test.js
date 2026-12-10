/**
 * Tests for stores/tasks.js: rows derived from the scan records, page tags
 * and capture dates; the optimistic change, its rollback on a failed write,
 * Undo, per-page ordering, and the unsaved-draft refusal. The write path
 * (lib/viewer/task-state.js) runs for real against a mocked local-store.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';

vi.mock('$lib/storage/local-store.js', () => ({
  getPage: vi.fn(),
  savePage: vi.fn(),
  getTags: vi.fn(),
  patchTags: vi.fn()
}));

import { getPage, savePage } from '$lib/storage/local-store.js';
import { savedPages, markViewerDirtyPage, clearAllViewerDirty } from '$stores';
import { pageTags } from '$stores/tags.js';
import { timelineIndex } from '$stores/timeline.js';
import { logMessages } from '$stores/ui.js';
import { toast, undoToast } from '$stores/toast.js';
import { bookTypes, bookTypeFilter } from '$stores/book-types.js';
import {
  taskRows, taskCountsStore, openTaskCount, taskOverrides, taskUndo, changeTask, toggleTask,
  undoTaskChange, undoTaskBatch, taskUndoBatch, clearTasks, setTaskGroupBy, taskGroupBy, toggleTaskState, resetTaskStates, taskStatesShown,
  visibleTaskRows, shownTaskGroups, showAllTaskNotebooks, filterTaskNotebooks, taskTypeFilter
} from '$stores/tasks.js';

const lastLog = () => get(logMessages)[0] || {};

/** A tiny on-disk library the mocked local-store serves. */
let disk;

function doc(lines) {
  return {
    version: '2.0',
    pageInfo: { section: 3, owner: 1012, book: 3017, page: 142 },
    metadata: { lastUpdated: 'old', totalStrokes: 0, bounds: {} },
    transcript: { lastTranscribed: 'T0', lines },
    strokes: []
  };
}
const ln = (id, checked, extra = {}) => ({ id, text: `task ${id}`, indentLevel: 1, parentId: 'h', checked, yBounds: null, ...extra });

function summary(lines) {
  return lines.filter((l) => l.checked !== null).map((l) => ({
    id: l.id, text: l.text, checked: l.checked, marker: l.marker || null, parentText: 'Meeting'
  }));
}

beforeEach(() => {
  const p142 = [{ id: 'h', text: 'Meeting', indentLevel: 0, parentId: null, checked: null, yBounds: null }, ln('a', false), ln('b', true)];
  const p170 = [ln('c', false, { marker: 'WAITING' })];
  disk = { '3017/142': doc(p142), '3017/170': doc(p170) };
  vi.mocked(getPage).mockReset();
  vi.mocked(getPage).mockImplementation(async (book, pageId) => structuredClone(disk[`${book}/${pageId}`] || null));
  vi.mocked(savePage).mockReset();
  vi.mocked(savePage).mockImplementation(async (book, pageId, d) => { disk[`${book}/${pageId}`] = d; return { success: true }; });
  clearAllViewerDirty();
  clearTasks();
  bookTypes.set({});
  bookTypeFilter.set(null);
  filterTaskNotebooks();
  pageTags.set({ '3017/142': ['P2026-141'] });
  timelineIndex.set({ pages: { '3017/142': { book: '3017', page: 142, pageId: '142', days: { '2026-10-14': 20 } } } });
  savedPages.set([
    { book: '3017', page: 142, pageId: '142', tasks: summary(p142) },
    { book: '3017', page: 170, pageId: '170', tasks: summary(p170) },
    { book: '3017', page: 171, pageId: '171', tasks: [] }
  ]);
});

const stateOf = (lineId) => get(taskRows).find((r) => r.lineId === lineId)?.state;

describe('notebook type filter (v4.13.0)', () => {
  function twoNotebooks() {
    savedPages.update((list) => [...list, { book: '388', page: 5, pageId: '5', tasks: [{ id: 'p', text: 'task p', checked: false, marker: null, parentText: '' }] }]);
    bookTypes.set({ '3017': 'Work', '388': 'Personal' });
  }
  it('Work only leaves Personal tasks out of the list, the counts and the badge', () => {
    twoNotebooks();
    expect(get(openTaskCount)).toBe(3);
    bookTypeFilter.set('Work');
    expect(get(visibleTaskRows).map((r) => r.lineId)).toEqual(['a', 'b', 'c']);
    expect(get(taskCountsStore)).toEqual({ open: 1, waiting: 1, done: 1, cancelled: 0, all: 3 });
    expect(get(openTaskCount)).toBe(2);
    expect(get(shownTaskGroups).flatMap((g) => g.rows).some((r) => r.lineId === 'p')).toBe(false);
    expect(get(taskRows)).toHaveLength(4);   // lookups still see every task
  });
  it('Show all tasks lifts the filter for tasks only, and lapses when the filter changes', () => {
    twoNotebooks();
    bookTypeFilter.set('Work');
    showAllTaskNotebooks();
    expect(get(taskTypeFilter)).toBe(null);
    expect(get(visibleTaskRows)).toHaveLength(4);
    expect(get(bookTypeFilter)).toBe('Work');
    bookTypeFilter.set('Personal');
    expect(get(visibleTaskRows).map((r) => r.lineId)).toEqual(['p']);
    bookTypeFilter.set('Work');
    showAllTaskNotebooks();
    filterTaskNotebooks();
    expect(get(visibleTaskRows)).toHaveLength(3);
  });
});

describe('derived rows', () => {
  it('one row per task with project tag and date written', () => {
    const rows = get(taskRows);
    expect(rows.map((r) => [r.lineId, r.state])).toEqual([['a', 'todo'], ['b', 'done'], ['c', 'waiting']]);
    expect(rows[0]).toMatchObject({ project: 'P2026-141', day: '2026-10-14', parentText: 'Meeting' });
    expect(rows[2]).toMatchObject({ project: null, day: null });
    expect(get(taskCountsStore)).toEqual({ open: 1, waiting: 1, done: 1, cancelled: 0, all: 3 });
    expect(get(openTaskCount)).toBe(2);   // TODO + WAITING (v3.31.0, V4-12)
  });

  it('follows a tag change without touching any page', () => {
    pageTags.set({ '3017/170': ['2327-018'] });
    expect(get(taskRows).find((r) => r.lineId === 'c').project).toBe('2327-018');
    expect(getPage).not.toHaveBeenCalled();
  });

  it('filter and grouping choices', () => {
    expect(get(taskStatesShown)).toEqual(['todo', 'waiting']);
    toggleTaskState('done');
    expect(get(taskStatesShown)).toEqual(['todo', 'waiting', 'done']);
    toggleTaskState('todo');
    expect(get(taskStatesShown)).toEqual(['waiting', 'done']);
    toggleTaskState('nonsense');
    expect(get(taskStatesShown)).toEqual(['waiting', 'done']);
    resetTaskStates();
    expect(get(taskStatesShown)).toEqual(['todo', 'waiting']);
    setTaskGroupBy('book');
    expect(get(taskGroupBy)).toBe('book');
    setTaskGroupBy('nonsense');
    expect(get(taskGroupBy)).toBe('project');
  });
});

describe('changeTask', () => {
  it('shows at once, writes the page, then reads from the scan record', async () => {
    const pending = changeTask('3017', '142', 'a', 'done');
    expect(stateOf('a')).toBe('done');
    expect(get(taskOverrides).size).toBe(1);
    expect(await pending).toBe(true);
    expect(get(taskOverrides).size).toBe(0);
    expect(stateOf('a')).toBe('done');
    expect(disk['3017/142'].transcript.lines[1].checked).toBe(true);
    expect(disk['3017/142'].transcript.lastTranscribed).toBe('T0');
    expect(get(taskUndo)).toMatchObject({ prev: 'todo', state: 'done', label: 'Marked DONE · B3017 · P142' });
  });

  it('rolls back that task on a failed write and says why', async () => {
    vi.mocked(savePage).mockRejectedValueOnce(new Error('disk full'));
    const pending = changeTask('3017', '142', 'a', 'waiting');
    expect(stateOf('a')).toBe('waiting');
    expect(await pending).toBe(false);
    expect(stateOf('a')).toBe('todo');
    expect(get(taskUndo)).toBeNull();
    expect(lastLog()).toMatchObject({ level: 'error' });
    expect(lastLog().message).toMatch(/disk full/);
  });

  it('shows the change in the shared toast, whose Undo puts it back (V4-15)', async () => {
    await changeTask('3017', '142', 'a', 'done');
    expect(get(toast)).toMatchObject({ text: 'Marked DONE · B3017 · P142', kind: 'success' });
    expect(typeof get(toast).undo).toBe('function');
    expect(await undoToast()).toBe(true);
    expect(stateOf('a')).toBe('todo');
    expect(get(toast)).toBeNull();
  });

  it('a failed write replaces its toast with an error and Retry', async () => {
    vi.mocked(savePage).mockRejectedValueOnce(new Error('disk full'));
    await changeTask('3017', '142', 'a', 'waiting');
    const t = get(toast);
    expect(t.kind).toBe('error');
    expect(t.text).toMatch(/Couldn't change the task on B3017 · P142: disk full/);
    expect(t.undo).toBeNull();
    expect(t.actions.map((a) => a.label)).toEqual(['Retry']);
    await t.actions[0].run();
    expect(stateOf('a')).toBe('waiting');
  });

  it('a failure on one page leaves a change on another page alone', async () => {
    vi.mocked(savePage).mockImplementation(async (book, pageId, d) => {
      if (pageId === '170') throw new Error('locked');
      disk[`${book}/${pageId}`] = d;
      return { success: true };
    });
    const a = changeTask('3017', '142', 'a', 'done');
    const c = changeTask('3017', '170', 'c', 'done');
    expect(await Promise.all([a, c])).toEqual([true, false]);
    expect(stateOf('a')).toBe('done');
    expect(stateOf('c')).toBe('waiting');
  });

  it('refuses while the page has an unsaved draft, without showing a change', async () => {
    markViewerDirtyPage('3017:142');
    expect(await changeTask('3017', '142', 'a', 'done')).toBe(false);
    expect(stateOf('a')).toBe('todo');
    expect(savePage).not.toHaveBeenCalled();
    expect(lastLog().message).toMatch(/unsaved transcript edits/);
  });

  it('a line removed since the scan is an error, not a write', async () => {
    disk['3017/142'].transcript.lines.splice(1, 1);
    expect(await changeTask('3017', '142', 'a', 'done')).toBe(false);
    expect(stateOf('a')).toBe('todo');
    expect(savePage).not.toHaveBeenCalled();
  });

  it('quick toggles on one page are written in order, last one wins', async () => {
    const first = toggleTask('3017', '142', 'a');   // → done
    const second = toggleTask('3017', '142', 'a');  // → todo
    expect(stateOf('a')).toBe('todo');
    await Promise.all([first, second]);
    expect(stateOf('a')).toBe('todo');
    expect(disk['3017/142'].transcript.lines[1].checked).toBe(false);
  });

  it('toggle: WAITING goes to DONE, DONE back to TODO', async () => {
    await toggleTask('3017', '170', 'c');
    expect(stateOf('c')).toBe('done');
    expect(disk['3017/170'].transcript.lines[0]).not.toHaveProperty('marker');
    await toggleTask('3017', '142', 'b');
    expect(stateOf('b')).toBe('todo');
  });

  it('a line the scan does not list yet uses the state the caller shows', async () => {
    savedPages.update((pages) => pages.map((p) => ({ ...p, tasks: [] })));
    expect(await toggleTask('3017', '142', 'a', { from: 'todo' })).toBe(true);
    expect(disk['3017/142'].transcript.lines[1].checked).toBe(true);
  });
});

describe('undoTaskChange', () => {
  it('puts the last change back, once', async () => {
    await changeTask('3017', '170', 'c', 'done');
    expect(await undoTaskChange()).toBe(true);
    expect(stateOf('c')).toBe('waiting');
    expect(disk['3017/170'].transcript.lines[0]).toMatchObject({ checked: false, marker: 'WAITING' });
    expect(get(taskUndo)).toBeNull();
    expect(await undoTaskChange()).toBe(false);
  });

  it('a draft on the page refuses the undo but keeps it for later', async () => {
    await changeTask('3017', '170', 'c', 'done');
    const pending = get(taskUndo);
    markViewerDirtyPage('3017:170');
    expect(await undoTaskChange()).toBe(false);
    expect(get(taskUndo)).toBe(pending);
    expect(lastLog().message).toMatch(/unsaved transcript edits/);
    expect(disk['3017/170'].transcript.lines[0]).toMatchObject({ checked: true });
    clearAllViewerDirty();
    expect(await undoTaskChange()).toBe(true);
    expect(disk['3017/170'].transcript.lines[0]).toMatchObject({ checked: false, marker: 'WAITING' });
  });

  it('Not a task removes the row at once, and Undo brings the task back', async () => {
    expect(await changeTask('3017', '170', 'c', 'none')).toBe(true);
    expect(stateOf('c')).toBeUndefined();
    expect(disk['3017/170'].transcript.lines[0].checked).toBeNull();
    expect(disk['3017/170'].transcript.lines[0]).not.toHaveProperty('marker');
    expect(get(taskUndo)).toMatchObject({ prev: 'waiting', state: 'none', label: 'Not a task · B3017 · P170' });
    expect(await undoTaskChange()).toBe(true);
    expect(stateOf('c')).toBe('waiting');
    expect(disk['3017/170'].transcript.lines[0]).toMatchObject({ checked: false, marker: 'WAITING' });
  });

  it('Make task turns a plain line into a TODO, listed at once after the write, and Undo makes it plain again', async () => {
    // The header 'h' on 3017/142 is a plain line.
    expect(await changeTask('3017', '142', 'h', 'todo', { from: 'none' })).toBe(false); // refused without allowPlain
    expect(disk['3017/142'].transcript.lines[0].checked).toBeNull();
    expect(await changeTask('3017', '142', 'h', 'todo', { from: 'none', allowPlain: true })).toBe(true);
    expect(disk['3017/142'].transcript.lines[0].checked).toBe(false);
    expect(stateOf('h')).toBe('todo');
    expect(get(taskUndo)).toMatchObject({ prev: 'none', state: 'todo', label: 'Made a task · B3017 · P142' });
    expect(await undoTaskChange()).toBe(true);
    expect(disk['3017/142'].transcript.lines[0].checked).toBeNull();
    expect(stateOf('h')).toBeUndefined();
  });

  it('only the latest change is undoable', async () => {
    await changeTask('3017', '142', 'a', 'done');
    await changeTask('3017', '142', 'b', 'todo');
    await undoTaskChange();
    expect(stateOf('a')).toBe('done');
    expect(stateOf('b')).toBe('done');
  });
});

describe('Undo N: several ticks under one toast (deferred past Wave 3)', () => {
  it('collects changes made while the toast is up and takes them all back, newest first', async () => {
    clearTasks();
    await changeTask('3017', '142', 'a', 'done');
    await changeTask('3017', '142', 'b', 'todo');
    expect(get(taskUndoBatch)).toHaveLength(2);
    expect(get(toast).text).toMatch(/· 2 changes$/);
    expect(get(toast).actions.map((a) => a.label)).toEqual(['Undo 2']);
    expect(await undoTaskBatch()).toBe(2);
    expect(stateOf('a')).toBe('todo');
    expect(stateOf('b')).toBe('done');
    expect(get(taskUndoBatch)).toEqual([]);
  });

  it('starts a new run once the toast has gone, and Ctrl Z still takes back only the last', async () => {
    clearTasks();
    await changeTask('3017', '142', 'a', 'done');
    toast.set(null);
    await changeTask('3017', '142', 'b', 'todo');
    expect(get(taskUndoBatch)).toHaveLength(1);
    expect(get(toast).actions).toEqual([]);
    expect(await undoToast()).toBe(true);
    expect(stateOf('b')).toBe('done');
    expect(stateOf('a')).toBe('done');
  });

  it('skips a change whose task was changed again since', async () => {
    clearTasks();
    await changeTask('3017', '142', 'a', 'done');
    await changeTask('3017', '142', 'b', 'todo');
    await changeTask('3017', '142', 'a', 'waiting', { undoable: false });
    expect(await undoTaskBatch()).toBe(1);
    expect(stateOf('a')).toBe('waiting');
    expect(stateOf('b')).toBe('done');
  });
});

