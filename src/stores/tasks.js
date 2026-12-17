/**
 * Tasks Store — every task line in the library, and changing one (v3.4.0).
 *
 * `taskRows` is derived from what is already in memory: the scan records'
 * `tasks` summaries, the page tags (for the project) and the capture-date
 * index (for the date written). Nothing here reads a page.
 *
 * A change is optimistic, like a tag change (stores/tags.js): the new state
 * shows at once (`taskOverrides`), the write goes through
 * lib/viewer/task-state.js setTaskState() (one line of one PageDoc), and a
 * failed write rolls back that one task, only if nothing has changed it
 * since, and says why in the Activity Log and in the shared toast (v4.0.0,
 * V4-15, with Retry). Writes to the same page run one at a time. The last
 * change can be undone (`taskUndo`, the shared toast's Undo or Ctrl Z) until
 * the next change. Session-only.
 */

import { writable, derived, get } from 'svelte/store';
import { savedPages } from './saved-pages.js';
import { pageTags, tagInfo, tagBlocks } from './tags.js';
import { scopeLines } from './tag-scope.js';
import { refsByPage } from './date-refs.js';
import { bookAliases, pageNameNow } from './book-aliases.js';
import { formatBookName } from '$utils/formatting.js';
import { libraryPageDates } from './library.js';
import { timelineIndex } from './timeline.js';
import { bookTypes, bookTypeFilter } from './book-types.js';
import { inTypeFilter, effectiveTypeFilter } from '$lib/book-types.js';
import { isViewerPageDirty, openPageInLibrary, focusReaderLineId } from './viewer.js';
import { log } from './ui.js';
import { showToast, dismissToast, toast as toastStore } from './toast.js';
import {
  buildTaskRows, taskCounts, taskKey, parseTaskGroup, isLineState, toggledState, TASK_GROUP_KEY, parseTaskSort, TASK_SORT_KEY,
  DEFAULT_SHOWN_STATES, toggleShownState, rowsInStates, searchTaskRows, groupTaskRows, openTasks, nextTaskBatch, taskBatchText
} from '$lib/tasks.js';
import { withWrittenDays, rowsOnDays } from '$lib/task-strip.js';
import { setTaskState, taskChangeLabel } from '$lib/viewer/task-state.js';
import { readString, write } from '$lib/safe-storage.js';
import { debug } from '$lib/debug.js';

/** taskKey → the state the app has set but the scan record may not show yet. */
export const taskOverrides = writable(new Map());

/**
 * One row per task (lib/tasks.js buildTaskRows), unfiltered and unsorted.
 * v3.23.0: each row's `people` from block scope (tag info, hand corrections,
 * and lines read only for pages with corrections: stores/tag-scope.js).
 * v4.1.0: each row's `when` from the dates written in its line (stores/date-refs.js).
 * Field Book: on a page written over several days, `day` and `lastDay` are the task's own day where the index knows it
 * (lib/task-strip.js withWrittenDays), so the strip, the date shown, Date written groups and the order agree.
 */
export const taskRows = derived(
  [savedPages, pageTags, libraryPageDates, taskOverrides, tagInfo, tagBlocks, scopeLines, refsByPage, timelineIndex],
  ([$pages, $tags, $dates, $over, $info, $blocks, $lines, $refs, $index]) =>
    withWrittenDays(
      buildTaskRows($pages, { tags: $tags, dates: $dates, overrides: $over, info: $info, blocks: $blocks, scopeLines: $lines, dateRefs: $refs }),
      $pages, $index && $index.pages)
);

/**
 * "Show all tasks" (v4.13.0): the notebook type filter this was clicked under, or null. Session-only;
 * it lapses when the filter changes (lib/book-types.js effectiveTypeFilter).
 */
export const tasksShownAllFor = writable(null);

/** Show every notebook's tasks while the current type filter stands (the Tasks view's notice). */
export function showAllTaskNotebooks() {
  tasksShownAllFor.set(get(bookTypeFilter));
}

/** Back to the type filter's notebooks only. */
export function filterTaskNotebooks() {
  tasksShownAllFor.set(null);
}

