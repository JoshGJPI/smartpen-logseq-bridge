/**
 * global-search — the header search (Ctrl K) over pages, notebooks and days
 * (reading-first package E). Pure: no DOM, no stores, no I/O.
 *
 * Same matching as Transcripts → Search (`transcript-search.js`): the query's
 * words, each matched as part of any word on the page, ranked by how many
 * match. The difference is cost: `searchPages` re-tokenizes every transcript on
 * every query, so this module builds the tokens once per scan
 * (`buildSearchIndex`, rebuilt only when `savedPages` changes) and a keystroke
 * only scans prepared strings.
 *
 * Everything comes from the metadata-only scan (`transcriptionText` rides on
 * each record) and the capture-date index. Nothing here reads a page; the line
 * to highlight in the reader is picked once the page is open
 * (`matchingLineId`, against the doc the reader already loaded).
 *
 * Tested in `src/lib/__tests__/global-search.test.js`.
 */

import { tokenize, highlightMatches } from './transcript-search.js';
import { filterTranscriptionProperties } from '../utils/formatting.js';
import { isTypingTarget } from './left-panel.js';
import { matchNotebooks, matchTags, facetPages } from './search-query.js';
import { pageKeyOf } from './library-home.js';
import { pagesOnDay } from './timeline.js';
import { sketchEntries, matchSketches } from './sketch-search.js';

export const LIMITS = { pages: 30, notebooks: 6, days: 6, tags: 6, sketches: 12 };

const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

/**
 * Prepare every transcribed page for searching. One entry per record with a
 * transcript; `hay` is its tokens joined by spaces (no token contains one, so a
 * query word found in `hay` is part of a single page word, as in searchPages).
 *
 * @param {Array<object>} records  `savedPages`
 * @returns {Array<{record: object, key: string, hay: string, words: Set<string>, lines: string[]}>}
 */
export function buildSearchIndex(records) {
  const out = [];
  for (const r of records || []) {
    if (!r || !r.transcriptionText) continue;
    const words = tokenize(r.transcriptionText);
    const lines = filterTranscriptionProperties(r.transcriptionText)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    out.push({ record: r, key: pageKeyOf(r.book, idOf(r)), hay: ` ${[...words].join(' ')} `, words, lines });
  }
  return out;
}

/** How many query tokens a line contains (case-insensitive substring). */
function lineHits(line, tokens) {
  const low = line.toLowerCase();
  let n = 0;
  for (const t of tokens) if (low.includes(t)) n++;
  return n;
}

/** The line with the most query tokens (first wins), or ''. */
export function bestLine(lines, tokens) {
  let best = '';
  let bestN = 0;
  for (const l of lines || []) {
    const n = lineHits(l, tokens);
    if (n > bestN) { best = l; bestN = n; }
  }
  return best;
}

/**
 * The transcript line a search hit means, for the reader's highlight: the line
 * with the most query tokens, or null when none has any.
 *
 * @param {Array<{id: string, text: string}>} lines  the open doc's transcript lines
 * @param {string[]} tokens
 * @returns {string|null}
 */
export function matchingLineId(lines, tokens) {
  if (!Array.isArray(tokens) || !tokens.length) return null;
  let best = null;
  let bestN = 0;
  for (const l of lines || []) {
    if (!l || !l.id || !l.text) continue;
    const n = lineHits(l.text, tokens);
    if (n > bestN) { best = l.id; bestN = n; }
  }
  return best;
}

/**
 * Page hits for some query tokens, ranked: more query words matched first,
 * then more of them matched as whole words, then most recently written.
 *
 * @param {ReturnType<typeof buildSearchIndex>} index
 * @param {string[]} tokens
 * @param {{dates?: Map, only?: Set<string>|null}} [opts]  `only`: page keys to keep
 */
export function searchIndex(index, tokens, { dates = null, only = null } = {}) {
  if (!tokens || !tokens.length) return [];
  const hits = [];
  for (const e of index || []) {
    if (only && !only.has(e.key)) continue;
    let score = 0;
    let whole = 0;
    for (const t of tokens) {
      if (!e.hay.includes(t)) continue;
      score++;
      if (e.words.has(t)) whole++;
    }
    if (!score) continue;
    const d = dates && dates.get(e.key);
    hits.push({ entry: e, score, whole, lastMs: d ? d.lastMs ?? 0 : 0 });
  }
  hits.sort((a, b) => b.score - a.score || b.whole - a.whole || b.lastMs - a.lastMs);
  return hits;
}

