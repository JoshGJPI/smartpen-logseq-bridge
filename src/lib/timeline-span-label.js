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
