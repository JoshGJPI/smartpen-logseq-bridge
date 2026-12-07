/**
 * pointed-here — a Timeline day's "Pointed here" list (v4.3.0, docs/DATE-REFS-SPEC.md Phase 2):
 * the lines, written on OTHER days, whose dates resolve to the day being viewed. Pure: no DOM, no
 * stores, no I/O; stores/date-refs.js `pointedHereContext` hands it what it reads.
 *
 * Input is `refsByDay.get(day)` (lib/date-refs.js refsByDayOf: pages the Timeline's filters leave in,
 * month refs already left out, D6). Here:
 *   - refs written on the day itself are left out (they add nothing to the day's own sittings);
 *   - under a tag filter, only refs on lines inside the chosen tags' blocks count (lib/tag-scope.js,
 *     the same rule as the Timeline's stroke scope, by line);
 *   - a line with several refs to the day is one row, its phrases joined;
 *   - a past-tense guess (D3, `firm: false`) stays, marked `guess` (the row shows "?");
 *   - day refs are `days`, week refs `weeks` ("Sometime this week"), each nearest first.
 *
 * Tested in src/lib/__tests__/pointed-here.test.js.
 */

import { dayStart, dayKey } from './timeline.js';
import { linesFromText, pageScopes } from './tag-scope.js';

const DAY_MS = 86400000;

/** Whole days from `a` to `b` (day keys), DST-safe. */
export function daysBetween(a, b) {
  const x = dayStart(a);
  const y = dayStart(b);
  if (!x || !y) return null;
  return Math.round((y - x) / DAY_MS);
}

/**
 * How long before (or after) the day a line was written: "1 d", "8 d", "2 wk", "3 mo".
 * @param {string} writtenDay
 * @param {string} day  the day viewed
 * @returns {{ n: string, side: 'before'|'after' }|null}
 */
export function agoLabel(writtenDay, day) {
  const diff = daysBetween(writtenDay, day);
  if (diff == null || diff === 0) return null;
  const d = Math.abs(diff);
  const n = d < 14 ? `${d} d` : d < 60 ? `${Math.round(d / 7)} wk` : `${Math.round(d / 30.44)} mo`;
  return { n, side: diff > 0 ? 'before' : 'after' };
}

/**
 * The line indices a page's chosen tags cover, or null when every line counts (no chosen tag on the
 * page, or a tag named nowhere on it covers the whole page).
 * @param {Array<{text: string, indentLevel: number, id?: string|null}>} lines
 * @param {string[]} tags  the chosen tags that are on this page
 * @param {object} [info]  `_tags.json` info
 * @param {object} [corrections]  this page's `blocks` entry
 * @returns {Set<number>|null}
 */
export function scopedLineSet(lines, tags, info = {}, corrections = {}) {
  if (!tags || !tags.length) return null;
  const scopes = Object.values(pageScopes(lines, tags, info, corrections || {}));
  if (!scopes.length || scopes.some((s) => s.wholePage)) return null;
  const out = new Set();
  for (const s of scopes) for (const i of s.covered) out.add(i);
  return out;
}

/**
 * A row's text cut into pieces with its date phrases marked, `[{ text, hit }]` (first occurrence of
 * each phrase, never overlapping; a phrase not in the text is left unmarked).
 * @param {string} text
 * @param {string[]} phrases
 */
