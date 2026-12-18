/**
 * feed-tasks: the open tasks of a Timeline entry, checked off where they are (Field Book slice 7).
 *
 * An entry's item counts its PAGE's open tasks (TODO + WAITING) and opens to exactly those rows, from the task rows
 * the app already holds (stores/tasks.js taskRows): no page read. A row that was open at any time while the list
 * was open stays in it, so a task just completed can be put right; closing the list forgets those.
 */
import { isClosedState } from './tasks.js';

export const pageKeyOf = (r) => `${r.book}/${r.pageId != null ? r.pageId : r.page}`;

/**
 * The task rows of every scanned page, in the transcript's order. A page with no task has an empty list; a page the
 * scan hasn't read yet has none at all, so a caller can tell the two apart.
 * @param {Array<object>} records  scan records
 * @param {Array<object>} rows  buildTaskRows() rows
 * @returns {Map<string, Array<object>>}
 */
export function taskRowsByPage(records, rows) {
  const out = new Map();
  for (const r of records || []) if (r) out.set(pageKeyOf(r), []);
  for (const row of rows || []) {
    const key = pageKeyOf(row);
    if (!out.has(key)) out.set(key, []);
    out.get(key).push(row);
  }
  for (const list of out.values()) list.sort((a, b) => a.order - b.order);
  return out;
}

const isOpen = (row) => !isClosedState(row.state);

/**
 * What an entry shows.
 * @param {Array<object>|undefined} rows  its page's rows
 * @param {Set<string>|null|undefined} seen  the row keys open at some time since the list was opened; none = closed
 * @returns {{ open: number, expanded: boolean, rows: Array<object> }}
 */
export function entryTasks(rows, seen) {
  const list = rows || [];
  return {
    open: list.filter(isOpen).length,
    expanded: !!seen,
    rows: seen ? list.filter((r) => isOpen(r) || seen.has(r.key)) : []
  };
}

/** `seen` with the rows open now; the same set when there is nothing to add. */
export function withOpenSeen(seen, rows) {
  const fresh = (rows || []).filter((r) => isOpen(r) && !(seen && seen.has(r.key)));
  if (seen && !fresh.length) return seen;
  return new Set([...(seen || []), ...fresh.map((r) => r.key)]);
}

/**
 * The rows an entry stands for: on a page whose lines are linked to its ink (`trusted`), only the tasks written in
 * this sitting (a stroke of it links to the task's line), plus tasks with no ink at all on the page (typed later), which
 * no sitting can claim. Otherwise, or with no ink to go by, the whole page's: a page in two sittings then lists its
 * tasks under both, as before.
 * @param {Array<object>|undefined} rows  the page's task rows
 * @param {{trusted?: boolean, sitting?: Iterable<object>, page?: Array<object>}} ink  the sitting's strokes and the page's
 */
export function sittingTaskRows(rows, { trusted = false, sitting = null, page = null } = {}) {
  if (!rows || !trusted || !sitting || !page) return rows;
  const mine = new Set(), inked = new Set();
  for (const s of sitting) if (s && s.lineId) mine.add(s.lineId);
  if (!mine.size) return rows;
  for (const s of page) if (s && s.lineId) inked.add(s.lineId);
  const out = rows.filter((r) => mine.has(r.lineId) || !inked.has(r.lineId));
  return out.length === rows.length ? rows : out;
}

/** One entry: its page, and when its ink there began. */
export const entryKey = (part) => `${pageKeyOf(part)}@${part.firstStart}`;

/**
 * The lines beside the ink with each task's state as it is NOW. The feed read the page when the day scrolled near, so
 * its own copy is behind after a tick. A page the scan doesn't know yet keeps what the page said.
 * @param {Array<{ id: string, task: string|null, sketch: boolean }>} lines  lib/viewer/feed-lines.js rows
 * @param {Array<object>|undefined} rows  the page's task rows
 */
export function withLiveTasks(lines, rows) {
  if (!rows) return lines;
  const now = new Map(rows.map((r) => [r.lineId, r.state]));
  let changed = false;
  const out = (lines || []).map((l) => {
    const task = l.sketch ? null : now.get(l.id) || null;
    if (task === l.task) return l;
    changed = true;
    return { ...l, task };
  });
  return changed ? out : lines;
}
