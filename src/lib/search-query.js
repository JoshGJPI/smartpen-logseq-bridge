/**
 * search-query — what a global-search query means (reading-first package E).
 * Pure: no DOM, no stores.
 *
 * A query can name days and notebooks as well as words:
 *   "Oct 14", "October 14th", "14 Oct 2025", "2026-10-14", "10/14", "10/14/26",
 *   "today", "yesterday"  → days (local day keys)
 *   "Study Notes", "B390", "390v2"                         → notebooks
 *   "beam", "p2026-141"                                    → tags (v3.1.0)
 *   "person:tom", "topic:framing", "project:5444-006",
 *   "type:person|project|topic", "is:job", "is:proposal"   → tag facets (v3.22.0)
 *   "has:sketch"                                            → pages with a sketch line (v3.24.0)
 *   everything else                                         → transcript words
 *
 * A facet keeps the pages carrying a tag it names (several facets: a page must
 * satisfy each). A facet value names a tag by its key, label or an alias,
 * case-insensitively; quote a value with spaces (`person:"Tom Burnell"`). A
 * facet with an unknown value (`type:x`, `is:x`) stays an ordinary word.
 *
 * Numeric dates are read month first (10/14), the way Josh writes them. A date
 * with no year is its most recent occurrence on or before today, so in October
 * "Dec 3" means last December. A month alone ("may") or a bare number is NOT a
 * date: both are ordinary words in notes.
 *
 * Tested in `src/lib/__tests__/search-query.test.js`.
 */

import { dayKey } from './timeline.js';
import { tokenize } from './transcript-search.js';
import { normalizeTag, isProjectTag, tagTypeOf, tagAnswersTo, tagNames, projectKind, TAG_TYPES } from './tags.js';

/** `key:value` or `key:"two words"`, at a word start. */
const FACET_RE = /(^|\s)(person|topic|project|type|is):(?:"([^"]*)"|(\S+))/gi;
const IS_VALUES = ['job', 'proposal'];
/** `has:sketch` (or `has:sketches`), at a word start (v3.24.0). */
const HAS_RE = /(^|\s)has:sketch(?:es)?(?=\s|$)/gi;

/**
 * Take the tag facets out of a query (v3.22.0).
 * @param {string} text
 * @returns {{text: string, facets: Array<{key: string, value: string}>, has: string[]}}
 *   `text` with the facets removed; facets in query order, keys lowercase
 *   (`type` and `is` values lowercase too)
 */
export function extractFacets(text) {
  const facets = [];
  const has = [];
  // has:sketch (v3.24.0): pages with a sketch line, and the Sketches group first.
  const noHas = String(text || '').replace(HAS_RE, (m, lead) => {
    if (!has.includes('sketch')) has.push('sketch');
    return `${lead} `;
  });
  const rest = noHas.replace(FACET_RE, (m, lead, k, quoted, bare) => {
    const key = k.toLowerCase();
    let value = (quoted != null ? quoted : bare).replace(/\s+/g, ' ').trim();
    if (key === 'type' || key === 'is') value = value.toLowerCase();
    if (!value) return m;
    if (key === 'type' && !TAG_TYPES.includes(value)) return m;
    if (key === 'is' && !IS_VALUES.includes(value)) return m;
    facets.push({ key, value });
    return `${lead} `;
  });
  return { text: rest, facets, has };
}

/** Does one facet take this tag? */
export function facetTakesTag(facet, tag, info) {
  const type = tagTypeOf(tag, info);
  switch (facet && facet.key) {
    case 'type': return type === facet.value;
    case 'is': return projectKind(tag) === facet.value;
    case 'person': case 'topic': case 'project':
      return type === facet.key && tagAnswersTo(tag, info, facet.value);
    default: return false;
  }
}

/**
 * The tags each facet names, and the pages that satisfy every facet.
 * @param {Array<{key: string, value: string}>} facets
 * @param {Record<string, string[]>} pageTags  page key → tags
 * @param {Record<string, object>} [info]
 * @returns {{tags: string[], keys: Set<string>|null}}  `tags`: every tag any
 *   facet named, sorted by key; `keys`: null without facets
 */
export function facetPages(facets, pageTags, info = {}) {
  if (!facets || !facets.length) return { tags: [], keys: null };
  const all = new Set();
  for (const list of Object.values(pageTags || {})) for (const t of list) all.add(t);
  const sets = facets.map((f) => new Set([...all].filter((t) => facetTakesTag(f, t, info))));
  const keys = new Set();
  for (const [key, list] of Object.entries(pageTags || {})) {
    if (sets.every((s) => list.some((t) => s.has(t)))) keys.add(key);
  }
  const tags = new Set();
  for (const s of sets) for (const t of s) tags.add(t);
  return { tags: [...tags].sort(), keys };
}

/** Month names and abbreviations (exported for lib/date-refs.js). */
export const MONTH_RE =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * The written-date patterns, `parts(match)` → [year|null, month, day]; numeric dates month first.
 * Shared with lib/date-refs.js, which reads a missing year its own way (nearest to the day written).
 */