/** The type filter the task lists apply: the notebook filter, unless Show all tasks is on. */
export const taskTypeFilter = derived([bookTypeFilter, tasksShownAllFor], ([$f, $all]) => effectiveTypeFilter($f, $all));

/**
 * The rows the Tasks view, its chips, the header badge and the Library card show (v4.13.0): only the
 * notebooks the type filter keeps, like every other list (lib/book-types.js inTypeFilter). `taskRows`
 * stays whole for lookups (currentTaskState) and the tag pages, which filter it themselves.
 */
export const visibleTaskRows = derived([taskRows, taskTypeFilter, bookTypes], ([$rows, $f, $types]) => inTypeFilter($rows, $f, $types));

/** `{ open, waiting, done, cancelled, all }`, of the visible rows. */
export const taskCountsStore = derived(visibleTaskRows, ($rows) => taskCounts($rows));

/** The header badge: open tasks, TODO + WAITING (v3.31.0, V4-12: "open" means both everywhere). */
export const openTaskCount = derived(taskCountsStore, ($c) => openTasks($c));

/**
 * The task states shown, by the chips in the Tasks view and on a tag's page
 * (v3.12.0; was one filter at a time): each chip turns its state on or off.
 * Shared by both views. Session-only.
 */
export const taskStatesShown = writable([...DEFAULT_SHOWN_STATES]);

/** Turn one state ('todo' | 'waiting' | 'done' | 'cancelled') on or off. */
export function toggleTaskState(state) {
  taskStatesShown.update((s) => toggleShownState(s, state));
}

/** Back to Open + Waiting (the chips' Reset link, v3.14.0; replaced the All chip). */
export function resetTaskStates() {
  taskStatesShown.set([...DEFAULT_SHOWN_STATES]);
}

/** The Tasks view's find box (session-only; shared with the left panel's group list, v3.14.0). */
export const taskQuery = writable('');

/** The days picked on the Tasks view's strip, `{ from, to }` (inclusive), or null for every day. Session-only. */
export const taskDays = writable(null);

/** Group by 'project' | 'person' | 'date' | 'book' | 'none' (one list). A per-viewer convenience. */
export const taskGroupBy = writable(parseTaskGroup(readString(TASK_GROUP_KEY)));

export function setTaskGroupBy(id) {
  const next = parseTaskGroup(id);
  write(TASK_GROUP_KEY, next);
  taskGroupBy.set(next);
}

/** The order inside each group: 'written' (newest first) | 'oldest' | 'when' (v4.1.0). A per-viewer convenience. */
export const taskSort = writable(parseTaskSort(readString(TASK_SORT_KEY)));

export function setTaskSort(id) {
  const next = parseTaskSort(id);
  write(TASK_SORT_KEY, next);
  taskSort.set(next);
}

/** The last change, for Undo: `{ label, book, pageId, lineId, prev, state }` or null. */
export const taskUndo = writable(null);

/**
 * The changes made while one toast stayed up (deferred past Wave 3: "Undo 3" for several ticks on the
 * Person page or in Tasks). The toast's Undo / Ctrl Z still takes back the last one; "Undo N" takes
 * back the whole run, newest first.
 */
export const taskUndoBatch = writable([]);
let batchToastId = null;

// Per-page write chains: a page's writes run in order, so the last one wins.
const chains = new Map();

function enqueue(pageKey, job) {
  const prev = chains.get(pageKey) || Promise.resolve();
  const run = prev.then(job, job);
  chains.set(pageKey, run);
  run.finally(() => {
    if (chains.get(pageKey) === run) chains.delete(pageKey);
  });
  return run;
}

function setOverride(key, state) {
  taskOverrides.update((m) => {
    const next = new Map(m);
    if (state == null) next.delete(key);
    else next.set(key, state);
    return next;
  });
}

/** The state a task shows now (an unsaved-yet override, else the scan). */
export function currentTaskState(book, pageId, lineId) {
  const key = taskKey(book, pageId, lineId);
  const over = get(taskOverrides).get(key);
  if (over) return over;
  const row = get(taskRows).find((r) => r.key === key);
  return row ? row.state : null;
}