/** Every scan record by page key ("388v2/151b"), for results found by date. */
export function recordsByKey(records) {
  const m = new Map();
  for (const r of records || []) if (r) m.set(pageKeyOf(r.book, idOf(r)), r);
  return m;
}

/**
 * Run a parsed query over everything and group the results.
 *
 * - **Days**: each day the query names that has ink (in the filtered index, so
 *   a Day result agrees with the Timeline it opens).
 * - **Pages**: transcript matches for the words; when the query also names
 *   days, only pages written on them. A query that is only a date lists the
 *   pages written that day.
 * - **Notebooks**: names or keys matching the words (`matchNotebooks`).
 * - **Tags** (v3.1.0): page tags matching the text (`matchTags`), always the
 *   group just above Pages.
 * - **Facets** (v3.22.0, `person:` `topic:` `project:` `type:` `is:`): Pages
 *   keeps only pages carrying a tag each facet names (`facetPages`), and those
 *   tags lead the Tags group. Facets with no words list the pages themselves,
 *   most recently written first.
 *
 * - **Sketches** (v3.24.0, lib/sketch-search.js): with `has:sketch`, every
 *   sketch the words and facets name (by label, or by its tags from block
 *   scope), and Pages keeps only pages with a sketch; without it, sketches
 *   whose label holds every word. Always the first group.
 *
 * `order` puts the group the query is most clearly about first: Days for a
 * date-only query, Notebooks when a notebook is named exactly, else Pages.
 *
 * @param {{text: string, tokens: string[], days: string[]}} q  from parseSearchQuery
 * @param {{index: Array, notebooks: Array<{book: string, name: string}>,
 *          timeline?: Object|null, dates?: Map|null, records?: Map|null,
 *          tags?: Array<{tag: string, pages: number}>, pageTags?: Record<string, string[]>,
 *          info?: Record<string, object>}} ctx
 *   `timeline` is the FILTERED capture-date index; `dates` is pageDates() of it;
 *   `records` maps every page key to its scan record (`recordsByKey`);
 *   `pageTags` and `info` are the tags sidecar (facets, label / alias matches);
 *   `limits` overrides LIMITS per group (the panel's Search tab passes
 *   `{ pages: Infinity }`, v4.1.0)
 * @returns {{pages: Array, notebooks: Array, days: Array, tags: Array, order: string[], total: number,
 *            pagesTotal: number}}  `pagesTotal`: page hits before the cap
 */