export const DATE_PATTERNS = [
  // 2026-10-14
  { re: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/gi, parts: (m) => [+m[1], +m[2], +m[3]] },
  // Oct 14, October 14th, Oct 14 2025, Oct. 14, 2025
  {
    re: new RegExp(`\\b(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?`, 'gi'),
    parts: (m) => [m[3] ? +m[3] : null, monthOf(m[1]), +m[2]]
  },
  // 14 Oct, 14th October 2025
  {
    re: new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_RE})\\b\\.?(?:,?\\s+(\\d{4})\\b)?`, 'gi'),
    parts: (m) => [m[3] ? +m[3] : null, monthOf(m[2]), +m[1]]
  },
  // 10/14, 10/14/26, 10/14/2026 (month first)
  {
    re: /(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/])/g,
    parts: (m) => [m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null, +m[1], +m[2]]
  }
];

export function monthOf(name) {
  return MONTHS.indexOf(String(name).slice(0, 3).toLowerCase()) + 1;
}

/** A local day key for y/m/d, or null when it is not a real date. */
export function validDay(y, m, d) {
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1970 && y <= 9999)) return null;
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return dayKey(date);
}

/** No year given: the most recent such day on or before today. */
function resolveYear(m, d, now) {
  const today = dayKey(now);
  const y = now.getFullYear();
  const thisYear = validDay(y, m, d);
  if (thisYear && thisYear <= today) return thisYear;
  // Feb 29 in a non-leap year walks back to the last leap year.
  for (let back = 1; back <= 8; back++) {
    const k = validDay(y - back, m, d);
    if (k) return k;
  }
  return null;
}

/**
 * Split a query into days, notebook-ish text and words.
 *
 * @param {string} input
 * @param {{now?: Date}} [opts]
 * @returns {{raw: string, text: string, tokens: string[], days: string[], facets: Array<{key: string, value: string}>, has: string[]}}
 *   `text` is the query with the facets and dates taken out; `tokens` are its
 *   search words (same tokenizer as Transcripts → Search); `days` are unique,
 *   in query order; `facets` from extractFacets (v3.22.0).
 */
export function parseSearchQuery(input, { now = new Date() } = {}) {
  const raw = typeof input === 'string' ? input : '';
  const { text: noFacets, facets, has } = extractFacets(raw);
  let text = noFacets;
  const days = [];
  const add = (k) => { if (k && !days.includes(k)) days.push(k); };

  for (const { re, parts } of DATE_PATTERNS) {
    text = text.replace(re, (...args) => {
      const [y, m, d] = parts(args);
      const k = y == null ? resolveYear(m, d, now) : validDay(y, m, d);
      if (!k) return args[0];
      add(k);
      return ' ';
    });
  }

  text = text.replace(/\b(today|yesterday)\b/gi, (w) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (w.toLowerCase() === 'yesterday') d.setDate(d.getDate() - 1);
    add(dayKey(d));
    return ' ';
  });

  text = text.replace(/\s+/g, ' ').trim();
  return { raw, text, tokens: [...tokenize(text)], days, facets, has };
}

/**
 * Notebooks a query names: by book key ("390", "B390", "390v2") or by name
 * (case-insensitive, every query word found in the name). Exact and prefix
 * matches first.
 *
 * @param {string} text  the query with dates removed (`parseSearchQuery().text`)
 * @param {Array<{book: string, name: string}>} notebooks
 * @returns {Array<{book: string, name: string, exact: boolean}>}
 */
export function matchNotebooks(text, notebooks) {
  const q = String(text || '').trim().toLowerCase();
  if (q.length < 2 || !Array.isArray(notebooks)) return [];
  const key = q.match(/^b?\s*(\d+(?:v\d+)?)$/);
  const words = q.split(/\s+/);
  const out = [];
  for (const nb of notebooks) {
    const name = String(nb.name || '').toLowerCase();
    if (key) {
      if (nb.book === key[1]) out.push({ ...nb, exact: true, rank: 0 });
      continue;
    }
    if (!words.every((w) => name.includes(w))) continue;
    const rank = name === q ? 0 : name.startsWith(q) ? 1 : 2;
    out.push({ ...nb, exact: rank === 0, rank });
  }
  return out
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map(({ rank, ...nb }) => nb);
}

/**
 * Page tags a query names (v3.1.0). A query shaped like a project number
 * ("p2026–141", "[[2327-018]]") matches only that tag, normalized; anything
 * else matches tags containing every query word (case-insensitive), exact and
 * prefix matches first, then most pages. v3.22.0: with `info`, text equal to a
 * tag's label or an alias (case-insensitive) finds that tag as an exact match
 * ("Thomas" finds `tom`).
 *
 * @param {string} text  the query with dates removed
 * @param {Array<{tag: string, pages: number}>} tags  tagStats() of the sidecar
 * @param {Record<string, object>} [info]  the tags' info map
 * @returns {Array<{tag: string, pages: number, exact: boolean}>}
 */
export function matchTags(text, tags, info = null) {
  const raw = String(text || '').trim();
  if (!raw || !Array.isArray(tags)) return [];
  const asTag = normalizeTag(raw);
  if (asTag && isProjectTag(asTag)) {
    return tags.filter((t) => t.tag === asTag || (info && tagAnswersTo(t.tag, info, raw))).map((t) => ({ ...t, exact: true }));
  }
  if (raw.length < 2) return [];
  const q = raw.toLowerCase();
  const words = q.split(/\s+/).map((w) => w.replace(/^#/, '')).filter(Boolean);
  const out = [];
  for (const t of tags) {
    const name = t.tag.toLowerCase();
    const named = !!info && tagAnswersTo(t.tag, info, raw.replace(/^#/, ''));
    // One bare word equal to a label or alias ("Thomas beam") finds the tag too.
    const alt = info ? tagNames(t.tag, info).slice(1).map((n) => n.toLowerCase()) : [];
    const wordNamed = !named && words.some((w) => alt.includes(w));
    if (!named && !wordNamed && !words.every((w) => name.includes(w))) continue;
    const rank = named || name === asTag || name === q ? 0 : wordNamed || name.startsWith(words[0]) ? 1 : 2;
    out.push({ ...t, exact: rank === 0, rank });
  }
  return out
    .sort((a, b) => a.rank - b.rank || b.pages - a.pages || a.tag.localeCompare(b.tag))
    .map(({ rank, ...t }) => t);
}
