/**
 * timeline-place — where the Timeline feed is, and where it is asked to go (v4.0.0, V4-25).
 * Pure: no stores, no DOM. The stores are in stores/timeline.js (timelinePlace,
 * timelineFocus, timelinePickedRange, timelineShowOnce).
 *
 * - A PLACE is `{ feedKey, range: {from, to}, picked, day, card }`: the feed's key
 *   (near end of the range, order, filters), the day at the top of its viewport, and
 *   the card last opened (`{ startTime, book, pageId }`). The feed goes back to it on
 *   its next mount when the key still matches, and Back restores it with the range.
 * - A FOCUS is `{ n, day, startTime, book, pageId, at }`: a request to scroll to and
 *   outline one sitting (Back to the card opened, a click on ink in the Library).
 *   The card whose sitting holds `startTime` answers it once, while it is fresh.
 * - The PICKED range is the one the user chose; endless scroll widens the range
 *   without changing it, so the head can say "grown by scrolling" and offer Back.
 *
 * Tested in src/lib/__tests__/timeline-place.test.js.
 */

/** How long a focus request waits for its card (a day must load first). */
export const FOCUS_FRESH_MS = 10000;

/** A sitting started this close to the focus time still counts as it (the Library groups ink by its own rule). */
const FOCUS_SLACK_MS = 60 * 1000;

/**
 * The feed's identity: the day it opens on (the range's near end), the order and the filters.
 * Growing the FAR end keeps the key, so a place survives endless scroll.
 */
export function feedKeyOf({ range, order, excluded = [], typeExcluded = [], tags = [] }) {
  const nearEnd = order === 'oldest' ? range?.from : range?.to;
  const books = [...excluded, ...typeExcluded].map(String).sort().join(',');
  const chosen = [...tags].map(String).sort().join(',');
  return `${nearEnd || ''}|${order}|${books}#${chosen}`;
}

/** True when a saved place belongs to the feed as it is now (same key, a day to go to). */
export function placeMatches(place, feedKey) {
  return !!(place && place.day && place.feedKey && place.feedKey === feedKey);
}

/**
 * Does this sitting answer the focus? Its time span holds `startTime` (with a
 * minute's slack), and when the focus names a page, the sitting touched it.
 * @param {{startTime: number, endTime: number, parts?: Array<{book: string, pageId: string}>}} session
 * @param {{startTime?: number, book?: string, pageId?: string}|null} focus
 */
export function sessionMatchesFocus(session, focus) {
  if (!session || !focus) return false;
  const t = Number(focus.startTime);
  if (!Number.isFinite(t)) return false;
  if (t < session.startTime - FOCUS_SLACK_MS || t > session.endTime + FOCUS_SLACK_MS) return false;
  if (focus.book == null || focus.pageId == null) return true;
  return (session.parts || []).some((p) => String(p.book) === String(focus.book) && String(p.pageId) === String(focus.pageId));
}

/** True while a focus request is recent enough to act on. */
export function focusFresh(focus, now = Date.now()) {
  return !!(focus && focus.n && Number.isFinite(focus.at) && now - focus.at <= FOCUS_FRESH_MS);
}

/**
 * The range the user picked, when scrolling has widened the range beyond it
 * (the range still contains it, and is not equal to it); else null.
 */
export function grownFrom(picked, range) {
  if (!picked || !picked.from || !picked.to || !range || !range.from || !range.to) return null;
  if (picked.from === range.from && picked.to === range.to) return null;
  if (range.from > picked.from || range.to < picked.to) return null;
  return { from: picked.from, to: picked.to };
}

function findEntry(index, book, pageId) {
  const pages = index && index.pages;
  if (!pages) return null;
  for (const [key, p] of Object.entries(pages)) {
    if (p && String(p.book) === String(book) && String(p.pageId != null ? p.pageId : p.page) === String(pageId)) {
      return { key, entry: p };
    }
  }
  return null;
}

const inkOn = (entry, day) => !!(entry && entry.days && (entry.days[day] || 0) > 0);

/**
 * True when the page has ink in the raw index but the filters leave it out. With a `day`, also when
 * the filtered entry has no ink on that day although the raw one has (v4.0.0 review fix: under a tag
 * filter the page stays in the index with only its blocks' days, so a click on ink outside the blocks
 * landed on nothing and "Show it this time" never appeared).
 */
export function pageHiddenByFilter(rawIndex, filteredIndex, book, pageId, day = null) {
  if (book == null || pageId == null) return false;
  const raw = findEntry(rawIndex, book, pageId);
  if (!raw) return false;
  const shown = findEntry(filteredIndex, book, pageId);
  if (!shown) return true;
  return !!day && inkOn(raw.entry, day) && !inkOn(shown.entry, day);
}

/**
 * The filtered index with one page put back whole from the raw one ("Show it this
 * time"). Same object when there is nothing to add.
 */
export function withPageShown(filteredIndex, rawIndex, page) {
  if (!filteredIndex || !page) return filteredIndex;
  const found = findEntry(rawIndex, page.book, page.pageId);
  if (!found) return filteredIndex;
  const shown = findEntry(filteredIndex, page.book, page.pageId);
  // Already there whole (or, without a day, there at all): nothing to add. A page narrowed to its
  // blocks that lacks the asked day is replaced by its whole entry (review fix).
  if (shown && !(page.day && inkOn(found.entry, page.day) && !inkOn(shown.entry, page.day))) return filteredIndex;
  if (shown && shown.key !== found.key) {
    const pages = { ...(filteredIndex.pages || {}) };
    delete pages[shown.key];
    return { ...filteredIndex, pages: { ...pages, [found.key]: found.entry } };
  }
  return { ...filteredIndex, pages: { ...(filteredIndex.pages || {}), [found.key]: found.entry } };
}
