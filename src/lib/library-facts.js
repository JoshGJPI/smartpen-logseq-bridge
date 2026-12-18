/**
 * library-facts: what the Library home's cards say is in a notebook or under a tag, beside the counts of
 * lib/library-home.js notebookCards() and lib/tags.js tagCards(): project numbers, open tasks, sketches.
 *
 * Pure, and only from what is in memory (scan records, `_tags.json`, the task rows): no page is read. One pass over
 * the pages and one over the tasks for all cards together, so a long library costs the same per card.
 *
 * Tested in `src/lib/__tests__/library-facts.test.js`.
 */
import { isProjectLike, compareTags } from './tags.js';
import { pageKeyOf } from './library-home.js';

const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

const isOpen = (state) => state === 'todo' || state === 'waiting';

/** Adds one task to a `{ todo, waiting }` counter in a Map. */
function count(map, key, state) {
  if (!map.has(key)) map.set(key, { todo: 0, waiting: 0 });
  map.get(key)[state] += 1;
}

/**
 * Per notebook (book key): its project numbers, most recently written first (then most pages), how many tasks are open and
 * how many sketches it holds. PRELIMINARY counts as a project.
 * @param {Record<string, object[]>} pagesByBook  scan records
 * @param {Record<string, string[]>} pageTags
 * @param {object[]} taskRows  stores/tasks.js visibleTaskRows
 * @param {Map<string, {lastMs: number|null}>|null} dates  lib/library-home.js pageDates()
 * @returns {Map<string, {projects: {tag: string, pages: number, lastMs: number}[], todo: number, waiting: number, sketches: number}>}
 */
export function notebookFacts(pagesByBook, pageTags, taskRows, dates = null) {
  const tasks = new Map();
  for (const r of taskRows || []) if (isOpen(r.state)) count(tasks, String(r.book), r.state);
  const out = new Map();
  for (const [book, records] of Object.entries(pagesByBook || {})) {
    const projects = new Map();
    let sketches = 0;
    for (const r of records || []) {
      const key = pageKeyOf(book, idOf(r));
      sketches += Array.isArray(r.sketches) ? r.sketches.length : 0;
      const lastMs = dates?.get(key)?.lastMs ?? 0;
      for (const tag of (pageTags && pageTags[key]) || []) {
        if (!isProjectLike(tag)) continue;
        const p = projects.get(tag) || { tag, pages: 0, lastMs: 0 };
        p.pages += 1;
        p.lastMs = Math.max(p.lastMs, lastMs);
        projects.set(tag, p);
      }
    }
    out.set(book, {
      projects: [...projects.values()].sort((a, b) => b.lastMs - a.lastMs || b.pages - a.pages || compareTags(a.tag, b.tag)),
      ...(tasks.get(book) || { todo: 0, waiting: 0 }),
      sketches
    });
  }
  return out;
}

/**
 * Open tasks per tag: a task's own project (as the Tasks view groups it) and the people whose blocks hold it.
 * @param {object[]} taskRows
 * @returns {Map<string, {todo: number, waiting: number}>}
 */
export function openTasksByTag(taskRows) {
  const out = new Map();
  for (const r of taskRows || []) {
    if (!isOpen(r.state)) continue;
    for (const tag of new Set([r.project, ...(r.people || [])])) if (tag) count(out, tag, r.state);
  }
  return out;
}

/** "4 TODO, 1 WAITING", as the Tasks view says it; '' when nothing is open. */
export function openTaskText(c) {
  if (!c) return '';
  return [c.todo ? `${c.todo} TODO` : '', c.waiting ? `${c.waiting} WAITING` : ''].filter(Boolean).join(', ');
}