export function phraseSegments(text, phrases) {
  const s = String(text || '');
  const spans = [];
  for (const p of phrases || []) {
    if (!p) continue;
    let from = 0;
    let at;
    while ((at = s.indexOf(p, from)) >= 0) {
      const end = at + p.length;
      if (spans.every(([a, b]) => end <= a || at >= b)) {
        spans.push([at, end]);
        break;
      }
      from = at + 1;
    }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const out = [];
  let pos = 0;
  for (const [a, b] of spans) {
    if (a > pos) out.push({ text: s.slice(pos, a), hit: false });
    out.push({ text: s.slice(a, b), hit: true });
    pos = b;
  }
  if (pos < s.length) out.push({ text: s.slice(pos), hit: false });
  return out;
}

/**
 * A page's lines for scope: the lines with ids (stores/tag-scope.js `scopeLines`, only pages with hand
 * corrections) when they still match the scan text one-for-one, else the scan text's lines; the
 * corrections apply only with ids.
 * @returns {{ lines: Array<{id: string|null, text: string, indentLevel: number}>, corrections: object }}
 */
export function pageLinesOf(pageKey, record, { blocks = {}, scopeLines = null } = {}) {
  const fromText = linesFromText(record && record.transcriptionText);
  const withIds = scopeLines && scopeLines.get(pageKey);
  const lines = withIds && withIds.length === fromText.length ? withIds : fromText;
  const corrections = lines === withIds ? ((blocks && blocks[pageKey]) || {}) : {};
  return { lines, corrections };
}

function splitKey(pageKey) {
  const i = pageKey.lastIndexOf('/');
  return { book: pageKey.slice(0, i), pageId: pageKey.slice(i + 1) };
}

/**
 * A day's "Pointed here" rows.
 * @param {Array<object>|null|undefined} refs  refsByDay.get(day): `{ pageKey, lineIndex, phrase, from, to, unit, firm, writtenDay }`
 * @param {string} day
 * @param {{
 *   records?: Map<string, object>,              // pageKey → scan record (its `transcriptionText`)
 *   chosen?: Set<string>|null,                  // the Timeline's tag filter
 *   pageTags?: Record<string, string[]>,
 *   info?: object,
 *   blocks?: Record<string, object>,            // `_tags.json` blocks, by page key
 *   scopeLines?: Map<string, Array<object>>|null // lines with ids, for pages with corrections
 * }} [ctx]
 * @returns {{ days: Array<object>, weeks: Array<object>, count: number }}
 *   each row `{ key, pageKey, book, pageId, lineIndex, text, phrases, writtenDay, ago, guess, record }`
 */
export function pointedHereRows(refs, day, ctx = {}) {
  const { records = new Map(), chosen = null, pageTags = {}, info = {}, blocks = {}, scopeLines = null } = ctx;
  const pages = new Map(); // pageKey → { lines, scope }
  const pageOf = (pageKey) => {
    if (pages.has(pageKey)) return pages.get(pageKey);
    const record = records.get(pageKey) || null;
    const { lines, corrections } = pageLinesOf(pageKey, record, { blocks, scopeLines });
    const tags = chosen && chosen.size ? ((pageTags && pageTags[pageKey]) || []).filter((t) => chosen.has(t)).sort() : [];
    const p = { record, lines, scope: scopedLineSet(lines, tags, info, corrections) };
    pages.set(pageKey, p);
    return p;
  };

  const groups = { day: new Map(), week: new Map() };
  for (const r of refs || []) {
    if (!r || !r.writtenDay || r.writtenDay === day) continue;
    if (r.unit !== 'day' && r.unit !== 'week') continue; // D6: never a month
    const p = pageOf(r.pageKey);
    if (p.scope && !p.scope.has(r.lineIndex)) continue;
    const line = p.lines[r.lineIndex];
    const group = groups[r.unit];
    const key = `${r.pageKey}#${r.lineIndex}`;
    const have = group.get(key);
    if (have) {
      if (!have.phrases.includes(r.phrase)) have.phrases.push(r.phrase);
      have.guess = have.guess && !r.firm;
      continue;
    }
    group.set(key, {
      key, pageKey: r.pageKey, ...splitKey(r.pageKey), lineIndex: r.lineIndex,
      text: line ? String(line.text || '').trim() : r.phrase,
      phrases: [r.phrase], writtenDay: r.writtenDay, ago: agoLabel(r.writtenDay, day),
      guess: !r.firm, record: p.record
    });
  }
  const order = (a, b) => {
    const da = Math.abs(daysBetween(a.writtenDay, day));
    const db = Math.abs(daysBetween(b.writtenDay, day));
    if (da !== db) return da - db;
    if (a.guess !== b.guess) return a.guess ? 1 : -1;
    if (a.pageKey !== b.pageKey) return a.pageKey < b.pageKey ? -1 : 1;
    return a.lineIndex - b.lineIndex;
  };
  const days = [...groups.day.values()].sort(order);
  const weeks = [...groups.week.values()].filter((w) => !groups.day.has(w.key)).sort(order);
  return { days, weeks, count: days.length + weeks.length };
}

/**
 * Where a "Pointed here" row's line was written, for the Timeline to open at (v4.10.0): the start
 * of the line's earliest linked stroke on `writtenDay`; else the page's earliest stroke that day;
 * else null (the feed opens at the top of the day; whether there is ink at all is
 * `filteredInkOnDay()`'s call, under the filters).
 * @param {object|null} doc  the row's PageDoc
 * @param {number} lineIndex
 * @param {string} writtenDay  day key
 * @returns {number|null}
 */
export function writtenStartTime(doc, lineIndex, writtenDay) {
  const strokes = (doc && Array.isArray(doc.strokes)) ? doc.strokes : [];
  const onDay = strokes.filter((s) => s && Number.isFinite(s.startTime) && dayKey(s.startTime) === writtenDay);
  if (!onDay.length) return null;
  const line = doc.transcript && Array.isArray(doc.transcript.lines) ? doc.transcript.lines[lineIndex] : null;
  const linked = line && line.id ? onDay.filter((s) => s.lineId === line.id) : [];
  const pick = linked.length ? linked : onDay;
  return Math.min(...pick.map((s) => s.startTime));
}

/**
 * True when the Timeline's filtered index has ink for this page on `day` (v4.10.0): the notebook and
 * type filters, and under a tag filter only the tags' blocks. A pointed-here click lands only there,
 * so ink the filters hide (a personal notebook while viewing Work) never counts.
 * @param {{ pages?: Record<string, { days?: Record<string, number> }> }|null} index  timelineIndexFiltered
 * @param {string} pageKey  `<bookKey>/<pageId>`
 * @param {string} day
 */
export function filteredInkOnDay(index, pageKey, day) {
  const entry = index && index.pages ? index.pages[pageKey] : null;
  return !!(entry && entry.days && entry.days[day] > 0);
}

/**
 * The days in `[from, to]` that some note written on another day names (day refs only, after
 * the same filters and tag scope as the list): the Timeline keeps an empty header for each
 * (v4.10.0). Week refs alone never keep a day.
 * @param {Map<string, Array<object>>} refsByDay
 * @param {string} from
 * @param {string} to
 * @param {object} [ctx]  as pointedHereRows
 * @returns {string[]}
 */
export function pointedDaysIn(refsByDay, from, to, ctx = {}) {
  const out = [];
  for (const [day, refs] of refsByDay || []) {
    if (day < from || day > to) continue;
    if (!(refs || []).some((r) => r && r.unit === 'day' && r.writtenDay && r.writtenDay !== day)) continue;
    if (pointedHereRows(refs, day, ctx).days.length) out.push(day);
  }
  return out.sort();
}
