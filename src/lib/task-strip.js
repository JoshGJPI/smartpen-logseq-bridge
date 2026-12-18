/**
 * The Tasks view's date strip (Field Book): open tasks counted by the day they were written, over a zoomable run of
 * days. Pure; the zoom rules are lib/timeline-range.js's (views, columns, labels), so the two strips behave alike.
 *
 * "Open" is TODO + WAITING, as everywhere. Tasks have no deadlines, so nothing here knows about a date written inside
 * a task; only about the day its ink was written.
 */
import { addDays, dayStart } from './timeline.js';
import { daysBetween } from './pointed-here.js';
import { lineAnchors } from './date-refs.js';
import { clampView, columnUnit, dayOffset, panView, rebaseView, stripExtent, stripLayout } from './timeline-range.js';

/** Days shown by Month (five weeks and a bit, so a day still has room for its number) and Year. */
export const TASK_STRIP_SPANS = Object.freeze({ month: 38, year: 365 });

export const TASK_STRIP_MODES = [
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'all', label: 'All' }
];

/** A column must be at least this wide to be clicked: days, then weeks, then months. */
export const TASK_COLUMN_MIN_PX = 8;

const idOf = (r) => String(r.pageId != null ? r.pageId : r.page);

/**
 * Task rows with the day each TASK was written where that is known, instead of its page's first and last day: a task
 * added on Friday to a page begun on Monday was written on Friday. Known = the capture-date index has the line's own
 * day and the page's ink links are trusted (lib/date-refs.js lineAnchors). Other rows come back as they are.
 * @param {Array<object>} rows  buildTaskRows() rows
 * @param {Array<object>} records  the scan records they were built from
 * @param {Object<string, object>} entries  the RAW capture-date index's pages
 */
export function withWrittenDays(rows, records, entries) {
  if (!entries || !(rows || []).some((r) => r.day && r.lastDay && r.day !== r.lastDay)) return rows || [];
  const byKey = new Map((records || []).map((r) => [`${r.book}/${idOf(r)}`, r]));
  const anchors = new Map();
  return rows.map((row) => {
    if (!row.day || !row.lastDay || row.day === row.lastDay) return row;
    const key = `${row.book}/${row.pageId}`;
    const rec = byKey.get(key);
    const at = rec?.tasks?.[row.order]?.lineIndex;
    if (!Number.isInteger(at) || typeof rec.transcriptionText !== 'string') return row;
    if (!anchors.has(key)) anchors.set(key, lineAnchors(rec.transcriptionText.split('\n').length, entries[key]));
    const day = anchors.get(key)[at];
    return day ? { ...row, day, lastDay: day } : row;
  });
}

/**
 * How long a WAITING task has waited, counted from the day it was written: nothing records when it was marked WAITING.
 * On a page written over several days whose task day isn't known, it counts from the last of them, so it is "at least".
 * @param {{state: string, day: string|null, lastDay?: string|null}} row
 * @param {string} today  day key
 * @returns {null | { days: number, atLeast: boolean, text: string }}  null when not waiting, undated or in the future
 */
export function waitingFor(row, today) {
  if (!row || row.state !== 'waiting' || !row.day) return null;
  const from = row.lastDay || row.day;
  const days = daysBetween(from, today);
  if (days == null || days < 0) return null;
  const atLeast = from !== row.day;
  if (!days) return { days, atLeast, text: 'today' };
  return { days, atLeast, text: `${days}${atLeast ? '+' : ''} ${days === 1 && !atLeast ? 'day' : 'days'}` };
}

/**
 * Tasks per written day, ascending: `{ day, todo, waiting, closed }`. Undated rows are left out.
 * @param {Array<{day: string|null, state: string}>} rows
 */
