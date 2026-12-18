/** lib/task-strip.js: the Tasks view's strip of open tasks by the day they were written. */
import { describe, it, expect } from 'vitest';
import { waitingFor } from '$lib/task-strip.js';
import {
  withWrittenDays, countByDay, oldestOpenDay, taskStripExtent, modeView, viewWithDay, keepView, viewAtEnd, outsideView, stepView,
  taskStripColumns, columnMarks, rowsOnDays, shortDate, dayRangeText, columnTitle, monthStarts
} from '$lib/task-strip.js';
import { stateCountText, groupTaskRows } from '$lib/tasks.js';

const TODAY = '2026-12-16';
const row = (day, state = 'todo', extra = {}) => ({ day, lastDay: day, state, ...extra });

describe('withWrittenDays', () => {
  const rec = { book: '901', pageId: '5', transcriptionText: 'Head\n  a\n  b', tasks: [{ id: 'a', lineIndex: 1 }, { id: 'b', lineIndex: 2 }] };
  const rows = [
    { book: '901', pageId: '5', order: 0, day: '2026-12-01', lastDay: '2026-12-04' },
    { book: '901', pageId: '5', order: 1, day: '2026-12-01', lastDay: '2026-12-04' }
  ];
  const entry = { linked: true, days: { '2026-12-01': 5, '2026-12-04': 3 }, lineDays: [0, 0, 1] };

  it('gives each task its own line’s day', () => {
    expect(withWrittenDays(rows, [rec], { '901/5': entry }).map((r) => [r.day, r.lastDay])).toEqual([
      ['2026-12-01', '2026-12-01'], ['2026-12-04', '2026-12-04']
    ]);
  });
  it('keeps the page’s days when the links are not trusted, the index is missing or the line has no ink', () => {
    expect(withWrittenDays(rows, [rec], { '901/5': { ...entry, linked: false } })).toEqual(rows);
    expect(withWrittenDays(rows, [rec], {})).toEqual(rows);
    expect(withWrittenDays(rows, [rec], null)).toBe(rows);
    expect(withWrittenDays(rows, [rec], { '901/5': { ...entry, lineDays: [0, null, 1] } })[0]).toBe(rows[0]);
  });
  it('keeps rows with no line index, and undated rows', () => {
    const bare = { ...rec, tasks: [{ id: 'a' }, { id: 'b' }] };
    expect(withWrittenDays(rows, [bare], { '901/5': entry })).toEqual(rows);
    expect(withWrittenDays([{ book: '1', pageId: '1', order: 0, day: null, lastDay: null }], [], {})[0].day).toBe(null);
  });
});

describe('counts', () => {
  it('counts by day and state, ascending, without undated rows', () => {
    expect(countByDay([row('2026-12-16'), row('2026-12-14', 'waiting'), row('2026-12-16', 'done'), row('2026-12-16'), row(null)])).toEqual([
      { day: '2026-12-14', todo: 0, waiting: 1, closed: 0 }, { day: '2026-12-16', todo: 2, waiting: 0, closed: 1 }
    ]);
    expect(countByDay(null)).toEqual([]);
  });
  it('the oldest open day skips days with only closed tasks', () => {
    expect(oldestOpenDay(countByDay([row('2025-01-02', 'done'), row('2025-03-04', 'waiting'), row(TODAY)]))).toBe('2025-03-04');
    expect(oldestOpenDay([])).toBe(null);
  });
  it('writes states in chip order and leaves out the empty ones', () => {
    expect(stateCountText([row(TODAY, 'waiting'), row(TODAY), row(TODAY)])).toBe('2 TODO, 1 WAITING');
    expect(stateCountText([row(TODAY, 'done')])).toBe('1 DONE');
    expect(stateCountText([])).toBe('');
  });
});

