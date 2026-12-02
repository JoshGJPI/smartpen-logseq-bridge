/**
 * feed-date-marks — date marks on the Timeline feed's strips (v4.5.0,
 * docs/DATE-REFS-SPEC.md D7 as revised). Pure.
 *
 * The marks are the reader's (lib/viewer/date-ink.js): a page's date phrases from
 * its own lines, anchored on its RAW capture-date index entry, put on the ink only
 * on a trustworthy page. FeedDay computes them once per page from the doc it has
 * already read; each FeedPart then shows
 *   - collapsed: only the marks whose ink is in the sitting's own strokes
 *     (`marksInSitting`), so a strip never underlines grey ink of another sitting;
 *   - expanded to the whole page: every mark on the page.
 * Marks that can't be put on the ink are left out here: the feed has no "N dates
 * not marked" list (the reader does).
 *
 * Tested in `src/lib/__tests__/feed-date-marks.test.js`.
 */
import { docDateRefs, pageDateMarks } from './date-ink.js';
import { isTrustworthyTranscript } from './ink-text.js';

/**
 * A page's drawable date marks for the feed: `pageDateMarks()` entries with ink, reading order.
 * A page with no date phrase costs one text scan of its lines; an untrusted page draws none.
 *
 * @param {Object|null} doc  the PageDoc the feed read
 * @param {Object|null} entry  the page's RAW `timelineIndex.pages` entry (never a tag-scoped one)
 * @param {{rotation?: number, trusted?: boolean}} [opts]  trusted: defaults to isTrustworthyTranscript(doc)
 * @returns {Array}
 */
export function feedPageMarks(doc, entry, { rotation = 0, trusted } = {}) {
  if (!doc) return [];
  const refs = docDateRefs(doc, entry);
  if (!refs.length) return [];
  const ok = trusted === undefined ? isTrustworthyTranscript(doc) : !!trusted;
  if (!ok) return [];
  return pageDateMarks(doc, refs, { trusted: true, rotation })
    .filter((m) => m.ink && m.ink.shapes && m.ink.shapes.length);
}

/**
 * The marks a collapsed strip shows: those with at least half of their ink in the sitting's
 * strokes (a date phrase is written in one go; half allows a stroke added later, such as a
 * correction, without underlining another sitting's ink).
 *
 * @param {Array} marks  feedPageMarks() of the page
 * @param {Iterable<{id: string}|string>} strokes  the sitting's strokes on this page (objects or ids)
 */
export function marksInSitting(marks, strokes) {
  if (!marks || !marks.length || !strokes) return [];
  const ids = new Set();
  for (const s of strokes) {
    const id = typeof s === 'string' ? s : s && s.id;
    if (id) ids.add(id);
  }
  if (!ids.size) return [];
  return marks.filter((m) => {
    const own = (m.ink && m.ink.ids) || [];
    if (!own.length) return false;
    let n = 0;
    for (const id of own) if (ids.has(id)) n++;
    return n * 2 >= own.length;
  });
}

/**
 * Each strip's marks: a collapsed part draws one SVG per band of the sitting, and a mark goes to
 * the first band whose drawn strokes hold at least half its ink (`marksInSitting`), so it is drawn,
 * focused and tabbed to once.
 *
 * @param {Array} marks
 * @param {Array<Iterable<{id: string}|string>>} viewStrokes  per view, the strokes it draws
 * @returns {Array<Array>} one list per view
 */
export function marksByView(marks, viewStrokes) {
  const out = (viewStrokes || []).map(() => []);
  if (!marks || !marks.length || !out.length) return out;
  const sets = viewStrokes.map((list) => new Set([...(list || [])].map((s) => (typeof s === 'string' ? s : s && s.id))));
  for (const m of marks) {
    const at = sets.findIndex((ids) => marksInSitting([m], ids).length);
    if (at >= 0) out[at].push(m);
  }
  return out;
}