/**
 * Set a task's state: shown at once, written to its PageDoc, rolled back if
 * the write fails.
 * @param {string} book  book key
 * @param {string} pageId
 * @param {string} lineId
 * @param {'todo'|'done'|'waiting'|'cancelled'|'none'} state  'none' (NOT_A_TASK): a plain line again
 * @param {{ from?: string, undoable?: boolean, allowPlain?: boolean }} [opts]  `from`: the state the
 *   caller shows, for a line the scan doesn't list yet (NOT_A_TASK for a plain line);
 *   `allowPlain`: a plain line may become a task (Make task, or an Undo)
 * @returns {Promise<boolean>} true when the page holds the new state
 */
export function changeTask(book, pageId, lineId, state, { from = null, undoable = true, allowPlain = false } = {}) {
  book = String(book);
  pageId = String(pageId);
  if (!isLineState(state)) return Promise.resolve(false);
  if (isViewerPageDirty(book, pageId)) {
    const text = `${pageNameNow(book, pageId)} has unsaved transcript edits. Save or cancel them before changing a task there.`;
    log(text, 'warning');
    showToast({ text, kind: 'warning', actions: [{ label: 'Open page', run: () => openPageInLibrary(book, pageId) }] });
    return Promise.resolve(false);
  }
  const key = taskKey(book, pageId, lineId);
  const prev = currentTaskState(book, pageId, lineId) || from;
  if (prev === state) return Promise.resolve(true);

  setOverride(key, state);
  const change = undoable && prev
    ? { label: taskChangeLabel(state, pageNameNow(book, pageId), prev), book, pageId, lineId, prev, state }
    : null;
  taskUndo.set(change);
  if (change) {
    const cur = get(toastStore);
    taskUndoBatch.set(nextTaskBatch(get(taskUndoBatch), change, !!cur && cur.id === batchToastId));
  }
  const toastId = change ? showTaskToast(change) : null;
  if (change) batchToastId = toastId;

  return enqueue(`${book}/${pageId}`, async () => {
    try {
      await setTaskState(book, pageId, lineId, state, { allowPlain });
      // The scan record holds it now (task-state.js updated it).
      if (get(taskOverrides).get(key) === state) setOverride(key, null);
      debug('[tasks] set', key, state);
      return true;
    } catch (err) {
      if (get(taskOverrides).get(key) === state) setOverride(key, null);
      if (change && get(taskUndo) === change) taskUndo.set(null);
      if (change) taskUndoBatch.update((b) => b.filter((c) => c !== change));
      const text = `Couldn't change the task on ${pageNameNow(book, pageId)}: ${err?.message || err}`;
      log(text, 'error');
      // Replaces this change's own toast (its Undo is gone); a later change's toast is left alone.
      if (toastId == null || dismissToastIfShown(toastId)) {
        showToast({
          text, kind: 'error', ms: 12000,
          actions: [{ label: 'Retry', run: () => changeTask(book, pageId, lineId, state, { from: prev, undoable, allowPlain }) }]
        });
      }
      return false;
    }
  });
}

/**
 * The shared toast for a change (V4-15): "Marked DONE · JPI Dotted · P142  Undo", with Ctrl Z while it
 * shows. An Undo refused by a draft on the page keeps the change undoable and says why.
 * @returns {number} the toast's id
 */
function showTaskToast(change) {
  const undo = () => {
    if (get(taskUndo) !== change) return false;
    if (isViewerPageDirty(change.book, change.pageId)) {
      showToast({
        text: `${pageNameNow(change.book, change.pageId)} has unsaved transcript edits. Save or cancel them, then Undo.`,
        kind: 'warning', undo
      });
      return false;
    }
    return undoTaskChange();
  };
  const batch = get(taskUndoBatch);
  const n = batch.length;
  return showToast({
    text: taskBatchText(batch) || change.label,
    kind: 'success',
    undo,
    actions: n > 1 ? [{ label: `Undo ${n}`, run: () => undoTaskBatch() }] : []
  });
}