describe('the view', () => {
  const outside = (view) => outsideView(counts, taskStripColumns(counts, view, extent, 1000).columns);
  const old = [row('2024-12-17'), row('2026-11-01'), row(TODAY)];
  const extent = taskStripExtent(old, TODAY);
  const counts = countByDay(old);

  it('covers at least a month, up to today, and from the oldest task', () => {
    expect(taskStripExtent([], TODAY)).toEqual({ first: '2026-11-09', last: TODAY, totalDays: 38 });
    expect(extent).toEqual({ first: '2024-12-17', last: TODAY, totalDays: 730 });
  });
  it('a mode ends today', () => {
    expect(modeView('month', extent)).toMatchObject({ start: 692, span: 38 });
    expect(modeView('year', extent)).toMatchObject({ start: 365, span: 365 });
    expect(modeView('all', extent)).toMatchObject({ start: 0, span: 730 });
    expect(modeView('year', taskStripExtent([], TODAY))).toMatchObject({ start: 0, span: 38 });
  });
  it('counts open tasks outside the view', () => {
    expect(outside(modeView('month', extent))).toEqual({ earlier: 2, later: 0 });
    expect(outside(modeView('all', extent))).toEqual({ earlier: 0, later: 0 });
    expect(outsideView(counts, [])).toEqual({ earlier: 0, later: 0 });
  });
  it('steps a screen at a time, and over empty stretches to the next open task', () => {
    const month = modeView('month', extent);
    const a = stepView(-1, month, counts, extent);
    expect(outside(a)).toEqual({ earlier: 1, later: 1 });
    const b = stepView(-1, a, counts, extent);
    expect(b.start).toBe(0);
    const c = stepView(1, b, counts, extent);
    expect(outside(c)).toEqual({ earlier: 1, later: 1 });
  });
  it('brings a day into view, and leaves a view that has it alone', () => {
    const month = modeView('month', extent);
    expect(viewWithDay(month, '2026-12-01', extent)).toBe(month);
    expect(viewWithDay(month, '2024-12-17', extent).start).toBe(0);
  });
  it('keeps the zoom when the rows change', () => {
    const small = taskStripExtent([], TODAY);
    const shrunk = keepView(modeView('year', extent), 'year', small, true);
    expect(shrunk.span).toBe(38);
    expect(keepView(shrunk, 'year', extent, true)).toMatchObject({ start: 365, span: 365 });
    expect(keepView(modeView('all', small), 'all', extent)).toMatchObject({ start: 0, span: 730 });
    expect(keepView({ first: extent.first, start: 100, span: 38 }, 'month', taskStripExtent([row('2024-12-27')], TODAY))).toMatchObject({ start: 90, span: 38 });
    expect(keepView({ first: small.first, start: 8, span: 30 }, null, extent, true)).toMatchObject({ start: 700, span: 30 });
    expect(viewAtEnd(modeView('month', extent), extent)).toBe(true);
    expect(viewAtEnd({ start: 0, span: 38 }, extent)).toBe(false);
  });
});

describe('columns', () => {
  const rows = [row('2026-12-14'), row('2026-12-15', 'waiting'), row('2026-12-16'), row('2026-12-16', 'done')];
  const extent = taskStripExtent([...rows, row('2020-01-01', 'done')], TODAY);
  const counts = countByDay(rows);
  const cols = (mode, px) => taskStripColumns(counts, modeView(mode, extent), extent, px);

  it('uses days, then weeks, then months, as room runs out', () => {
    expect(cols('month', 1000).unit).toBe('day');
    expect(cols('year', 1000).unit).toBe('week');
    expect(cols('all', 1000).unit).toBe('month');
  });
  it('puts each task in its column whatever the unit', () => {
    const month = cols('month', 1000);
    expect(month.columns.length).toBe(38);
    expect(month.columns[37]).toMatchObject({ from: TODAY, to: TODAY, todo: 1, waiting: 0, closed: 1 });
    expect(month.max).toBe(1);
    const year = cols('year', 1000);
    expect(year.columns[year.columns.length - 1]).toMatchObject({ from: '2026-12-14', todo: 2, waiting: 1, closed: 1 });
    expect(year.max).toBe(3);
  });
  it('shows whole weeks at both ends', () => {
    const { columns, layout } = cols('year', 1000);
    expect(columns[0].left).toBe(0);
    const last = columns[columns.length - 1];
    expect(last.to).toBe('2026-12-20');
    expect(last.left + last.width).toBeCloseTo(1);
    expect(new Set(columns.map((c) => c.width.toFixed(6))).size).toBe(1);
    expect(layout.span).toBe(columns.length * 7);
  });
  it('draws blocks while they fit, else bars that never vanish', () => {
    expect(columnMarks({ todo: 2, waiting: 1 }, 4, 40)).toMatchObject({ blocks: true, unitPx: 10 });
    const bars = columnMarks({ todo: 1, waiting: 0 }, 60, 40);
    expect(bars).toMatchObject({ blocks: false, todoPx: 4, waitingPx: 0 });
    expect(columnMarks({ todo: 0, waiting: 0 }, 0, 40)).toMatchObject({ todoPx: 0, waitingPx: 0 });
  });
  it('names months where they start, unless there is no room', () => {
    expect(monthStarts(cols('month', 1000).columns).map((m) => m.text)).toEqual(['November', 'December']);
    expect(monthStarts([{ from: '2026-12-31', left: 0 }, { from: '2027-01-01', left: 0.03 }], 0.1).map((m) => m.text)).toEqual(['January 2027']);
  });
});

