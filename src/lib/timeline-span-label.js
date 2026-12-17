/**
 * timeline-span-label.js - the Timeline feed's date-range wording (pure).
 * Split out of TimelineFeed.svelte (v4.0.0, no behaviour change).
 */
import { dayStart } from './timeline.js';

/** "3 – 5 November 2026" for two day keys, or '' when either is not a day. */
export function spanLabel(from, to, opts) {
  const a = dayStart(from), b = dayStart(to);
  if (!a || !b) return '';
  try {
    return new Intl.DateTimeFormat(undefined, opts).formatRange(a, b);
  } catch {
    return `${a.toLocaleDateString(undefined, opts)} – ${b.toLocaleDateString(undefined, opts)}`;
  }
}

/** A short range for a button: "Dec 10 to 16", "Nov 28 to Dec 4", with the year(s) when not `today`'s. */
export function shortRange(from, to, today) {
  const year = String(today || '').slice(0, 4);
  const opts = { month: 'short', day: 'numeric' };
  if (!from || !to || from.slice(0, 4) !== year || to.slice(0, 4) !== year) opts.year = 'numeric';
  return spanLabel(from, to, opts).replace(/\s*–\s*/, ' to ');
}

/** A day's number for the margin: "16". */
export function dayNumber(day) {
  const d = dayStart(day);
  return d ? String(d.getDate()) : '';
}

/**
 * The words beside that number: the weekday, and what else places the day: "Today", else its month, with the year
 * when it isn't `today`'s.
 * @returns {{ weekday: string, when: string }}
 */
export function dayWords(day, today) {
  const d = dayStart(day);
  if (!d) return { weekday: String(day || ''), when: '' };
  const sameYear = String(today || '').slice(0, 4) === day.slice(0, 4);
  return {
    weekday: d.toLocaleDateString(undefined, { weekday: 'long' }),
    when: day === today ? 'Today' : d.toLocaleDateString(undefined, sameYear ? { month: 'long' } : { month: 'long', year: 'numeric' })
  };
}