/**
 * Take back the whole run of changes, newest first (the toast's "Undo N"). A change is skipped when
 * its task no longer shows the state it set (changed again since) or its page has a Library draft.
 * @returns {Promise<number>} how many were taken back
 */
export async function undoTaskBatch() {
  const batch = get(taskUndoBatch);
  taskUndoBatch.set([]);
  taskUndo.set(null);
  let done = 0;
  let skipped = 0;
  for (const c of [...batch].reverse()) {
    if (currentTaskState(c.book, c.pageId, c.lineId) !== c.state || isViewerPageDirty(c.book, c.pageId)) { skipped++; continue; }
    if (await changeTask(c.book, c.pageId, c.lineId, c.prev, { undoable: false, allowPlain: true })) done++;
    else skipped++;
  }
  const text = `Undid ${done} task ${done === 1 ? 'change' : 'changes'}${skipped ? `; ${skipped} left as ${skipped === 1 ? 'it is' : 'they are'} (changed since, or a page has unsaved edits)` : ''}`;
  log(text, skipped ? 'warning' : 'info');
  showToast({ text, kind: skipped ? 'warning' : 'info' });
  return done;
}

/** Hide the toast if it is still `id`; true when it was (or no toast is up). */
function dismissToastIfShown(id) {
  const cur = get(toastStore);
  if (cur && cur.id !== id) return false;
  dismissToast(id);
  return true;
}

/** Tick ↔ untick: DONE or CANCELLED goes back to TODO, TODO or WAITING to DONE. */
export function toggleTask(book, pageId, lineId, { from = null } = {}) {
  const now = currentTaskState(book, pageId, lineId) || from;
  return changeTask(book, pageId, lineId, toggledState(now), { from });
}

/**
 * Put the last change back. Not itself undoable.
 * @returns {Promise<boolean>} false when there was nothing to undo or the write failed
 */
export function undoTaskChange() {
  const u = get(taskUndo);
  if (!u) return Promise.resolve(false);
  // Refused on a page with a draft: keep the undo so it can be used after the
  // draft is saved or cancelled (changeTask would refuse it and lose it).
  if (isViewerPageDirty(u.book, u.pageId)) {
    log(`${pageNameNow(u.book, u.pageId)} has unsaved transcript edits. Save or cancel them, then Undo.`, 'warning');
    return Promise.resolve(false);
  }
  taskUndo.set(null);
  taskUndoBatch.update((b) => b.filter((c) => c !== u));
  return changeTask(u.book, u.pageId, u.lineId, u.prev, { undoable: false, allowPlain: true });
}

/**
 * A task row's page link: open its page in the reader with the line marked
 * (unless the unsaved-draft prompt was cancelled). The Tasks view and a tag's
 * task panel share it.
 * @param {{book: string, pageId: string, lineId: string}} row
 */
export async function openTaskLine(row) {
  if ((await openPageInLibrary(row.book, row.pageId)) === 'cancelled') return;
  focusReaderLineId(row.book, row.pageId, row.lineId);
}

/** Forget pending state (a data-folder change). Writes in flight still finish. */
export function clearTasks() {
  taskOverrides.set(new Map());
  taskUndo.set(null);
  taskUndoBatch.set([]);
  taskDays.set(null);
}

/** The tasks the chips' states and the find box leave in, on any day: what the Tasks view's strip counts. */
export const foundTaskRows = derived(
  [visibleTaskRows, taskStatesShown, taskQuery, bookAliases, tagInfo],
  ([$rows, $shown, $q, $aliases, $info]) =>
    searchTaskRows(rowsInStates($rows, $shown), $q, (b) => formatBookName(b, $aliases, 'full'), $info)
);

/**
 * The Tasks view's groups as shown: the chips' states, the find box, the days picked on the strip, Group by
 * (v3.14.0, shared so the jump list names exactly the groups on screen).
 */
export const shownTaskGroups = derived(
  [foundTaskRows, taskDays, taskGroupBy, taskSort],
  ([$rows, $days, $by, $sort]) => groupTaskRows(rowsOnDays($rows, $days), $by, $sort)
);
