/**
 * date-refs — relative dates in a transcript line ("tomorrow", "Friday", "next week", "12/14"),
 * resolved against the day the line was written (v4.2.0, docs/DATE-REFS-SPEC.md Phase 1).
 * Pure: no DOM, no stores, no I/O.
 *
 * Two steps, so a line's spans are found once and resolved per anchor:
 *   findDateRefs(text)              → [{ start, end, phrase, rule, args }]   (unresolved)
 *   resolveDateRef(ref, anchorDay)  → { from, to, unit, dir, firm }          (local day keys)
 *
 * The grammar is narrow on purpose: a missed date costs nothing, a wrong mark costs trust.
 * Everything not listed here is plain text:
 *   today, tonight, tomorrow, tmrw, yesterday, last night (= yesterday)
 *   Monday … Sunday (any case); Mon / Tue / Tues / Wed / Thu / Thur / Thurs / Fri / Sat / Sun only
 *     with a capital, so "sat" and "sun" stay words. On its own: the next such day on or after the
 *     day written (D1); after a past-tense verb in the line, the previous one, a guess (D3)
 *   this / next / last + weekday ("next Friday" = the Friday of next week, Monday weeks, D2)
 *   this / next / last week, end of week, EOW, early / end of next week   (Monday-to-Sunday week)
 *   this / next / last month, end of month, EOM                           (calendar month)
 *   in N days / weeks, N days / weeks ago, N days / weeks from now
 *   Dec 14, December 14th, 14 Dec, 12/14, 12/14/26, 12/14/2026 (month first; no year = the
 *     occurrence nearest the day written, D4; a two-digit year in the century nearest it; a date more
 *     than a year from it is a citation, never a mark). A fraction is not a date ("3/4 plywood", "1-1/2",
 *     "4/12 pitch": a smaller number over 2, 3, 4, 8, 12, 16, 32 or 64, or a number before it).
 *     "may" needs a capital ("we may 2x" is a verb).
 * Never a date: a month name alone, a bare number, next / last without a time word ("next to",
 * "next step"), "per week", "a week", "2 week notice", "weekly", "week long".
 *
 * Tested in src/lib/__tests__/date-refs.test.js.
 */

import { dayKey, dayStart, addDays } from './timeline.js';
import { MONTH_RE, DATE_PATTERNS, validDay } from './search-query.js';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** Abbreviations → getDay() index. Taken only with a capital first letter. */
const ABBREV = { mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6, sun: 0 };
const WEEKDAY_RE = '(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues|tue|wed|thurs|thur|thu|fri|sat|sun)';

/** D3: a weekday after one of these words in the line looks back. Whole words, any case. */
export const PAST_VERBS = ['called', 'met', 'said', 'was', 'were', 'had', 'did', 'went', 'came', 'sent', 'got', 'found', 'talked', 'spoke'];
const PAST_RE = new RegExp(`\\b(?:${PAST_VERBS.join('|')})\\b`, 'i');

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const N_RE = `(\\d{1,2}|${Object.keys(NUMBER_WORDS).join('|')})`;
const FRACTION_DENOMINATORS = new Set([2, 3, 4, 8, 12, 16, 32, 64]);

/** The weekday index (getDay) a written weekday names, or -1 when it is not one here (a lowercase abbreviation). */
function weekdayOf(word) {
  const w = String(word).replace(/\.$/, '');
  const full = WEEKDAYS.indexOf(w.toLowerCase());
  if (full >= 0) return full;
  const ab = ABBREV[w.toLowerCase()];
  if (ab === undefined || w[0] !== w[0].toUpperCase()) return -1;
  return ab;
}

const numberOf = (n) => (/^\d+$/.test(n) ? +n : NUMBER_WORDS[String(n).toLowerCase()]);

/**
 * The rules, in priority order: a span taken by an earlier rule is never matched again, so
 * "next Friday" is one ref, not "Friday". `make(m, text)` returns the ref's rule and args, or null
 * to leave the words as text.
 */
