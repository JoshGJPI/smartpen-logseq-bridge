/**
 * tasks — transcript lines as tasks (v3.4.0). Pure: no DOM, no stores, no I/O.
 *
 * A task is a transcript line whose `checked` is set. Its state is one of
 * four, and only four (no DOING / NOW / LATER, anywhere):
 *
 *   checked: false                        TODO
 *   checked: false, marker: 'WAITING'     WAITING   (set by hand in the app)
 *   checked: true                         DONE
 *   checked: true,  marker: 'CANCELLED'   CANCELLED (set by hand, v3.5.0)
 *
 * `marker` is an optional, additive TranscriptLine field, written only for
 * WAITING (beside `checked: false`) and CANCELLED (beside `checked: true`).
 * Older code ignores it, so it reads a WAITING line as an open TODO and a
 * CANCELLED line as closed (DONE), never as open; PAGE_DOC_VERSION stays "2.0".
 * TODO and DONE clear it. Every place that copies a line carries it with
 * `markerField()`.
 *
 * The task list is built from the metadata-only scan: each record carries a
 * small `tasks` summary (`buildTaskSummary()`, mirrored in main by
 * electron/task-summary.cjs; the two must agree), never strokes.
 *
 * Tested in src/lib/__tests__/tasks.test.js and task-summary.test.js.
 */

import { compareBookKeys } from './volumes.js';
import { isProjectTag, isPlaceholderProject, findProjectNumbers, compareTags, tagAnswersTo, tagLabel, tagTypeOf } from './tags.js';
import { linesFromText, peopleForTasks, personNames, textNamesAny, tagScope, rootMatcher, taskInScope } from './tag-scope.js';
import { extractFacets } from './search-query.js';
import { isKindLine } from './line-kinds.js';
import { taskWhen } from './date-refs.js';

export const WAITING = 'WAITING';
export const CANCELLED = 'CANCELLED';

/** The four states, as the UI and setTaskState() name them. */
export const TASK_STATES = ['todo', 'done', 'waiting', 'cancelled'];

/**
 * "Not a task": the line goes back to plain text (`checked: null`, no marker).
 * Not a fifth task state: no row, count or filter ever shows it. Only the ⋯
 * menu sets it, and only setTaskState() writes it (or its Undo).
 */
export const NOT_A_TASK = 'none';

/** Longest text a scan summary keeps (the record is display data, not the line). */
export const TASK_TEXT_MAX = 300;
export const TASK_PARENT_MAX = 120;
/** A task's ancestor lines kept in the summary (v3.23.0 `heads`), and each one's text length. */
export const TASK_HEADS_MAX = 3;
export const TASK_HEAD_MAX = 80;

/**
 * The marker a line legitimately carries: 'WAITING' beside `checked: false`,
 * 'CANCELLED' beside `checked: true`, else null (a marker on the wrong side,
 * or any other value, is dropped).
 * @param {{checked?: boolean|null, marker?: string|null}} line
 * @returns {'WAITING'|'CANCELLED'|null}
 */
export function markerOf(line) {
  if (!line) return null;
  if (line.checked === false && line.marker === WAITING) return WAITING;
  if (line.checked === true && line.marker === CANCELLED) return CANCELLED;
  return null;
}

/**
 * `{ marker }` for a WAITING or CANCELLED line, else `{}`: spread into any
 * copy of a line so the field is carried where it belongs and nowhere else.
 * @param {{checked?: boolean|null, marker?: string|null}} line
 */
export function markerField(line) {
  const m = markerOf(line);
  return m ? { marker: m } : {};
}

/**
 * 'todo' | 'done' | 'waiting' | 'cancelled', or null for a line that is not a task.
 * @param {{checked?: boolean|null, marker?: string|null}} line
 */
export function taskStateOf(line) {
  if (!line) return null;
  if (line.checked === true) return line.marker === CANCELLED ? 'cancelled' : 'done';
  if (line.checked === false) return line.marker === WAITING ? 'waiting' : 'todo';
  return null;
}

/** True for one of the four task states. */
export function isTaskState(state) {
  return TASK_STATES.includes(state);
}

/** True for a state setTaskState() accepts: a task state or NOT_A_TASK. */
export function isLineState(state) {
  return isTaskState(state) || state === NOT_A_TASK;
}

/**
 * A copy of the line in that state: `checked` set, `marker` only for WAITING
 * and CANCELLED, `checked: null` for NOT_A_TASK. Every other field is kept.
 * @template T
 * @param {T} line
 * @param {'todo'|'done'|'waiting'|'cancelled'|'none'} state
 * @returns {T}
 */
export function withTaskState(line, state) {
  if (!isLineState(state)) throw new Error(`Unknown task state: ${state}`);
  const { marker, ...rest } = line || {};
  if (state === NOT_A_TASK) return { ...rest, checked: null };
  if (state === 'done') return { ...rest, checked: true };
  if (state === 'waiting') return { ...rest, checked: false, marker: WAITING };
  if (state === 'cancelled') return { ...rest, checked: true, marker: CANCELLED };
  return { ...rest, checked: false };
}

