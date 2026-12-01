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