const RULES = [
  { rule: 'offset', re: new RegExp(`\\bin\\s+${N_RE}\\s+(days?|weeks?|wks?)\\b`, 'gi'),
    make: (m) => ({ n: numberOf(m[1]), of: unitWord(m[2]), sign: 1 }) },
  { rule: 'offset', re: new RegExp(`\\b${N_RE}\\s+(days?|weeks?|wks?)\\s+ago\\b`, 'gi'),
    make: (m) => ({ n: numberOf(m[1]), of: unitWord(m[2]), sign: -1 }) },
  { rule: 'offset', re: new RegExp(`\\b${N_RE}\\s+(days?|weeks?|wks?)\\s+from\\s+now\\b`, 'gi'),
    make: (m) => ({ n: numberOf(m[1]), of: unitWord(m[2]), sign: 1 }) },
  { rule: 'week', re: /\b(?:early|end\s+of)\s+next\s+week\b/gi, make: () => ({ shift: 1 }) },
  { rule: 'week', re: /\bend\s+of\s+(?:the\s+|this\s+)?week\b/gi, make: () => ({ shift: 0 }) },
  { rule: 'week', re: /\bEOW\b/g, make: () => ({ shift: 0 }) },
  { rule: 'week', re: /\b(this|next|last)\s+week\b/gi, make: (m) => ({ shift: shiftOf(m[1]) }) },
  { rule: 'month', re: /\bend\s+of\s+(?:the\s+|this\s+)?month\b/gi, make: () => ({ shift: 0 }) },
  { rule: 'month', re: /\bEOM\b/g, make: () => ({ shift: 0 }) },
  { rule: 'month', re: /\b(this|next|last)\s+month\b/gi, make: (m) => ({ shift: shiftOf(m[1]) }) },
  { rule: 'weekday', re: new RegExp(`\\b(this|next|last)\\s+(${WEEKDAY_RE})\\b\\.?`, 'gi'),
    make: (m) => {
      const day = weekdayOf(m[2]);
      return day < 0 ? null : { day, mod: m[1].toLowerCase() };
    } },
  ...DATE_PATTERNS.map(({ re, parts }) => ({
    rule: 'date', re: new RegExp(re.source, re.flags),
    make: (m, text) => {
      const [y, mo, d] = parts(m);
      if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null;
      if (/^may\b/.test(m[0]) || /\bmay\.?$/.test(m[0])) return null; // lowercase "may" is a verb
      if (m[0].includes('/') && isFraction(m, text, y, mo, d)) return null;
      // A two-digit year ("12/14/26") is read in the century nearest the day written, not 20xx.
      const yy = y != null && /\/\d{2}$/.test(m[0]) ? y % 100 : null;
      return { y, yy, m: mo, d };
    }
  })),
  { rule: 'weekday', re: new RegExp(`\\b(${WEEKDAY_RE})\\b\\.?`, 'gi'),
    make: (m, text) => {
      const day = weekdayOf(m[1]);
      if (day < 0) return null;
      return { day, mod: null, past: PAST_RE.test(text.slice(0, m.index)) };
    } },
  { rule: 'day', re: /\b(today|tonight|tomorrow|tmrw|yesterday|last\s+night)\b/gi,
    make: (m) => {
      const w = m[1].toLowerCase();
      return { offset: (w === 'yesterday' || w.startsWith('last')) ? -1 : (w === 'tomorrow' || w === 'tmrw') ? 1 : 0 };
    } }
];

function unitWord(w) {
  return /^d/i.test(w) ? 'day' : 'week';
}

function shiftOf(word) {
  const w = String(word).toLowerCase();
  return w === 'next' ? 1 : w === 'last' ? -1 : 0;
}