/** The label a state is shown with: TODO, DONE, WAITING, CANCELLED. */
export function stateLabel(state) {
  if (state === 'done') return 'DONE';
  if (state === 'waiting') return 'WAITING';
  if (state === 'cancelled') return 'CANCELLED';
  return 'TODO';
}

/**
 * The one task icon set (v4.0.0, V4-21), drawn by TaskGlyph everywhere a task
 * shows: ▢ TODO (one colour everywhere), ■✓ DONE, ▢◷ WAITING, ▢⊘ CANCELLED.
 * `filled`: the box is solid; `mark`: what sits inside it ('' for TODO);
 * `label`: the state's name, for screen readers and tooltips. Anything else
 * reads as TODO, as stateLabel() does.
 * @param {string|null} state
 * @returns {{ state: string, filled: boolean, mark: string, label: string, text: string }}
 *   text: the glyph as plain text ("▢◷"), for places that can't draw the box
 */
export function taskGlyph(state) {
  const s = TASK_STATES.includes(state) ? state : 'todo';
  if (s === 'done') return { state: s, filled: true, mark: '✓', label: 'DONE', text: '■✓' };
  if (s === 'waiting') return { state: s, filled: false, mark: '◷', label: 'WAITING', text: '▢◷' };
  if (s === 'cancelled') return { state: s, filled: false, mark: '⊘', label: 'CANCELLED', text: '▢⊘' };
  return { state: 'todo', filled: false, mark: '', label: 'TODO', text: '▢' };
}

/**
 * What a task box's click does, said state first (v4.0.0, TT-17): "CANCELLED.
 * Click to reopen as TODO". A box is a button that names its state, not a
 * checkbox (a checkbox can't say WAITING or CANCELLED).
 * @param {string} state
 * @param {string} [lock]  why it can't be clicked; it follows the state
 */
export function taskBoxLabel(state, lock = '') {
  const name = taskGlyph(state).label;
  if (lock) return `${name}. ${lock}`;
  if (state === 'cancelled') return `${name}. Click to reopen as TODO`;
  if (state === 'done') return `${name}. Click to mark TODO`;
  return `${name}. Click to mark DONE`;
}

/**
 * The tooltip on a task control that is locked because its page has an unsaved
 * Library transcript draft (setTaskState() refuses the write then).
 */
export const TASK_DRAFT_LOCK = 'This page has unsaved transcript edits. Save or cancel them first.';

/** True for the two closed states, DONE and CANCELLED (drawn struck through). */
export function isClosedState(state) {
  return state === 'done' || state === 'cancelled';
}

/**
 * What a click on the box does: a closed task (DONE or CANCELLED) reopens as
 * TODO, an open one (TODO or WAITING) is ticked DONE.
 */
export function toggledState(state) {
  return isClosedState(state) ? 'todo' : 'done';
}

