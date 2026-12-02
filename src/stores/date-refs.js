/**
 * Date refs store (v4.2.0, docs/DATE-REFS-SPEC.md 1.3): the dates written in the notes
 * ("tomorrow", "Friday", "12/14"), resolved against the day each line was written.
 *
 * Derived from what is already in memory, never a page read:
 *   - the scan records' `transcriptionText` (one row per transcript line), and
 *   - the capture-date index: the RAW `timelineIndex` for each line's anchor (its entry's `days`,
 *     `lineDays` and `linked`; lib/date-refs.js lineAnchors, rules 1–3), because a tag filter's
 *     scoped entry has other days; and `timelineIndexFiltered` for which pages a DAY lists, as
 *     every derived timeline store must.
 *
 * `refsByPage` covers every page (the Tasks view is not a Timeline view, as `libraryPageDates`);
 * `refsByDay` only the pages the Timeline's filters leave in. A page's refs are parsed once and kept
 * while its record's `lastUpdated` and its index entry's `mtimeMs` and `linked` stay the same.
 */
import { derived } from 'svelte/store';
import { savedPages } from './saved-pages.js';
import { timelineIndex, timelineIndexFiltered } from './timeline.js';
import { pageDateRefs, refsByDayOf } from '$lib/date-refs.js';

const cache = new Map(); // pageKey → { sig, refs }

const keyOf = (r) => `${r.book}/${r.pageId != null ? r.pageId : r.page}`;

/** `"<bookKey>/<pageId>"` → that page's refs (pageDateRefs), only pages that have one. */
export const refsByPage = derived([savedPages, timelineIndex], ([$pages, $index]) => {
  const entries = ($index && $index.pages) || {};
  const out = new Map();
  const seen = new Set();
  for (const r of $pages || []) {
    if (!r || !r.transcriptionText) continue;
    const key = keyOf(r);
    seen.add(key);
    const entry = entries[key] || null;
    const sig = `${r.lastUpdated || ''}|${entry ? entry.mtimeMs : ''}|${entry ? entry.linked : ''}|${entry && entry.lineDays ? entry.lineDays.length : ''}`;
    let hit = cache.get(key);
    if (!hit || hit.sig !== sig || hit.text !== r.transcriptionText) {
      hit = { sig, text: r.transcriptionText, refs: pageDateRefs(r, entry) };
      cache.set(key, hit);
    }
    if (hit.refs.length) out.set(key, hit.refs);
  }
  for (const key of [...cache.keys()]) if (!seen.has(key)) cache.delete(key);
  return out;
});

/** Day key → refs pointing at it (`{ pageKey, ...ref }`), pages the Timeline's filters leave in. */
export const refsByDay = derived([refsByPage, timelineIndexFiltered], ([$byPage, $filtered]) => {
  const keep = ($filtered && $filtered.pages) || {};
  return refsByDayOf($byPage, (pageKey) => !!keep[pageKey]);
});

/** Forget parsed refs (a data-folder change). */
export function clearDateRefs() {
  cache.clear();
}
