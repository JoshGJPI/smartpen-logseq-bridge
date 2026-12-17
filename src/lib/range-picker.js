/**
 * range-picker: the Timeline's one date control (RangeMenu.svelte and the ‹ › beside it): picking a month or a year,
 * stepping the range, and naming it. Local day keys, inclusive ranges, like lib/timeline-range.js.
 *
 * `bounds` are the days a range may take: `{ firstPick, lastPick }` from stripMonths() (the first ink to the last, or
 * today). A month or year is cut to them, so this month ends today.
 */
import { addDays, dayStart } from './timeline.js';
import { monthOf } from './timeline-range.js';
import { nextFeedRange } from './timeline-feed.js';
import { shortRange } from './timeline-span-label.js';

function cut(from, to, bounds) {
  if (!bounds || to < bounds.firstPick || from > bounds.lastPick) return null;
  return { from: from < bounds.firstPick ? bounds.firstPick : from, to: to > bounds.lastPick ? bounds.lastPick : to };
}

const monthRange = (day, bounds) => { const m = monthOf(day); return m ? cut(m.from, m.to, bounds) : null; };
export const yearRange = (year, bounds) => cut(`${year}-01-01`, `${year}-12-31`, bounds);

/** The twelve months of `year`: `range` null where there is nothing to pick, `ink` where something was written. */
export function monthChoices(year, days, bounds) {
  const inked = new Set((days || []).filter((d) => d.strokes > 0).map((d) => d.day.slice(0, 7)));
  return Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    return {
      key,
      label: dayStart(`${key}-01`).toLocaleDateString(undefined, { month: 'short' }),
      ink: inked.has(key),
      range: monthRange(`${key}-01`, bounds)
    };
  });
}

/** 'year' | 'month' when the range is all of one (what there is of it), else null. One day is never a month. */
export function wholeUnit(range, bounds) {
  if (!range || !range.from || range.from === range.to || !bounds) return null;
  const is = (r) => !!r && r.from === range.from && r.to === range.to;
  if (is(monthRange(range.from, bounds))) return 'month';
  return is(yearRange(range.from.slice(0, 4), bounds)) ? 'year' : null;
}

/**
 * The range one step earlier (-1) or later (+1): a month goes to a month, a year to a year, anything else to the same
 * number of days beside it. Null at the ends.
 */
export function stepRange(range, dir, bounds) {
  if (!range || !range.from || !range.to || !bounds) return null;
  if (dir < 0 ? range.from <= bounds.firstPick : range.to >= bounds.lastPick) return null;
  const unit = wholeUnit(range, bounds);
  if (unit === 'month') {
    const m = monthOf(range.from);
    return monthRange(dir < 0 ? addDays(m.from, -1) : addDays(m.to, 1), bounds);
  }
  if (unit === 'year') return yearRange(String(Number(range.from.slice(0, 4)) + dir), bounds);
  const n = nextFeedRange(range.from, range.to, dir > 0 ? 'oldest' : 'newest');
  return n && cut(n.from, n.to, bounds);
}

/** The range for its button: "December", "Oct 2025", "2025", else the days ("Dec 14 to 17"). */
export function rangeName(range, bounds, today) {
  if (!range || !range.from) return '';
  const unit = wholeUnit(range, bounds);
  const year = range.from.slice(0, 4);
  if (unit === 'year') return year;
  if (unit === 'month') {
    return dayStart(range.from).toLocaleDateString(undefined,
      year === String(today || '').slice(0, 4) ? { month: 'long' } : { month: 'short', year: 'numeric' });
  }
  return shortRange(range.from, range.to, today);
}