export function countByDay(rows) {
  const days = new Map();
  for (const r of rows || []) {
    if (!r.day) continue;
    if (!days.has(r.day)) days.set(r.day, { day: r.day, todo: 0, waiting: 0, closed: 0 });
    const d = days.get(r.day);
    if (r.state === 'todo') d.todo++;
    else if (r.state === 'waiting') d.waiting++;
    else d.closed++;
  }
  return [...days.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}

const openOf = (d) => d.todo + d.waiting;

/** The first day with an open task, or null. */
export function oldestOpenDay(counts) {
  return (counts || []).find((d) => openOf(d) > 0)?.day || null;
}

/**
 * The days the strip covers: from the oldest of `rows` (at least a month's worth, so a short list isn't a few huge
 * columns) to today. Always has a first and a last day, so an empty strip still draws its dates.
 * @returns {{first: string, last: string, totalDays: number}}
 */
export function taskStripExtent(rows, today) {
  let first = addDays(today, 1 - TASK_STRIP_SPANS.month);
  let last = today;
  for (const r of rows || []) {
    if (!r.day) continue;
    if (r.day < first) first = r.day;
    if (r.day > last) last = r.day;
  }
  return stripExtent([{ day: first }, { day: last }]);
}

/** The view for a mode, ending at the last day. */
export function modeView(mode, extent) {
  const span = TASK_STRIP_SPANS[mode] || extent.totalDays;
  return clampView({ start: extent.totalDays, span }, extent);
}

/** The mode's view moved just enough to have `day` in it (a little in from the edge). */
export function viewWithDay(view, day, extent) {
  const at = dayOffset(day, extent.first);
  if (at == null || (at >= view.start && at + 1 <= view.start + view.span)) return view;
  const inset = Math.floor(view.span * 0.1);
  return clampView({ start: at < view.start ? at - inset : at + 1 + inset - view.span, span: view.span }, extent);
}

/**
 * The view after the rows changed (another filter): the same days at the same zoom. A named mode keeps its own span
 * when the days allow it again, All stays all, and a view that reached the last day still does (`atEnd`).
 */
export function keepView(view, mode, extent, atEnd = false) {
  if (!view || mode === 'all' || (mode && atEnd)) return modeView(mode || 'month', extent);
  if (atEnd) return clampView({ start: extent.totalDays, span: view.span }, extent);
  return rebaseView({ ...view, span: TASK_STRIP_SPANS[mode] || view.span }, extent);
}

/** True when the view reaches the last day. */
export function viewAtEnd(view, extent) {
  return view.start + view.span >= extent.totalDays - 1e-6;
}

/** Open tasks written before and after the columns shown (`taskStripColumns().columns`). */
export function outsideView(counts, columns) {
  const out = { earlier: 0, later: 0 };
  if (!columns || !columns.length) return out;
  const from = columns[0].from;
  const to = columns[columns.length - 1].to;
  for (const d of counts || []) {
    if (d.day < from) out.earlier += openOf(d);
    else if (d.day > to) out.later += openOf(d);
  }
  return out;
}

/**
 * One screen earlier (`dir` -1) or later (1); when that screen would have no open task, on to the nearest day that has
 * one, so years of empty months are never paged through.
 */
export function stepView(dir, view, counts, extent) {
  const paged = panView(view, dir * Math.floor(view.span * 0.9), extent);
  const outside = (counts || []).filter((d) => {
    const at = dayOffset(d.day, extent.first);
    return openOf(d) > 0 && (dir < 0 ? at + 1 <= view.start : at >= view.start + view.span);
  });
  if (!outside.length) return paged;
  const near = dayOffset((dir < 0 ? outside[outside.length - 1] : outside[0]).day, extent.first);
  if (near + 1 > paged.start && near < paged.start + paged.span) return paged;
  return viewWithDay(view, addDays(extent.first, near), extent);
}

/**
 * The strip's columns in view: days, Monday weeks or months (whichever are wide enough to click), each with its counts
 * and its place as fractions of the width, and the labels' layout. Columns are whole: the view's ends move out to their
 * column's, so this week is as wide as any other.
 * @returns {{ unit: string, layout: object, columns: Array<{from: string, to: string, left: number, width: number,
 *   todo: number, waiting: number, closed: number}>, max: number }}  `max`: the most open tasks in one column
 */
export function taskStripColumns(counts, view, extent, widthPx) {
  const days = [{ day: extent.first, strokes: 0 }, { day: extent.last, strokes: 0 }];
  const base = stripLayout(days, view, widthPx, extent, (px) => columnUnit(px, TASK_COLUMN_MIN_PX, TASK_COLUMN_MIN_PX));
  const end = base.columns[base.columns.length - 1];
  const layout = { ...base, start: base.columns[0].off, span: end.off + end.len - base.columns[0].off };
  let max = 0;
  let i = 0;
  const list = counts || [];
  const columns = layout.columns.map((c) => {
    const col = { from: c.from, to: c.to, left: (c.off - layout.start) / layout.span, width: c.len / layout.span, todo: 0, waiting: 0, closed: 0 };
    while (i < list.length && list[i].day < c.from) i++;
    for (; i < list.length && list[i].day <= c.to; i++) {
      col.todo += list[i].todo;
      col.waiting += list[i].waiting;
      col.closed += list[i].closed;
    }
    max = Math.max(max, openOf(col));
    return col;
  });
  return { unit: layout.unit, layout, columns, max };
}

const BLOCK_PX = 10; // one task as its own block, its gap included
const MIN_BLOCK_PX = 5;

/**
 * How a column is drawn in `heightPx`: one block per task while the fullest column in view has room for that, else two
 * bars with heights in proportion. A count above zero never draws as nothing.
 * @returns {{ blocks: boolean, unitPx: number, todoPx: number, waitingPx: number }}
 */
export function columnMarks(col, max, heightPx) {
  const unitPx = Math.min(BLOCK_PX, heightPx / Math.max(1, max));
  const px = (n) => (n ? Math.max(4, Math.round(n * unitPx)) : 0);
  return { blocks: unitPx >= MIN_BLOCK_PX, unitPx, todoPx: px(col.todo), waitingPx: px(col.waiting) };
}

/** Rows written in `pick` ({ from, to }, inclusive); every row when nothing is picked. */
export function rowsOnDays(rows, pick) {
  if (!pick) return rows || [];
  return (rows || []).filter((r) => r.day && r.day >= pick.from && r.day <= pick.to);
}

const part = (day, opts) => dayStart(day)?.toLocaleDateString('en-US', opts) || String(day || '');

/** "Dec 16"; "Dec 16, 2025" when that isn't this year. `today` is a day key. */
export function shortDate(day, today) {
  if (!day) return '';
  return part(day, { month: 'short', day: 'numeric', ...(day.slice(0, 4) === String(today).slice(0, 4) ? {} : { year: 'numeric' }) });
}

/** A day or a run of days: "Dec 16", "Dec 8 – 14", "Nov 30 – Dec 6", with the year when it isn't this one. */
export function dayRangeText(from, to, today) {
  if (!to || from === to) return shortDate(from, today);
  if (from.slice(0, 4) !== to.slice(0, 4)) return `${part(from, { month: 'short', day: 'numeric', year: 'numeric' })} – ${part(to, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  const end = from.slice(0, 7) === to.slice(0, 7)
    ? `${Number(to.slice(8))}${to.slice(0, 4) === String(today).slice(0, 4) ? '' : `, ${to.slice(0, 4)}`}`
    : shortDate(to, today);
  return `${part(from, { month: 'short', day: 'numeric' })} – ${end}`;
}

/** "Dec 8 – 14: 2 TODO, 1 WAITING"; closed ones are named only when they are among the tasks shown. */
export function columnTitle(col, today) {
  const bits = [];
  if (col.todo) bits.push(`${col.todo} TODO`);
  if (col.waiting) bits.push(`${col.waiting} WAITING`);
  if (col.closed) bits.push(`${col.closed} closed`);
  return `${dayRangeText(col.from, col.to, today)}: ${bits.join(', ') || 'no open tasks'}`;
}

/** Month names for a strip of days: the first column and each 1st, left out where the month gets too little width. */
export function monthStarts(columns, minFraction = 0) {
  const out = [];
  columns.forEach((c, i) => {
    if (i && c.from.slice(8) !== '01') return;
    out.push({ left: Math.max(0, c.left), text: part(c.from, { month: 'long', ...(c.from.slice(5, 7) === '01' ? { year: 'numeric' } : {}) }) });
  });
  return out.filter((m, i) => (i + 1 < out.length ? out[i + 1].left : 1) - m.left >= minFraction);
}