export function runSearch(q, { index, notebooks, timeline = null, dates = null, records = null, tags = [], pageTags = {}, info = {}, blocks = {}, scopeLines = null, limits = null }) {
  const empty = { pages: [], notebooks: [], days: [], tags: [], sketches: [], order: ['tags', 'pages', 'notebooks', 'days'], total: 0, pagesTotal: 0 };
  const cap = { ...LIMITS, ...(limits || {}) };
  const facets = (q && q.facets) || [];
  const hasSketch = !!(q && (q.has || []).includes('sketch'));
  if (!q || (!facets.length && !hasSketch && !q.tokens.length && !q.days.length && q.text.length < 2)) return empty;
  const fac = facetPages(facets, pageTags, info);

  // Days, and which pages they hold.
  const days = [];
  let onDays = null;
  if (q.days.length) {
    onDays = new Map();
    for (const day of q.days) {
      const entries = timeline ? pagesOnDay(timeline, day) : [];
      if (!entries.length) continue;
      let strokes = 0;
      for (const e of entries) {
        strokes += e.strokes;
        const k = pageKeyOf(e.book, e.pageId);
        onDays.set(k, Math.max(onDays.get(k) || 0, e.strokes));
      }
      days.push({ day, pages: entries.length, strokes });
    }
  }

  // Pages: words, then days, then facets narrow them; has:sketch keeps pages with a sketch.
  let only = onDays ? new Set(onDays.keys()) : null;
  if (fac.keys) only = only ? new Set([...only].filter((k) => fac.keys.has(k))) : fac.keys;
  const allRecords = records ? [...records.values()] : (index || []).map((e) => e.record);
  if (hasSketch) {
    const withSketch = new Set(allRecords.filter((r) => r && Array.isArray(r.sketches) && r.sketches.length)
      .map((r) => pageKeyOf(r.book, idOf(r))));
    only = only ? new Set([...only].filter((k) => withSketch.has(k))) : withSketch;
  }
  let pages;
  if (q.tokens.length) {
    pages = searchIndex(index, q.tokens, { dates, only }).map((h) => ({
      record: h.entry.record,
      key: h.entry.key,
      score: h.score,
      snippet: bestLine(h.entry.lines, q.tokens) || h.entry.lines[0] || ''
    }));
  } else if (onDays) {
    // Untranscribed pages count too, so look records up in the whole scan.
    const entries = new Map((index || []).map((e) => [e.key, e]));
    pages = [...onDays.entries()]
      .filter(([key]) => !only || only.has(key))
      .sort((a, b) => b[1] - a[1])
      .map(([key]) => ({ key, record: (records && records.get(key)) || null, score: 0, snippet: entries.get(key)?.lines[0] || '' }))
      .filter((p) => p.record);
  } else if (fac.keys || hasSketch) {
    const entries = new Map((index || []).map((e) => [e.key, e]));
    const last = (k) => (dates && dates.get(k)?.lastMs) || 0;
    pages = [...only]
      .sort((a, b) => last(b) - last(a) || (a < b ? -1 : a > b ? 1 : 0))
      .map((key) => ({ key, record: (records && records.get(key)) || null, score: 0, snippet: entries.get(key)?.lines[0] || '' }))
      .filter((p) => p.record);
  } else {
    pages = [];
  }

  const nbs = facets.length && q.text.length < 2 ? [] : matchNotebooks(q.text, notebooks);
  const facetHits = fac.tags
    .map((t) => (tags || []).find((s) => s.tag === t))
    .filter(Boolean)
    .map((s) => ({ ...s, exact: true }));
  const textHits = matchTags(q.text, tags, info).filter((t) => !fac.tags.includes(t.tag));
  const tagHits = [...facetHits, ...textHits];

  // Sketches (v3.24.0): with has:sketch, or words found in a label; always first.
  const sketches = (hasSketch || q.tokens.length)
    ? matchSketches(sketchEntries(allRecords, { pageTags, info, blocks, scopeLines }), q, {
      info, dates, onDays: onDays ? new Set(onDays.keys()) : null
    })
    : [];

  let order = ['pages', 'notebooks', 'days'];
  if (q.days.length && !q.tokens.length && !hasSketch) order = ['days', 'pages', 'notebooks'];
  else if (nbs.some((n) => n.exact)) order = ['notebooks', 'pages', 'days'];
  order.splice(order.indexOf('pages'), 0, 'tags');
  if (sketches.length) order.unshift('sketches');

  const res = {
    pages: pages.slice(0, cap.pages),
    notebooks: nbs.slice(0, cap.notebooks),
    days: days.slice(0, cap.days),
    tags: tagHits.slice(0, cap.tags),
    sketches: sketches.slice(0, cap.sketches),
    order,
    pagesTotal: pages.length
  };
  res.total = res.pages.length + res.notebooks.length + res.days.length + res.tags.length + res.sketches.length;
  return res;
}

/**
 * The results in keyboard order (↑/↓ walk this list), as `{group, item}`.
 * @param {ReturnType<typeof runSearch>} res
 */
export function flattenResults(res) {
  const out = [];
  for (const g of (res && res.order) || []) for (const item of res[g] || []) out.push({ group: g, item });
  return out;
}

/** Snippet HTML with the query words marked (escaped, as in Transcripts → Search). */
export function snippetHtml(text, q) {
  return highlightMatches(text || '', (q && q.tokens ? q.tokens.join(' ') : '') || '');
}

/**
 * Is this keydown the global search shortcut (Ctrl K / Cmd K)?
 * Works from a one-line field too (a filter box, the tag input, Transcripts →
 * Search): Ctrl K means nothing there, and "jump to search" is what it is for.
 * Never in a multi-line editing place (textarea, contenteditable), never with
 * Alt or Shift (Ctrl Shift K deletes a line in the transcript editors), never
 * mid-IME or already handled, and never while a transcript is being edited.
 *
 * @param {KeyboardEvent} e
 * @param {{editing?: boolean}} [state]
 */
export function isSearchShortcut(e, { editing = false } = {}) {
  if (!e || typeof e.key !== 'string' || e.key.toLowerCase() !== 'k') return false;
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return false;
  if (e.isComposing || e.defaultPrevented || editing) return false;
  return !isMultiLineTarget(e.target);
}

/** A typing target where Ctrl K stays with the field: anything but a one-line input or select. */
function isMultiLineTarget(el) {
  if (!isTypingTarget(el)) return false;
  const tag = typeof el.tagName === 'string' ? el.tagName.toLowerCase() : '';
  return tag !== 'input' && tag !== 'select';
}