/** "3/4", "1-1/2", "2 1/2", "4/12": a measurement, not a date. */
function isFraction(m, text, y, mo, d) {
  if (y != null) return false;
  const before = text.slice(0, m.index);
  if (/\d[\s-]$/.test(before)) return true; // 1-1/2, 2 1/2
  if (/^\s*(?:"|''|in\b|inch)/i.test(text.slice(m.index + m[0].length))) return true; // 3/4"
  return mo < d && FRACTION_DENOMINATORS.has(d);
}

/**
 * The date phrases in one line's text, unresolved, in order.
 * `rule`: 'day' | 'weekday' | 'week' | 'month' | 'offset' | 'date'; `args` what it needs to resolve.
 * @param {string} text
 * @returns {Array<{ start: number, end: number, phrase: string, rule: string, args: object }>}
 */
export function findDateRefs(text) {
  if (typeof text !== 'string' || !text) return [];
  const taken = [];
  const free = (s, e) => taken.every(([a, b]) => e <= a || s >= b);
  const out = [];
  for (const { rule, re, make } of RULES) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      const start = m.index;
      const end = start + m[0].length;
      if (!free(start, end)) continue;
      const args = make(m, text);
      if (!args) continue;
      taken.push([start, end]);
      out.push({ start, end, phrase: m[0], rule, args });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** The Monday starting `day`'s week (Timeline columns use Monday weeks). */
export function mondayOf(day) {
  const d = dayStart(day);
  if (!d) return null;
  return addDays(day, -((d.getDay() + 6) % 7));
}

function dirOf(from, to, anchor) {
  if (to < anchor) return 'back';
  if (from > anchor) return 'ahead';
  return 'same';
}

const FAR_MS = 366 * 86400000;

/** A written year: four digits as written; two digits in the century nearest the anchor. */
function fullYear(y, yy, anchor) {
  if (yy == null) return y;
  const a = dayStart(anchor).getFullYear();
  const c = Math.floor(a / 100) * 100;
  return [c - 100 + yy, c + yy, c + 100 + yy].reduce((best, v) => (Math.abs(v - a) < Math.abs(best - a) ? v : best));
}

/** D4: y/m/d with no year, the occurrence nearest the day written (a tie looks ahead). */
function nearestDate(m, d, anchor) {
  const a = dayStart(anchor);
  let best = null;
  let bestGap = Infinity;
  for (let y = a.getFullYear() - 4; y <= a.getFullYear() + 4; y++) {
    const k = validDay(y, m, d);
    if (!k) continue;
    const gap = Math.abs(dayStart(k) - a);
    if (gap < bestGap || (gap === bestGap && k > anchor)) { best = k; bestGap = gap; }
  }
  return best;
}

/**
 * A found ref resolved against the day its line was written.
 * @param {{ rule: string, args: object }} ref  from findDateRefs()
 * @param {string} anchorDay  local day key ("2026-12-01")
 * @returns {{ from: string, to: string, unit: 'day'|'week'|'month', dir: 'ahead'|'back'|'same', firm: boolean }|null}
 *   null when the anchor or the date is not a real day
 */
export function resolveDateRef(ref, anchorDay) {
  const anchor = dayStart(anchorDay) ? dayKey(dayStart(anchorDay)) : null;
  if (!ref || !anchor) return null;
  const a = ref.args || {};
  const day = (k) => (k ? { from: k, to: k, unit: 'day', dir: dirOf(k, k, anchor), firm: true } : null);
  const week = (monday) => {
    const to = addDays(monday, 6);
    return { from: monday, to, unit: 'week', dir: dirOf(monday, to, anchor), firm: true };
  };
  switch (ref.rule) {
    case 'day':
      return day(addDays(anchor, a.offset || 0));
    case 'weekday': {
      const dow = dayStart(anchor).getDay();
      const ahead = (a.day - dow + 7) % 7; // 0 on its own day (D1)
      if (a.mod === 'next') return day(addDays(mondayOf(anchor), 7 + ((a.day + 6) % 7))); // D2
      if (a.mod === 'last') return day(addDays(anchor, -(((dow - a.day + 7) % 7) || 7)));
      if (a.past && !a.mod) {
        const k = addDays(anchor, -(((dow - a.day + 7) % 7) || 7));
        return { from: k, to: k, unit: 'day', dir: 'back', firm: false }; // D3
      }
      return day(addDays(anchor, ahead));
    }
    case 'week':
      return week(addDays(mondayOf(anchor), 7 * (a.shift || 0)));
    case 'month': {
      const d = dayStart(anchor);
      const first = new Date(d.getFullYear(), d.getMonth() + (a.shift || 0), 1);
      const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
      const from = dayKey(first);
      const to = dayKey(last);
      return { from, to, unit: 'month', dir: dirOf(from, to, anchor), firm: true };
    }
    case 'offset': {
      const n = (a.sign || 1) * (a.n || 0);
      if (a.of === 'week') return week(mondayOf(addDays(anchor, 7 * n)));
      return day(addDays(anchor, n));
    }
    case 'date': {
      if (a.y == null) return day(nearestDate(a.m, a.d, anchor));
      const k = validDay(fullYear(a.y, a.yy, anchor), a.m, a.d);
      // A date more than a year from the day written is a citation ("dated 7/27/94"), not a mark.
      if (!k || Math.abs(dayStart(k) - dayStart(anchor)) > FAR_MS) return null;
      return day(k);
    }
    default:
      return null;
  }
}

/**
 * The refs of one line, resolved; refs that can't be resolved are left out.
 * @param {string} text
 * @param {string} anchorDay
 */
export function lineDateRefs(text, anchorDay) {
  return findDateRefs(text)
    .map((r) => {
      const res = resolveDateRef(r, anchorDay);
      return res ? { start: r.start, end: r.end, phrase: r.phrase, ...res } : null;
    })
    .filter(Boolean);
}

/** A task's When (spec 1.4): the first FIRM resolved ref, or null. */
export function firstFirmRef(refs) {
  return (refs || []).find((r) => r && r.firm && r.from) || null;
}

/* ============================================================
 *  Pages and days (stores/date-refs.js, spec 1.2–1.3)
 * ============================================================ */

/**
 * The day each of a page's `rows` transcript lines was written, from its capture-date index entry
 * (the RAW entry: a tag filter's scoped entry has other days, and `lineDays` indexes the raw ones):
 *   1. the line's own day, when `lineDays[i]` is set and the page is `linked` (an untrusted page's
 *      stroke links are wrong);
 *   2. else the page's only capture day, when it has one;
 *   3. else null: refs are found but not resolved.
 * A `lineDays` that doesn't have `rows` entries (the record and the index disagree) reads as rule 2.
 * @param {number} rows
 * @param {{ days?: object, lineDays?: Array<number|null>, linked?: boolean|null }|null} entry
 * @returns {Array<string|null>}
 */
export function lineAnchors(rows, entry) {
  const keys = Object.keys((entry && entry.days) || {}).sort();
  const only = keys.length === 1 ? keys[0] : null;
  const own = entry && entry.linked === true && Array.isArray(entry.lineDays) && entry.lineDays.length === rows
    ? entry.lineDays : null;
  return Array.from({ length: rows }, (_, i) => {
    const k = own && Number.isInteger(own[i]) ? keys[own[i]] : null;
    return k || only;
  });
}

const KIND_ROW = /^\[[a-z]+\] /; // a sketch line's scan text ("[sketch] label", line-kinds.js lineScanText)

/**
 * Every date ref on a page, one entry per phrase:
 * `{ lineIndex, start, end, phrase, from, to, unit, dir, firm, writtenDay }`; an unresolved ref
 * (no anchor) has `writtenDay`, `from`, `to`, `unit`, `dir` null and `firm` false. Built from the
 * scan record's `transcriptionText` (one row per transcript line), never a page read. Sketch rows are
 * skipped (a label is not a note).
 * @param {{ transcriptionText?: string|null }} record
 * @param {object|null} entry  the page's raw capture-date index entry
 */
export function pageDateRefs(record, entry) {
  const text = record && typeof record.transcriptionText === 'string' ? record.transcriptionText : '';
  if (!text) return [];
  const rows = text.split('\n');
  const anchors = lineAnchors(rows.length, entry);
  const out = [];
  rows.forEach((row, lineIndex) => {
    const body = row.replace(/^ +/, '');
    if (KIND_ROW.test(body)) return;
    const lead = row.length - body.length;
    for (const r of findDateRefs(body)) {
      const writtenDay = anchors[lineIndex];
      const res = writtenDay ? resolveDateRef(r, writtenDay) : null;
      if (writtenDay && !res) continue; // not a real or near date
      out.push({
        lineIndex, start: r.start + lead, end: r.end + lead, phrase: r.phrase,
        from: res ? res.from : null, to: res ? res.to : null, unit: res ? res.unit : null,
        dir: res ? res.dir : null, firm: res ? res.firm : false, writtenDay: res ? writtenDay : null
      });
    }
  });
  return out;
}

/**
 * Day key → the refs pointing at it, `{ pageKey, ...ref }`: a day ref on its day, a week ref on each
 * of its seven days; month refs and unresolved refs are left out (D6). Only pages `keep(pageKey)`.
 * @param {Map<string, Array<object>>} byPage  pageDateRefs() by page key
 * @param {(pageKey: string) => boolean} [keep]
 * @returns {Map<string, Array<object>>}
 */
export function refsByDayOf(byPage, keep = () => true) {
  const out = new Map();
  const put = (day, ref) => {
    if (!out.has(day)) out.set(day, []);
    out.get(day).push(ref);
  };
  for (const [pageKey, refs] of byPage || []) {
    if (!keep(pageKey)) continue;
    for (const r of refs) {
      if (!r.from || r.unit === 'month') continue;
      const ref = { pageKey, ...r };
      if (r.unit === 'day') put(r.from, ref);
      else for (let i = 0, d = r.from; i < 7 && d <= r.to; i++, d = addDays(d, 1)) put(d, ref);
    }
  }
  return out;
}

/**
 * A task's When (spec 1.4): the first firm ref on its own line (never its heads, D5), as
 * `{ day, to, unit, firm, phrase, writtenDay }`; null when it has none or its line index is unknown.
 * @param {Array<object>} pageRefs  pageDateRefs() of the task's page
 * @param {number|null} lineIndex
 */
export function taskWhen(pageRefs, lineIndex) {
  if (!Number.isInteger(lineIndex)) return null;
  const r = firstFirmRef((pageRefs || []).filter((x) => x.lineIndex === lineIndex));
  return r ? { day: r.from, to: r.to, unit: r.unit, firm: true, phrase: r.phrase, writtenDay: r.writtenDay } : null;
}

/** True when an open task's When has passed: the whole day / week / month is before `today`. */
export function isOverdue(when, today) {
  return !!(when && when.to && today && when.to < today);
}

/** "Tue Dec 1": a day key as the When tooltip says when a line was written. */
export function dayShort(day) {
  const d = dayStart(day);
  return d ? `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : '';
}

/** The When pill's text: "Fri Dec 4", "Wk of Dec 7", "Dec 2026"; "Fri Jan 1, 2027" across a year end. */
export function whenLabel(when) {
  const d = when && dayStart(when.day);
  if (!d) return '';
  const md = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (when.unit === 'month') return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  // The year only when it isn't the year the line was written ("Fri Jan 1, 2027").
  const written = dayStart(when.writtenDay);
  const year = written && written.getFullYear() !== d.getFullYear() ? `, ${d.getFullYear()}` : '';
  if (when.unit === 'week') return `Wk of ${md}${year}`;
  return `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${md}${year}`;
}
