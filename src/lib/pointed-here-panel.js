/**
 * pointed-here-panel — the Timeline's "Pointed here" side panel (v4.8.0,
 * docs/TIMELINE-REFS-PANEL-MOCKUP.html): the same rows as the inline pill (lib/pointed-here.js
 * `pointedHereRows`), grouped for a column beside each day, each with its BLOCK and its tags.
 * Pure: no DOM, no stores, no I/O, and no page reads: everything comes from the scan record
 * (`transcriptionText`, `tasks`, `sketches`) the row already carries.
 *
 *   - A row's block is the nearest ancestor line (a heading, like a task's `heads`), the ref line,
 *     and the ref line's deeper lines, capped at BLOCK_MAX lines in all, then "+N more".
 *   - Each line's task (`{ id, state }`, for its tick box) comes from the record's `tasks` summary, joined on
 *     `lineIndex` (v4.2.0), under a change still being written (`overrides`, stores/tasks.js).
 *   - A sketch line (the record's `sketches`, by `lineIndex`) shows as its label, is never a heading
 *     and never a task.
 *   - Groups: refs to the day written before it, "Sometime this week" (week refs written before),
 *     "Written later" (any ref written after the day), each nearest first.
 *   - Tags: the page's tags whose block scope holds the ref line (lib/tag-scope.js, the Blocks rule).
 *
 * Tested in src/lib/__tests__/pointed-here-panel.test.js.
 */

import { linesFromText, pageScopes } from './tag-scope.js';
import { pageLinesOf } from './pointed-here.js';
import { taskKey, taskStateOf, isTaskState } from './tasks.js';

/** Lines shown in a row's block, the ancestor and the ref line included. */
export const BLOCK_MAX = 4;
/** Tag chips shown on a card before "+N". */
export const CHIPS_MAX = 4;

const hasText = (l) => !!l && typeof l.text === 'string' && l.text.trim() !== '';

/**
 * The record's tasks by line index: `Map<lineIndex, { id, state }>`.
 * @param {object|null} record
 * @param {Map<string, string>|null} [overrides]  taskKey → a state set in the app that the record doesn't show yet
 */
export function taskStateByLine(record, overrides = null) {
  const out = new Map();
  for (const t of (record && Array.isArray(record.tasks) ? record.tasks : [])) {
    if (!t || !Number.isInteger(t.lineIndex)) continue;
    const pageId = record.pageId != null ? record.pageId : record.page;
    const state = (overrides && overrides.get(taskKey(record.book, pageId, t.id))) || taskStateOf(t);
    if (isTaskState(state)) out.set(t.lineIndex, { id: t.id, state });
  }
  return out;
}

/** The record's sketch lines by line index: `Map<lineIndex, label>`. */
function sketchesByLine(record) {
  const out = new Map();
  for (const s of (record && Array.isArray(record.sketches) ? record.sketches : [])) {
    if (s && Number.isInteger(s.lineIndex)) out.set(s.lineIndex, typeof s.label === 'string' && s.label ? s.label : 'Sketch');
  }
  return out;
}

/**
 * A ref line's block from its page's lines.
 * @param {Array<{text: string, indentLevel: number}>} lines  the scan text's lines (linesFromText)
 * @param {number} lineIndex  the ref line
 * @param {{ tasks?: Map<number, object>, sketches?: Map<number, string>, max?: number }} [opts]
 * @returns {{ lines: Array<{ lineIndex: number, text: string, role: 'head'|'ref'|'child', depth: number,
 *   task: {id: string, state: string}|null, sketch: boolean }>, more: number }}
 */
