/**
 * timeline-filters.js: the Timeline's active filters as chips (v3.31.0, V4-11, decision D4).
 *
 * The book, type and tag filters persist differently (book exclusions and the type survive a restart,
 * tags don't) and the app opens on the Timeline, so a filter kept from last time could hide today's ink
 * behind a button that still read "All books". Now the button says "Filter (n)", every active filter is
 * a chip under the head with ×, and one "Clear filters" clears them all (also offered by the empty
 * message). Book exclusions are still remembered (D4); they are just always visible.
 *
 * The default day is picked from the index with the book AND type filters applied, so the feed never
 * opens on a day the type filter empties.
 */
/**
 * @param {object} s
 * @param {Array<{book: string}>} s.books  the notebooks the filter lists (timelineBooks)
 * @param {Set<string>} s.excluded  book keys left out by hand
 * @param {string|null} s.typeFilter  the notebook-type filter, null for none
 * @param {Set<string>} s.tags  chosen tags
 * @param {(book: string) => string} [s.bookName]
 * @param {(type: string) => string} [s.typeName]
 * @param {(tag: string) => string} [s.tagName]
 * @returns {Array<{ id: string, kind: 'books'|'type'|'tag', value: string|null, label: string, title: string }>}
 */
export function timelineFilterChips({
  books = [], excluded = new Set(), typeFilter = null, tags = new Set(),
  bookName = (b) => `B${b}`, typeName = (t) => t, tagName = (t) => t
} = {}) {
  const chips = [];
  if (typeFilter) {
    chips.push({ id: 'type', kind: 'type', value: typeFilter, label: typeName(typeFilter), title: 'Notebook type filter: × shows every type' });
  }
  const keys = (books || []).map((b) => String(b.book));
  const left = keys.filter((k) => excluded && excluded.has(k));
  if (left.length) {
    const kept = keys.filter((k) => !excluded.has(k));
    const label = kept.length === 1 ? `Only ${bookName(kept[0])}`
      : left.length === 1 ? `Not ${bookName(left[0])}`
        : `${kept.length} of ${keys.length} notebooks`;
    chips.push({
      id: 'books', kind: 'books', value: null, label,
      title: `Left out: ${left.map(bookName).join(', ')}. Kept from last time until cleared; × shows every notebook`
    });
  }
  for (const t of [...(tags || [])].sort()) {
    chips.push({ id: `tag:${t}`, kind: 'tag', value: t, label: tagName(t), title: 'Only this tag’s blocks: × removes it' });
  }
  return chips;
}

/** "Filter" / "Filter (2)". */
export const filterButtonLabel = (n) => (n ? `Filter (${n})` : 'Filter');