const clip = (s, max) => {
  const t = typeof s === 'string' ? s.trim() : '';
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** Project numbers in a line's text, in order (pattern only, see tags.js). */
function projectsIn(text) {
  return findProjectNumbers(text).map((h) => h.tag);
}

/**
 * The scan's per-page task summary: one entry per line with `checked` set.
 * The parent is the line `parentId` names when it exists and has text, else
 * the nearest earlier line with a smaller indent (some stored parentIds point
 * at lines that are gone).
 *
 * `projectHint` is the project number nearest the task in the transcript: the
 * first one in the task's own text, else the nearest one among the lines it
 * sits under (the named parent, then shallower lines, nearest first). Never a number from an
 * earlier non-ancestor line (v4.0.1); null when none. Pattern only (OCR can misread
 * a digit), so buildTaskRows() uses it only when it is one of the page's tags.
 *
 * `heads` (v3.23.0): the task's ancestor lines by indent (each earlier line
 * with text and a smaller indent that no line in between closed), the nearest
 * TASK_HEADS_MAX of them, outermost first, as `{ id, text }` with the text
 * clipped to TASK_HEAD_MAX. They are exactly the lines whose block (lib/tag-scope.js)
 * holds the task, so block scope needs no page read (D.3).
 *
 * MIRRORED in electron/task-summary.cjs (main can't import this ESM module).
 * Change both; task-summary.test.js runs them over one fixture.
 *
 * @param {Array<{id?: string, text?: string, indentLevel?: number, parentId?: string|null, checked?: boolean|null, marker?: string}>} lines
 * @returns {Array<{id: string, text: string, checked: boolean, marker: 'WAITING'|'CANCELLED'|null, parentText: string|null, projectHint: string|null, heads: Array<{id: string|null, text: string}>}>}
 */
export function buildTaskSummary(lines) {
  if (!Array.isArray(lines) || !lines.length) return [];
  const byId = new Map();
  for (const l of lines) if (l && typeof l.id === 'string') byId.set(l.id, l);
  const out = [];
  const stack = []; // [{ level, id, text, project }] of earlier lines with text
  for (const [lineIndex, l] of lines.entries()) {
    // A sketch (any `kind`, v3.24.0) is never a task, never a head, and its label gives no project.
    if (!l || typeof l !== 'object' || isKindLine(l)) continue;
    const level = Math.max(0, Number(l.indentLevel) || 0);
    while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
    const own = projectsIn(l.text);
    if ((l.checked === true || l.checked === false) && typeof l.id === 'string' && l.id) {
      const named = l.parentId != null ? byId.get(l.parentId) : null;
      let parent = named && named !== l && typeof named.text === 'string' && named.text.trim() ? named.text : null;
      if (!parent && stack.length) parent = stack[stack.length - 1].text;
      let hint = own[0] || (named && named !== l ? projectsIn(named.text).pop() : null) || null;
      for (let i = stack.length - 1; !hint && i >= 0; i--) hint = stack[i].project;
      out.push({
        id: l.id,
        text: clip(l.text, TASK_TEXT_MAX),
        checked: l.checked,
        marker: markerOf(l),
        parentText: parent ? clip(parent, TASK_PARENT_MAX) : null,
        projectHint: hint,
        heads: stack.slice(-TASK_HEADS_MAX).map((h) => ({ id: h.id, text: clip(h.text, TASK_HEAD_MAX) })),
        // v4.2.0: the line's position in transcript.lines (and transcriptionText's rows), for date marks.
        lineIndex
      });
    }
    if (typeof l.text === 'string' && l.text.trim()) stack.push({ level, id: typeof l.id === 'string' && l.id ? l.id : null, text: l.text, project: own[own.length - 1] || null });
  }
  return out;
}

/**
 * A scan summary as the renderer keeps it: anything malformed is dropped, so
 * a record from an older main (no `tasks`) simply has none.
 * @returns {Array<{id: string, text: string, checked: boolean, marker: 'WAITING'|'CANCELLED'|null, parentText: string|null, projectHint: string|null}>}
 */
export function normalizeTaskSummary(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks
    .filter((t) => t && typeof t.id === 'string' && (t.checked === true || t.checked === false))
    .map((t) => ({
      id: t.id,
      text: typeof t.text === 'string' ? t.text : '',
      checked: t.checked,
      marker: markerOf(t),
      parentText: typeof t.parentText === 'string' && t.parentText ? t.parentText : null,
      projectHint: isProjectTag(t.projectHint) ? t.projectHint : null,
      heads: normalizeHeads(t.heads),
      lineIndex: Number.isInteger(t.lineIndex) && t.lineIndex >= 0 ? t.lineIndex : null
    }));
}

/** `heads` as the renderer keeps them: `{ id, text }` with text, at most TASK_HEADS_MAX (older mains: none). */
function normalizeHeads(heads) {
  if (!Array.isArray(heads)) return [];
  return heads
    .filter((h) => h && typeof h.text === 'string')
    .slice(-TASK_HEADS_MAX)
    .map((h) => ({ id: typeof h.id === 'string' && h.id ? h.id : null, text: h.text }));
}

/** One task's key, unique across the library: `"388v2/151b#<lineId>"`. */
export const taskKey = (book, pageId, lineId) => `${book}/${pageId}#${lineId}`;

const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

/**
 * A task's project (v4.0.1): the project tag ON the page whose block holds the task through
 * its innermost root, searching the task's own line, then its `heads` nearest first. A line is a
 * root by naming the number or an alias (a number merged in), or by a hand add, unless removed by
 * hand. Sibling and earlier non-ancestor lines never decide. No root: the text hint when it is a
 * page tag, else `fallback` (pageProjectFallback), what the page itself says.
 */
export function projectOfTask(task, projects, info, corrections, fallback = null) {
  const chain = [task, ...[...(task.heads || [])].reverse()];
  let best = null;
  let bestPos = Infinity;
  for (const p of projects) {
    const pos = rootPosition(chain, p, info, corrections);
    if (pos >= 0 && pos < bestPos) { best = p; bestPos = pos; }
  }
  if (best) return best;
  if (task.projectHint && projects.includes(task.projectHint)) return task.projectHint;
  return fallback ? fallback(task) : null;
}

/** The first of `chain` (a task's own line, its heads nearest first) that is a root of `tag`, or -1. */
function rootPosition(chain, tag, info, corrections) {
  const match = rootMatcher(tag, info);
  if (!match) return -1;
  const c = (corrections || {})[tag] || {};
  const add = new Set(c.add || []);
  const remove = new Set(c.remove || []);
  return chain.findIndex((n) => {
    const id = n && typeof n.id === 'string' ? n.id : null;
    if (id && add.has(id)) return true;
    return match(n && n.text) && !(id && remove.has(id));
  });
}

/**
 * The project of a task in no project's block, `(task) => tag | null`. A project whose number is written nowhere on the
 * page covers the whole page (lib/tag-scope.js): the first such tag. Every number written somewhere covers its own
 * blocks only, so the task is none of theirs; but a page with ONE number is taken to be about it ("Webinar cont." over
 * a later block that names it), unless the task sits under a line that names a person on the page ("12:00 Lunch with
 * Rich").
 */
function pageProjectFallback(lines, projects, people, info, corrections) {
  const whole = projects.find((p) => {
    const s = tagScope(lines, p, { info, correction: (corrections || {})[p] || null });
    return !s || s.wholePage;
  });
  if (whole) return () => whole;
  const numbers = projects.filter(isProjectTag);
  const only = numbers.length === 1 ? numbers[0] : projects.length === 1 ? projects[0] : null; // PRELIMINARY alone
  if (!only) return () => null;
  return (task) => (people.some((p) => rootPosition(task.heads || [], p, info, corrections) >= 0) ? null : only);
}

/**
 * One row per task in the library, from the scan records, page tags and the
 * capture-date index. A task's project is its `projectHint` (the project number
 * nearest it in the transcript) when that is one of the page's project tags,
 * else what the page says (pageProjectFallback). `overrides` (taskKey → state) are changes made in the
 * app that the scan doesn't know about yet: they win.
 *
 * `people` (v3.23.0): the Person tags ON the page whose block scope
 * (lib/tag-scope.js) holds the task: the task's own text or one of its `heads`
 * names the person (or was made a root by hand, and not removed by hand), or the
 * person is named nowhere on the page (the tag then covers the whole page).
 * Scope comes from the record's `transcriptionText`, or from `scopeLines`
 * (`pageKey → lines with ids`, read only for pages with hand corrections) when
 * given. Never from text alone: a page that doesn't carry the tag gives no one.
 *
 * `when` (v4.2.0, DATE-REFS-SPEC 1.4): the first firm date written in the task's own line
 * (`dateRefs`: page key → lib/date-refs.js pageDateRefs, matched by the summary's `lineIndex`), as
 * `{ day, to, unit, firm }`, else null. Never from its heads (D5), never stored.
 *
 * @param {Array<object>} records  scan records (`tasks` on each)
 * @param {{ tags?: Object<string, string[]>, dates?: Map<string, {first: string, last: string}>, overrides?: Map<string, string>,
 *   info?: Object<string, object>, blocks?: Object<string, object>, scopeLines?: Map<string, Array<object>>,
 *   dateRefs?: Map<string, Array<object>> }} [ctx]
 */
export function buildTaskRows(records, { tags = {}, dates = null, overrides = null, info = {}, blocks = {}, scopeLines = null, dateRefs = null } = {}) {
  const rows = [];
  for (const r of records || []) {
    if (!r || !Array.isArray(r.tasks) || !r.tasks.length) continue;
    const pageId = idOf(r);
    const pageKey = `${r.book}/${pageId}`;
    const pageTagList = (tags && tags[pageKey]) || [];
    // v4.6.0 (plan D6): PRELIMINARY counts as a project, LAST, so it is never the fallback when a
    // number is on the page; a task in its block still gets it (projectOfTask: nearest root).
    const projects = [...pageTagList.filter(isProjectTag), ...pageTagList.filter(isPlaceholderProject)];
    const when = dates ? dates.get(pageKey) : null;
    const corrections = (blocks && blocks[pageKey]) || {};
    const personTags = pageTagList.filter((t) => tagTypeOf(t, info) === 'person');
    const lines = projects.length || personTags.length
      ? (scopeLines && scopeLines.get(pageKey)) || linesFromText(r.transcriptionText) : [];
    const people = personTags.length ? peopleForTasks(r.tasks, lines, pageTagList, info, corrections) : null;
    const fallback = projects.length ? pageProjectFallback(lines, projects, personTags, info, corrections) : null;
    r.tasks.forEach((t, order) => {
      const key = taskKey(r.book, pageId, t.id);
      const state = (overrides && overrides.get(key)) || taskStateOf(t);
      if (!state || state === NOT_A_TASK) return;
      rows.push({
        key,
        book: String(r.book),
        pageId,
        page: r.page,
        lineId: t.id,
        order,
        text: t.text,
        parentText: t.parentText || null,
        state,
        projects,
        project: projectOfTask(t, projects, info, corrections, fallback),
        people: (people && people.get(t.id)) || [],
        heads: t.heads || [],
        day: when ? when.first : null,
        lastDay: when ? when.last : null,
        when: (dateRefs && taskWhen(dateRefs.get(pageKey), t.lineIndex)) || null
      });
    });
  }
  return rows;
}

/** The filter chips: Open (TODO), Waiting, Done, Cancelled, All. */
export const TASK_FILTERS = [
  { id: 'open', label: 'Open' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'done', label: 'Done' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all', label: 'All' }
];

export function parseTaskFilter(raw) {
  return TASK_FILTERS.some((f) => f.id === raw) ? raw : 'open';
}

/** `{ open, waiting, done, cancelled, all }` */
export function taskCounts(rows) {
  const c = { open: 0, waiting: 0, done: 0, cancelled: 0, all: 0 };
  for (const r of rows || []) {
    c.all++;
    if (r.state === 'todo') c.open++;
    else if (r.state === 'waiting') c.waiting++;
    else if (r.state === 'done') c.done++;
    else if (r.state === 'cancelled') c.cancelled++;
  }
  return c;
}

export function filterTaskRows(rows, filter) {
  const f = parseTaskFilter(filter);
  if (f === 'all') return [...(rows || [])];
  const want = f === 'open' ? 'todo' : f;
  return (rows || []).filter((r) => r.state === want);
}

/**
 * The state chips as toggles (v3.12.0): each of the four states is shown or
 * hidden on its own, so TODO and WAITING can sit side by side under a project.
 * `{ id, state, label }`; `id` is the taskCounts() key. v3.31.0 (V4-12): labelled
 * with the markers the user writes; the ids are unchanged (`open` is the TODO
 * count), and "open" in words always means TODO + WAITING (`openTasks`).
 */
export const TASK_STATE_CHIPS = [
  { id: 'open', state: 'todo', label: 'TODO' },
  { id: 'waiting', state: 'waiting', label: 'WAITING' },
  { id: 'done', state: 'done', label: 'DONE' },
  { id: 'cancelled', state: 'cancelled', label: 'CANCELLED' }
];

/** Open = TODO + WAITING, everywhere it is said (v3.31.0, V4-12): the header badge, the card, a tag page. */
export function openTasks(counts) {
  return ((counts && counts.open) || 0) + ((counts && counts.waiting) || 0);
}

/**
 * A scan record's open tasks (TODO + WAITING: `checked: false`, whatever the marker), from its task
 * summary; no page read. The Timeline cards' "N open" (deferred past Wave 3).
 */
export function recordOpenTasks(record) {
  return (record?.tasks || []).filter((t) => t && t.checked === false).length;
}

/** "15 open: 12 TODO · 3 WAITING" (the header's Tasks tooltip); "Tasks" with none open. */
export function openTasksTitle(counts) {
  const n = openTasks(counts);
  if (!n) return 'Tasks';
  const parts = [`${counts.open || 0} TODO`];
  if (counts.waiting) parts.push(`${counts.waiting} WAITING`);
  return `${n} open: ${parts.join(' · ')}`;
}

const CHIP_ORDER = TASK_STATE_CHIPS.map((c) => c.state);

/** What the chips show at first: the tasks still to act on. */
export const DEFAULT_SHOWN_STATES = Object.freeze(['todo', 'waiting']);

/**
 * A shown-states list cleaned up: task states only, each once, in chip order.
 * Anything that isn't an array falls back to the default; an empty array stays
 * empty (every chip off is a choice, and the view says so).
 * @param {unknown} raw
 * @returns {string[]}
 */
export function parseShownStates(raw) {
  if (!Array.isArray(raw)) return [...DEFAULT_SHOWN_STATES];
  return CHIP_ORDER.filter((s) => raw.includes(s));
}

/** `shown` with `state` turned on or off (a new array, chip order). */
export function toggleShownState(shown, state) {
  const now = parseShownStates(shown);
  if (!isTaskState(state)) return now;
  return parseShownStates(now.includes(state) ? now.filter((s) => s !== state) : [...now, state]);
}

/** True when `shown` is the default (TODO + WAITING): the chips' "Open only" link hides then (v3.14.0). */
export function isDefaultShown(shown) {
  const now = parseShownStates(shown);
  return now.length === DEFAULT_SHOWN_STATES.length && DEFAULT_SHOWN_STATES.every((s) => now.includes(s));
}

/** Rows whose state is one of `shown` (a new array). */
export function rowsInStates(rows, shown) {
  const want = new Set(parseShownStates(shown));
  return (rows || []).filter((r) => want.has(r.state));
}

/**
 * The tasks of a tag's page (v3.31.0, V4-12): ONE rule for every tag type, the same block scope as
 * the page's Blocks list. A row is in when its page carries the tag and the tag's scope there holds
 * the task (lib/tag-scope.js taskInScope: its line or one of its heads is a root, or the tag covers the
 * whole page). A project also takes the rows whose project hint is the tag, so the panel stays a
 * superset of the Tasks view's group under it. A person's WAITING tasks that name them on other
 * pages come back apart, as `named`. Built from scan records only (no page read); `scopeLines` (lines
 * with ids, for pages with hand corrections) decides exactly where given.
 * @param {Array<object>} rows  buildTaskRows() rows
 * @param {string} tag
 * @param {{ records?: Array<object>, pageTags?: object, info?: object, blocks?: object, scopeLines?: Map|null }} [ctx]
 * @returns {{ rows: Array<object>, named: Array<object> }}  both in compareTaskRows order
 */
export function tagTaskRows(rows, tag, { records = [], pageTags = {}, info = {}, blocks = {}, scopeLines = null } = {}) {
  if (!tag) return { rows: [], named: [] };
  const recordOf = new Map((records || []).map((r) => [`${r.book}/${idOf(r)}`, r]));
  const scopes = new Map();
  const match = rootMatcher(tag, info);
  const scopeOn = (pageKey) => {
    if (scopes.has(pageKey)) return scopes.get(pageKey);
    const rec = recordOf.get(pageKey);
    const lines = (scopeLines && scopeLines.get(pageKey)) || linesFromText(rec && rec.transcriptionText);
    const correction = ((blocks && blocks[pageKey]) || {})[tag] || null;
    const s = { lines, correction, scope: tagScope(lines, tag, { info, correction }) };
    scopes.set(pageKey, s);
    return s;
  };
  const project = tagTypeOf(tag, info) === 'project';
  const inScope = (r) => {
    const pageKey = `${r.book}/${r.pageId}`;
    if (!((pageTags && pageTags[pageKey]) || []).includes(tag)) return false;
    const s = scopeOn(pageKey);
    // No matcher (nothing to look for): the tag covers its page.
    if (!s.scope || !match) return true;
    return taskInScope({ id: r.lineId, text: r.text, heads: r.heads }, s.scope, s.lines, match, s.correction);
  };
  const main = (rows || []).filter((r) => inScope(r) || (project && r.project === tag));
  const keys = new Set(main.map((r) => r.key));
  let named = [];
  if (tagTypeOf(tag, info) === 'person') {
    const names = personNames(tag, info);
    named = names.length
      ? (rows || []).filter((r) => r.state === 'waiting' && !keys.has(r.key) && textNamesAny(r.text, names))
      : [];
  }
  return { rows: main.sort(compareTaskRows), named: named.sort(compareTaskRows) };
}

const dayWords = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return '';
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  const f = (month) => d.toLocaleDateString('en-US', { month, day: 'numeric', year: 'numeric' });
  return `${iso} ${f('short')} ${f('long')}`;
};

/**
 * Rows whose text, "under" line, notebook, page, tags, people or dates contain
 * every word of `query` (case-insensitive; blank = all rows). `bookLabel(bookKey)`
 * names the notebook as the UI shows it. A new array.
 *
 * v3.23.0: `person:tom` (or `person:"Tom Smith"`) keeps rows whose `people`
 * hold a tag answering to the value (its key, display name or an alias,
 * case-insensitive, as the global search's facets); `project:5444-006` rows
 * whose page carries that project tag. Other facets (`topic:`, `type:`, `is:`)
 * are read as words.
 * @param {Array<object>} rows
 * @param {string} query
 * @param {(book: string) => string} [bookLabel]
 * @param {Object<string, object>} [info]  the tag info map (names a person answers to)
 */
export function searchTaskRows(rows, query, bookLabel = (b) => b, info = {}) {
  const { text, facets } = extractFacets(query);
  const used = facets.filter((f) => f.key === 'person' || f.key === 'project');
  const loose = facets.filter((f) => !used.includes(f)).map((f) => f.value);
  const words = [...String(text || '').toLowerCase().split(/\s+/), ...loose.map((v) => v.toLowerCase())].filter(Boolean);
  if (!words.length && !used.length) return [...(rows || [])];
  return (rows || []).filter((r) => {
    for (const f of used) {
      const list = f.key === 'person' ? r.people || [] : r.projects || [];
      if (!list.some((t) => tagAnswersTo(t, info, f.value))) return false;
    }
    if (!words.length) return true;
    const hay = [
      r.text, r.parentText, bookLabel(r.book), r.book,
      `p.${r.pageId} page ${r.pageId} P${r.pageId}`, ...(r.projects || []), r.project,
      ...(r.people || []).map((t) => tagLabel(t, info)),
      dayWords(r.day), dayWords(r.lastDay), dayWords(r.when && r.when.day)
    ].filter(Boolean).join(' | ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export const TASK_GROUPS = [
  { id: 'project', label: 'Project' },
  { id: 'person', label: 'Person' },
  { id: 'date', label: 'Date written' },
  { id: 'book', label: 'Notebook' },
  { id: 'none', label: 'One list' }
];

export const TASK_GROUP_KEY = 'smartpen-tasks-group';

/**
 * Within a group (v4.2.0): by the day written, newest or oldest first, or by the date written in the task's own line (earliest first, tasks
 * without one last). That date is where the words point ("by Fri"), never a deadline: tasks have none.
 */
export const TASK_SORTS = [
  { id: 'written', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'when', label: 'Date in the task' }
];

export const TASK_SORT_KEY = 'smartpen-tasks-sort';

export function parseTaskSort(raw) {
  return TASK_SORTS.some((s) => s.id === raw) ? raw : 'written';
}

/** By When: earliest day first (a week or month by its first day), then compareTaskRows; no When last. */
export function compareTaskRowsByWhen(a, b) {
  const wa = (a.when && a.when.day) || '';
  const wb = (b.when && b.when.day) || '';
  if (wa !== wb) {
    if (!wa || !wb) return wa ? -1 : 1;
    return wa < wb ? -1 : 1;
  }
  return compareTaskRows(a, b);
}

/** Oldest written first, undated last; within a day as compareTaskRows. */
export function compareTaskRowsOldest(a, b) {
  const da = a.day || '';
  const db = b.day || '';
  if (da === db) return compareTaskRows(a, b);
  if (!da || !db) return da ? -1 : 1;
  return da < db ? -1 : 1;
}

export function parseTaskGroup(raw) {
  return TASK_GROUPS.some((g) => g.id === raw) ? raw : 'project';
}

/** Newest written first, then notebook / page / line order. */
export function compareTaskRows(a, b) {
  const da = a.day || '';
  const db = b.day || '';
  if (da !== db) return da < db ? 1 : -1;
  return compareBookKeys(a.book, b.book)
    || String(a.pageId).localeCompare(String(b.pageId), undefined, { numeric: true })
    || a.order - b.order;
}

/**
 * Most recently written first, for the Library home's short list. No line has
 * its own date, so this is the page's NEWEST capture day (a page written over
 * several weeks counts as recent), then the lower line on the page first
 * (written later), then notebook / page. Undated last.
 */
export function compareTaskRowsRecent(a, b) {
  const da = a.lastDay || a.day || '';
  const db = b.lastDay || b.day || '';
  if (da !== db) return da < db ? 1 : -1;
  if (a.book === b.book && String(a.pageId) === String(b.pageId)) return b.order - a.order;
  return compareBookKeys(a.book, b.book)
    || String(a.pageId).localeCompare(String(b.pageId), undefined, { numeric: true });
}

/** The `n` most recently written tasks in `filter` (compareTaskRowsRecent). */
export function latestTaskRows(rows, filter = 'open', n = 3) {
  return filterTaskRows(rows, filter).sort(compareTaskRowsRecent).slice(0, n);
}

export const NO_PROJECT = 'No project tag';
export const NO_DATE = 'No date';
export const NO_PERSON = 'No person';
export const ALL_TASKS = 'All tasks';

/**
 * Rows in groups: `[{ id, label, kind, rows }]`.
 *   project  by the row's project (projectOfTask;
 *            numbers first, then A to Z; untagged last)
 *   person   by the row's `people` (v3.23.0): a task in two people's blocks is listed
 *            under both; A to Z by tag; "No person" last
 *   date     by the first written day (newest first, or oldest first with that sort; undated last)
 *   book     by notebook (book order)
 *   none     one group with every row, so the sort runs across projects
 * @param {Array<object>} rows
 * @param {'project'|'person'|'date'|'book'|'none'} by
 * @param {'written'|'oldest'|'when'} [sort]  the order inside each group (v4.2.0)
 */
export function groupTaskRows(rows, by, sort = 'written') {
  const mode = parseTaskGroup(by);
  const groups = new Map();
  const put = (id, r) => {
    if (!groups.has(id)) groups.set(id, { id, kind: mode, rows: [] });
    groups.get(id).rows.push(r);
  };
  const sorted = parseTaskSort(sort);
  const order = sorted === 'when' ? compareTaskRowsByWhen : sorted === 'oldest' ? compareTaskRowsOldest : compareTaskRows;
  for (const r of [...(rows || [])].sort(order)) {
    if (mode === 'person') {
      const people = r.people || [];
      if (!people.length) put('', r);
      for (const p of people) put(p, r);
      continue;
    }
    let id;
    if (mode === 'project') id = r.project || '';
    else if (mode === 'date') id = r.day || '';
    else if (mode === 'none') id = 'all';
    else id = r.book;
    put(id, r);
  }
  const list = [...groups.values()];
  list.sort((a, b) => {
    if (!a.id !== !b.id) return a.id ? -1 : 1; // the "none" group last
    if (mode === 'book') return compareBookKeys(a.id, b.id);
    if (mode === 'date') return (a.id < b.id ? 1 : a.id > b.id ? -1 : 0) * (sorted === 'oldest' ? -1 : 1);
    return compareTags(a.id, b.id);
  });
  return list.map((g) => ({
    ...g,
    label: mode === 'none' ? ALL_TASKS : g.id || (mode === 'project' ? NO_PROJECT : mode === 'person' ? NO_PERSON : NO_DATE)
  }));
}

/**
 * "4 TODO, 1 WAITING": a group's rows by state, in chip order, states with none left out.
 * @param {Array<{state: string}>} rows
 */
export function stateCountText(rows) {
  const c = taskCounts(rows);
  return TASK_STATE_CHIPS.filter((s) => c[s.id]).map((s) => `${c[s.id]} ${s.label}`).join(', ');
}

/**
 * The DOM id of a group's section in the Tasks view, so the left panel's list
 * of groups (v3.14.0) can scroll to it. Stable for the same group.
 * @param {{kind: string, id: string}} g
 */
export function taskGroupDomId(g) {
  return `task-grp-${g.kind}-${encodeURIComponent(g.id || 'none')}`;
}

/**
 * A scan summary with one task's state changed (NOT_A_TASK drops it), or the
 * same array when the line isn't in it.
 */
export function summaryWithState(tasks, lineId, state) {
  if (!Array.isArray(tasks) || !tasks.some((t) => t.id === lineId)) return tasks;
  if (state === NOT_A_TASK) return tasks.filter((t) => t.id !== lineId);
  return tasks.map((t) => {
    if (t.id !== lineId) return t;
    const next = withTaskState(t, state);
    return { ...next, marker: next.marker || null };
  });
}

/**
 * The row / line menu: the three states a task can move to from `state`, then
 * Not a task, as `[{ state, label }]`; for a plain line (`state` null or
 * NOT_A_TASK), Make task (TODO). WAITING, CANCELLED, Not a task and Make task
 * are only ever set here, by hand.
 */
export function taskMenuChoices(state) {
  if (!state || state === NOT_A_TASK) return [{ state: 'todo', label: 'Make task' }];
  const TODO = { state: 'todo', label: 'Mark TODO' };
  const DONE = { state: 'done', label: 'Mark DONE' };
  const WAIT = { state: 'waiting', label: 'Mark WAITING' };
  const CANCEL = { state: 'cancelled', label: 'Mark CANCELLED' };
  const NONE = { state: NOT_A_TASK, label: 'Not a task' };
  if (state === 'done') return [TODO, WAIT, CANCEL, NONE];
  if (state === 'waiting') return [DONE, TODO, CANCEL, NONE];
  if (state === 'cancelled') return [TODO, DONE, WAIT, NONE];
  return [DONE, WAIT, CANCEL, NONE];
}

/**
 * A Person page's open items (v3.23.0, D.2): open tasks (TODO, WAITING) inside
 * the person's blocks on any page (`row.people`), plus WAITING tasks on any page
 * whose own text names the person (display name or alias, whole word,
 * case-sensitive: "WAITING Loren will reach out to Brady"). In compareTaskRows
 * order. A new array.
 * @param {Array<object>} rows  buildTaskRows() rows
 * @param {string} tag  a Person tag
 * @param {Object<string, object>} info
 */
export function personOpenItems(rows, tag, info) {
  const names = personNames(tag, info);
  if (!names.length) return [];
  return (rows || [])
    .filter((r) => (r.state === 'todo' || r.state === 'waiting')
      && ((r.people || []).includes(tag) || (r.state === 'waiting' && textNamesAny(r.text, names))))
    .sort(compareTaskRows);
}

/**
 * Open items as indented markdown for a meeting or a LogSeq page (D.2 "Copy
 * agenda"): one `- TODO …` / `- WAITING …` per task, under its project's
 * `[[number]]` when it has one (tab indent, as the transcript copies), tasks
 * with no project first. Copy only: the app writes nothing to LogSeq.
 * @param {Array<object>} rows  personOpenItems()
 * @returns {string}  '' when there is nothing
 */
export function agendaMarkdown(rows) {
  const loose = [];
  const byProject = new Map();
  for (const r of rows || []) {
    const line = `${r.state === 'waiting' ? 'WAITING' : 'TODO'} ${String(r.text || '').trim()}`;
    if (r.project) {
      if (!byProject.has(r.project)) byProject.set(r.project, []);
      byProject.get(r.project).push(line);
    } else loose.push(line);
  }
  const out = loose.map((l) => `- ${l}`);
  for (const p of [...byProject.keys()].sort(compareTags)) {
    out.push(`- [[${p}]]`);
    for (const l of byProject.get(p)) out.push(`\t- ${l}`);
  }
  return out.join('\n');
}

/**
 * The run of task changes the toast can take back together ("Undo 3", deferred past Wave 3, TT-14):
 * a change made while the previous change's toast is still up joins it; otherwise it starts a new
 * run. A change that can't be undone leaves the run as it is.
 * @param {Array} batch  the run so far
 * @param {Object|null} change  the new change (null: not undoable)
 * @param {boolean} toastStillUp  the run's toast is the one on screen
 */
export function nextTaskBatch(batch, change, toastStillUp) {
  if (!change) return batch || [];
  return toastStillUp && Array.isArray(batch) && batch.length ? [...batch, change] : [change];
}

/** The toast's text for a run: the last change, then how many there are. */
export function taskBatchText(batch) {
  const n = (batch || []).length;
  if (!n) return '';
  const last = batch[n - 1].label;
  return n > 1 ? `${last} · ${n} changes` : last;
}