export function refBlock(lines, lineIndex, { tasks = new Map(), sketches = new Map(), max = BLOCK_MAX } = {}) {
  const list = Array.isArray(lines) ? lines : [];
  const ref = list[lineIndex];
  if (!ref) return { lines: [], more: 0 };
  const level = Math.max(0, Number(ref.indentLevel) || 0);
  const entry = (i, role, depth) => {
    const sketch = sketches.has(i);
    return {
      lineIndex: i,
      text: sketch ? sketches.get(i) : String(list[i].text || '').trim(),
      role,
      depth,
      task: sketch ? null : tasks.get(i) || null,
      sketch
    };
  };

  // The nearest ancestor: the closest earlier line with text and a smaller indent (no sketch).
  let head = null;
  for (let i = lineIndex - 1; i >= 0 && level > 0; i--) {
    const l = list[i];
    if (!hasText(l)) continue;
    const lv = Math.max(0, Number(l.indentLevel) || 0);
    if (lv < level) {
      if (!sketches.has(i)) head = i;
      break;
    }
  }

  const out = [];
  if (head != null) out.push(entry(head, 'head', 0));
  const refDepth = head != null ? 1 : 0;
  out.push(entry(lineIndex, 'ref', refDepth));

  // Its deeper lines, until a line at the ref's indent or shallower.
  const children = [];
  for (let i = lineIndex + 1; i < list.length; i++) {
    const l = list[i];
    if (!hasText(l)) continue;
    const lv = Math.max(0, Number(l.indentLevel) || 0);
    if (lv <= level) break;
    children.push(entry(i, 'child', Math.min(2, refDepth + (lv - level))));
  }
  const room = Math.max(0, max - out.length);
  out.push(...children.slice(0, room));
  return { lines: out, more: Math.max(0, children.length - room) };
}

/**
 * The page tags whose block scope holds a line (every tag type has block scope; no root on the page
 * = the whole page).
 * @returns {string[]}
 */
export function tagsOnLine(lines, lineIndex, tags, info = {}, corrections = {}) {
  if (!tags || !tags.length || !lines || !lines[lineIndex]) return [];
  const scopes = pageScopes(lines, tags, info, corrections || {});
  return tags.filter((t) => scopes[t] && (scopes[t].wholePage || scopes[t].covered.has(lineIndex)));
}

/**
 * The panel's groups from a day's rows.
 * @param {{ days: Array<object>, weeks: Array<object> }} list  pointedHereRows()
 * @param {{ pageTags?: Record<string, string[]>, info?: object, blocks?: object, scopeLines?: Map|null, max?: number,
 *   overrides?: Map<string, string>|null, whole?: Set<string> }} [ctx]  `whole`: keys of the rows shown with every line
 * @returns {{ groups: Array<{ id: 'days'|'weeks'|'later', title: string, rows: Array<object> }>, count: number }}
 *   each row is the pointedHereRows row plus `block` (refBlock) and `tags`
 */
export function panelGroups(list, ctx = {}) {
  const { pageTags = {}, info = {}, blocks = {}, scopeLines = null, max = BLOCK_MAX, overrides = null, whole = new Set() } = ctx;
  const pages = new Map();
  const pageOf = (row) => {
    if (pages.has(row.pageKey)) return pages.get(row.pageKey);
    const record = row.record || null;
    const text = linesFromText(record && record.transcriptionText);
    const scope = pageLinesOf(row.pageKey, record, { blocks, scopeLines });
    const p = { text, scope, tasks: taskStateByLine(record, overrides), sketches: sketchesByLine(record) };
    pages.set(row.pageKey, p);
    return p;
  };
  const decorate = (row) => {
    const p = pageOf(row);
    return {
      ...row,
      block: refBlock(p.text, row.lineIndex, { tasks: p.tasks, sketches: p.sketches, max: whole.has(row.key) ? Infinity : max }),
      tags: tagsOnLine(p.scope.lines, row.lineIndex, (pageTags && pageTags[row.pageKey]) || [], info, p.scope.corrections)
    };
  };
  const later = (r) => !!r.ago && r.ago.side === 'after';
  const days = (list && list.days) || [];
  const weeks = (list && list.weeks) || [];
  const groups = [
    { id: 'days', title: '', rows: days.filter((r) => !later(r)).map(decorate) },
    { id: 'weeks', title: 'Sometime this week', rows: weeks.filter((r) => !later(r)).map(decorate) },
    // Both lists are nearest first already; merged, the order holds by distance.
    { id: 'later', title: 'Written later', rows: [...days, ...weeks].filter(later).sort(byDistance).map(decorate) }
  ];
  const count = groups.reduce((n, g) => n + g.rows.length, 0);
  return { groups: groups.filter((g) => g.rows.length), count };
}

function byDistance(a, b) {
  const da = a.writtenDay, db = b.writtenDay;
  if (da !== db) return da < db ? -1 : 1; // written after the day: earlier = nearer
  if (a.pageKey !== b.pageKey) return a.pageKey < b.pageKey ? -1 : 1;
  return a.lineIndex - b.lineIndex;
}