describe('picking and words', () => {
  it('keeps the rows of the picked days, never undated ones', () => {
    const rows = [row('2026-12-01'), row('2026-12-08'), row('2026-12-14'), row(null)];
    expect(rowsOnDays(rows, null)).toBe(rows);
    expect(rowsOnDays(rows, { from: '2026-12-08', to: '2026-12-14' })).toHaveLength(2);
  });
  it('writes days with a year only when it isn’t this one', () => {
    expect(shortDate('2026-12-16', TODAY)).toBe('Dec 16');
    expect(shortDate('2025-01-02', TODAY)).toBe('Jan 2, 2025');
    expect(dayRangeText('2026-12-08', '2026-12-14', TODAY)).toBe('Dec 8 – 14');
    expect(dayRangeText('2026-11-30', '2026-12-06', TODAY)).toBe('Nov 30 – Dec 6');
    expect(dayRangeText('2025-03-03', '2025-03-09', TODAY)).toBe('Mar 3 – 9, 2025');
    expect(dayRangeText('2025-12-29', '2026-01-04', TODAY)).toBe('Dec 29, 2025 – Jan 4, 2026');
  });
  it('says what a column holds', () => {
    expect(columnTitle({ from: TODAY, to: TODAY, todo: 2, waiting: 1, closed: 0 }, TODAY)).toBe('Dec 16: 2 TODO, 1 WAITING');
    expect(columnTitle({ from: TODAY, to: TODAY, todo: 0, waiting: 0, closed: 0 }, TODAY)).toBe('Dec 16: no open tasks');
  });
});

describe('days waiting and the order by day written', () => {
  const w = (day, lastDay = day, state = 'waiting') => waitingFor({ state, day, lastDay }, '2026-12-17');

  it('counts from the day written, only for WAITING', () => {
    expect(w('2026-12-17')).toEqual({ days: 0, atLeast: false, text: 'today' });
    expect(w('2026-12-16').text).toBe('1 day');
    expect(w('2026-10-31').text).toBe('47 days');
    expect(w('2026-12-01', '2026-12-04')).toEqual({ days: 13, atLeast: true, text: '13+ days' });
    expect(w('2026-12-01', '2026-12-16').text).toBe('1+ days');
    expect(w(null)).toBe(null);
    expect(w('2026-12-18')).toBe(null);
    expect(w('2026-12-01', '2026-12-01', 'todo')).toBe(null);
  });

  const rows = [['a', '2026-12-03', '9021-014'], ['b', null, '9021-014'], ['c', '2026-11-01', '9108-002'], ['d', '2026-12-10', '9108-002']]
    .map(([lineId, day, project], order) => ({ lineId, day, project, order, book: '9', pageId: '1', people: [] }));
  const ids = (by, sort) => groupTaskRows(rows, by, sort).map((g) => g.rows.map((r) => r.lineId).join(''));

  it('oldest first inside groups, and across projects in one list', () => {
    expect(ids('project', 'oldest')).toEqual(['ab', 'cd']);
    expect(ids('none', 'oldest')).toEqual(['cadb']);
    expect(ids('none', 'written')).toEqual(['dacb']);
    expect(groupTaskRows(rows, 'none')[0].label).toBe('All tasks');
    expect(ids('date', 'oldest')).toEqual(['c', 'a', 'd', 'b']);
    expect(ids('date', 'written')).toEqual(['d', 'a', 'c', 'b']);
  });
});
