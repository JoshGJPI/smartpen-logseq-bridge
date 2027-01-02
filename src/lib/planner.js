/**
 * planner: which day each box of a dated planner belongs to (docs/PLANNER-COLUMNS-SPEC.md, "Pages and dates").
 *
 * A notebook becomes a planner by a small record in `pages/_planners.json` (stores/planners.js). Nothing about a year is
 * in the code: every date is counted from the record's first Monday and first month, so next year's book is a setting.
 *
 *   { layout: 'neo-weekly', year: 2027, weekPage: 34, firstMonday: '2026-12-28',
 *     monthPage: 8, firstMonth: '2026-12', monthStart: 'sun' }
 *
 * - Weeks: two pages each from `weekPage`, until the week holding December 31 of `year`. Left page Mon, Tue, Wed;
 *   right page Thu, Fri, then Sat above Sun.
 * - Months: two pages each from `monthPage`, from `firstMonth` until December of `year`, never into the week pages.
 *   Four weekday columns on the left page, three and a Memo column on the right, from Sunday unlike the weeks.
 * - Notes: every page after the last week is dotted paper (P140 on in the 2027 book), like an ordinary notebook's.
 *
 * Box positions are in Ncode units, from the lines Josh traced in the 2027 book (3346, pages 8, 9, 34, 35). Neo's
 * file for the 2026 Pro has the same boxes, shifted by about 2.3 units.
 *
 * Days are local day keys ('YYYY-MM-DD') and are stepped as calendar days (lib/timeline.js addDays), never by adding
 * milliseconds, so a clock change can't move a date. Pure: no DOM, no stores, no I/O.
 */
import { addDays, dayKey, dayStart } from './timeline.js';
import { parseBookKey, compareBookKeys } from './volumes.js';
import { pageNumberOfId } from './neo-backgrounds.js';

export const PLANNER_LAYOUT = 'neo-weekly';

// ---- the printed boxes --------------------------------------------------------

const ROW = 2.953;          // one hour row
const WEEK_TOP = 19.1;      // the top of All Day
const WEEK_BOTTOM = 87.5;
const HEADER = 2.6;         // the printed "Monday. 28" above All Day: ink there is the day's too
const LEFT_X = [5.45, 24.85, 44, 63.05];
const RIGHT_X = [5.3, 24.75, 44.15, 63.1];
const FIRST_HOUR = 8;
const LAST_HOUR = 21;

const MONTH_X = [5.2, 19.78, 34.22, 48.65, 63.05];
const MONTH_TOP = 16.7;
const MONTH_BOTTOM = 88.5;   // four, five or six weeks share this height: the rows are as tall as the month allows

const rowY = (n) => WEEK_TOP + n * ROW;

/** A weekday column: All Day (two rows), 08 to 21, Memo. */
function weekdayBox(x0, x1) {
  const parts = [{ area: 'allday', y0: rowY(0), y1: rowY(2) }];
  for (let h = FIRST_HOUR; h <= LAST_HOUR; h++) {
    parts.push({ area: 'slot', hour: h, y0: rowY(h - FIRST_HOUR + 2), y1: rowY(h - FIRST_HOUR + 3) });
  }
  parts.push({ area: 'memo', y0: rowY(16), y1: WEEK_BOTTOM });
  return { x0, x1, inkTop: WEEK_TOP - HEADER, y0: WEEK_TOP, y1: WEEK_BOTTOM, parts };
}

/** Saturday or Sunday: All Day (six rows) and Memo (to `end`). */
function weekendBox(x0, x1, top, inkTop, end) {
  return {
    x0, x1, inkTop, y0: rowY(top), y1: end,
    parts: [{ area: 'allday', y0: rowY(top), y1: rowY(top + 6) }, { area: 'memo', y0: rowY(top + 6), y1: end }]
  };
}

/** The seven days of a week, Monday first: which page (0 left, 1 right) and its box. */
const WEEK = [
  ...[0, 1, 2].map((c) => ({ side: 0, box: weekdayBox(LEFT_X[c], LEFT_X[c + 1]) })),
  ...[0, 1].map((c) => ({ side: 1, box: weekdayBox(RIGHT_X[c], RIGHT_X[c + 1]) })),
  { side: 1, box: weekendBox(RIGHT_X[2], RIGHT_X[3], 0, WEEK_TOP - HEADER, rowY(11)) },
  { side: 1, box: weekendBox(RIGHT_X[2], RIGHT_X[3], 12, rowY(11), WEEK_BOTTOM) }
];

// ---- the record ---------------------------------------------------------------

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const isPage = (n) => Number.isInteger(n) && n >= 1 && n <= 9999;
const isYear = (n) => Number.isInteger(n) && n >= 2000 && n <= 2199;
const isDay = (s) => typeof s === 'string' && DAY_RE.test(s) && dayKey(dayStart(s).getTime()) === s;
/** 0 = Monday … 6 = Sunday. */
const weekdayOf = (day) => (dayStart(day).getDay() + 6) % 7;
const dayDiff = (a, b) => Math.round((dayStart(a) - dayStart(b)) / 86400000);

/** The Monday on or before a day. */
export function mondayOf(day) {
  return addDays(day, -weekdayOf(day));
}

/** A year's planner as Neo prints it: weeks from the Monday on or before January 1, months from the December before. */
export function defaultPlanner(year) {
  return {
    layout: PLANNER_LAYOUT, year, weekPage: 34, firstMonday: mondayOf(`${year}-01-01`),
    monthPage: 8, firstMonth: `${year - 1}-12`, monthStart: 'sun'
  };
}

/** A stored record → a usable one, or null (not a planner). `monthPage` null = no month pages. */
export function normalizePlanner(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.layout !== PLANNER_LAYOUT || !isYear(raw.year) || !isPage(raw.weekPage)) return null;
  const first = defaultPlanner(raw.year);
  if (raw.firstMonday != null && !isDay(raw.firstMonday)) return null;
  const firstMonday = mondayOf(raw.firstMonday ?? first.firstMonday);
  if (firstMonday > `${raw.year}-12-31` || firstMonday < `${raw.year - 1}-01-01`) return null;
  const firstMonth = MONTH_RE.test(raw.firstMonth || '') ? raw.firstMonth : first.firstMonth;
  const monthsOk = firstMonth <= `${raw.year}-12` && firstMonth >= `${raw.year - 1}-01`;
  return {
    layout: PLANNER_LAYOUT, year: raw.year, weekPage: raw.weekPage, firstMonday,
    monthPage: isPage(raw.monthPage) ? raw.monthPage : null,
    firstMonth: monthsOk ? firstMonth : first.firstMonth,
    monthStart: raw.monthStart === 'mon' ? 'mon' : 'sun'
  };
}

/** `{ book key: record }` from the sidecar's `books`; bad entries are left out. */
export function normalizePlanners(books) {
  const out = {};
  if (!books || typeof books !== 'object' || Array.isArray(books)) return out;
  for (const [key, raw] of Object.entries(books)) {
    const p = parseBookKey(key) ? normalizePlanner(raw) : null;
    if (p) out[key] = p;
  }
  return out;
}

/** How many weeks the book holds: through the one with December 31. */
export function weekCount(planner) {
  return Math.floor(dayDiff(`${planner.year}-12-31`, planner.firstMonday) / 7) + 1;
}

const monthIndex = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1;
const monthName = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;

/** How many months the book holds: through December of its year, as far as its pages go. */
export function monthCount(planner) {
  if (!planner.monthPage) return 0;
  const n = monthIndex(`${planner.year}-12`) - monthIndex(planner.firstMonth) + 1;
  if (planner.monthPage >= planner.weekPage) return n;
  return Math.min(n, Math.floor((planner.weekPage - planner.monthPage) / 2));
}

// ---- pages and days -------------------------------------------------------------

/** The day boxes of one month page. */
function monthBoxes(month, side, monthStart) {
  const first = `${month}-01`;
  const lead = monthStart === 'sun' ? (weekdayOf(first) + 1) % 7 : weekdayOf(first);
  const [y, m] = month.split('-').map(Number);
  const length = new Date(y, m, 0).getDate();
  const rows = Math.ceil((lead + length) / 7);
  const height = (MONTH_BOTTOM - MONTH_TOP) / rows;
  const boxes = [];
  for (let d = 0; d < length; d++) {
    const col = (lead + d) % 7;
    if ((col < 4 ? 0 : 1) !== side) continue;
    const c = col < 4 ? col : col - 4;
    const row = Math.floor((lead + d) / 7);
    const y0 = MONTH_TOP + row * height;
    boxes.push({ day: addDays(first, d), x0: MONTH_X[c], x1: MONTH_X[c + 1], inkTop: y0, y0, y1: y0 + height });
  }
  return boxes;
}

/**
 * What a page of the planner is.
 * @returns {{ kind: 'week', side: 'left'|'right', from: string, to: string, boxes: object[] }
 *   | { kind: 'month', side: 'left'|'right', month: string, boxes: object[] } | null} null = not a dated page
 */
export function plannerPage(planner, page) {
  if (!planner || !Number.isInteger(page)) return null;
  const w = page - planner.weekPage;
  if (w >= 0 && w < weekCount(planner) * 2) {
    const monday = addDays(planner.firstMonday, Math.floor(w / 2) * 7);
    const boxes = WEEK.map((d, i) => ({ ...d, day: addDays(monday, i) })).filter((d) => d.side === w % 2)
      .map((d) => ({ day: d.day, ...d.box }));
    return { kind: 'week', side: w % 2 ? 'right' : 'left', from: boxes[0].day, to: boxes[boxes.length - 1].day, boxes };
  }
  const m = planner.monthPage ? page - planner.monthPage : -1;
  if (m >= 0 && m < monthCount(planner) * 2) {
    const month = monthName(monthIndex(planner.firstMonth) + Math.floor(m / 2));
    return { kind: 'month', side: m % 2 ? 'right' : 'left', month, boxes: monthBoxes(month, m % 2, planner.monthStart) };
  }
  return null;
}

/** Where a day's own column is: `{ page, box }`, or null outside the book's weeks. */
export function plannerDay(planner, day) {
  if (!planner || !isDay(day)) return null;
  const n = dayDiff(day, planner.firstMonday);
  if (n < 0 || n >= weekCount(planner) * 7) return null;
  const { side, box } = WEEK[n % 7];
  return { page: planner.weekPage + Math.floor(n / 7) * 2 + side, box: { day, ...box } };
}

/**
 * The column of a day nothing is known to be written in, so its hours show anyway: `{ key, book, pageId, rev }` as in
 * stores/planner-days.js, `rev` null while the page has no file. One planner only: the day's own year before a
 * neighbor's shared week. Null outside every planner, for a notebook in `excluded`, and for a page the filters hide.
 * @param {{pages?: object}|null} index  the filtered capture-date index
 * @param {{pages?: object}|null} raw    the whole one
 */
export function blankColumn(planners, day, index, raw, excluded = new Set()) {
  const books = Object.keys(planners || {}).filter((b) => !excluded.has(b) && plannerDay(planners[b], day));
  const year = Number(String(day).slice(0, 4));
  const own = (b) => (planners[b].year === year ? 0 : 1);
  books.sort((a, b) => own(a) - own(b) || compareBookKeys(a, b));
  for (const book of books) {
    const { page } = plannerDay(planners[book], day);
    const find = (i) => Object.keys((i && i.pages) || {})
      .find((k) => k.startsWith(`${book}/`) && pageNumberOfId(k.slice(book.length + 1)) === page);
    const key = find(index);
    if (key) return { key, book, pageId: key.slice(book.length + 1), rev: `${index.pages[key].mtimeMs}:${index.pages[key].size}` };
    if (!find(raw)) return { key: `${book}/${page}`, book, pageId: String(page), rev: null };
  }
  return null;
}

/** The planner and dated page of a "<bookKey>/<pageId>" when it is a week page, else null. */
export function weekPageOf(planners, pageKey) {
  const slash = pageKey.indexOf('/');
  const planner = planners && planners[pageKey.slice(0, slash)];
  const page = planner ? plannerPage(planner, pageNumberOfId(pageKey.slice(slash + 1))) : null;
  return page && page.kind === 'week' ? { planner, page } : null;
}

/** Whether a page is one of the dotted pages after the last week. */
export function isNotesPage(planner, page) {
  return !!planner && Number.isInteger(page) && page >= planner.weekPage + weekCount(planner) * 2;
}

/** A "<bookKey>/<pageId>" printed for planning: any page of a planner before its dotted ones. */
function isPlanningPage(planners, pageKey) {
  const slash = pageKey.indexOf('/');
  const planner = planners && planners[pageKey.slice(0, slash)];
  return !!planner && !isNotesPage(planner, pageNumberOfId(pageKey.slice(slash + 1)));
}

/**
 * The capture-date index with only the dotted pages of planners (Josh: weeks belong in the column, and months and the
 * rest in the Library). `keep` = page keys left in. The same index when nothing goes.
 */
export function withoutPlanningPages(index, planners, keep = new Set()) {
  if (!index) return index;
  const all = Object.entries(index.pages || {});
  const left = all.filter(([key]) => keep.has(key) || !isPlanningPage(planners, key));
  return left.length === all.length ? index : { ...index, pages: Object.fromEntries(left) };
}

// ---- ink ------------------------------------------------------------------------

/** The share of a stroke's points a box must hold. A line drawn across several days is no day's. */
const MOST = 0.6;

function inBox(stroke, box) {
  const pts = (stroke && stroke.points) || [];
  if (!pts.length) return false;
  let n = 0;
  for (const p of pts) if (p[0] >= box.x0 && p[0] < box.x1 && p[1] >= box.inkTop && p[1] < box.y1) n++;
  return n / pts.length >= MOST;
}

/** The stored strokes that belong to a box. */
export function strokesInBox(strokes, box) {
  return (strokes || []).filter((s) => inBox(s, box));
}

/** The printed lines across a day's column, top to bottom. */
function rulesOf(box) {
  const ys = box.parts.map((p) => p.y0);
  if (box.parts.length > 2) ys.push(rowY(1)); // a weekday's All Day is two rows
  return ys.sort((a, b) => a - b);
}

/**
 * Whether a stroke only retraces a printed line (the lines drawn to measure the 2027 book): flat along a rule and
 * starting at the column's edge, or upright along the edge. The paper is drawn there anyway. An underline starts at
 * its word, so it is never taken for one.
 */
function isTracedLine(stroke, box) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of stroke.points) {
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
  }
  const [w, h, cx, cy] = [x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2];
  if (w >= 1.5 && h < 0.8) return Math.abs(x0 - box.x0) < 0.8 && [...rulesOf(box), box.y1].some((y) => Math.abs(cy - y) < 0.5);
  if (h >= 2 && w < 0.9) return Math.abs(cx - box.x0) < 0.6 || Math.abs(cx - box.x1) < 0.6;
  return false;
}

/** A day's own ink: the strokes in its column, without retraced printed lines. */
export function dayInk(strokes, box) {
  return strokesInBox(strokes, box).filter((s) => !isTracedLine(s, box));
}

/** `{ day: stroke count }` of one week page, days with none left out. */
export function inkByDay(strokes, boxes) {
  const out = {};
  for (const box of boxes || []) {
    const n = dayInk(strokes, box).length;
    if (n) out[box.day] = n;
  }
  return out;
}

/** What to draw behind a day: its frame, cut below the last ink in Memo, the lines, and the labels. */
export function dayPaper(box, strokes = []) {
  const PAD = 0.3;
  let { x0, x1, y0 } = box;
  const memo = box.parts[box.parts.length - 1];
  let end = memo.y0 + ROW;
  for (const s of strokes) {
    for (const p of s.points || []) {
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1];
      if (p[1] + ROW / 3 > end) end = p[1] + ROW / 3;
    }
  }
  end = Math.min(end, box.y1);
  return {
    bounds: { minX: x0 - PAD, minY: y0 - PAD, maxX: x1 + PAD, maxY: end + PAD },
    rules: rulesOf(box),
    labels: box.parts.map((p) => ({
      y: p.y0 + ROW / 2, hour: p.hour ?? null,
      text: p.area === 'slot' ? String(p.hour).padStart(2, '0') : p.area === 'memo' ? 'Memo' : 'All Day'
    })),
    end
  };
}

// The dotted pages: JPI Dotted's grid (30 by 41, 4.57 mm apart). Neo's 2026 file moved by the same 2.3 units as the
// boxes; the baselines Josh wrote on P140 agree.
const DOTS = { x: 7.16, y: 10.33, step: 1.929, cols: 30, rows: 41, r: 0.065 };
const PAGE = { x0: 3.18, y0: 3.18, x1: 65.61, y1: 91.77 };

/** The dotted paper as a page background: `{ frame, url }`, as stores/backgrounds.js gives for Neo's images. */
export function dottedPaper() {
  const n = (v) => Number(v.toFixed(3));
  const w = n(PAGE.x1 - PAGE.x0);
  const h = n(PAGE.y1 - PAGE.y0);
  let d = '';
  for (let r = 0; r < DOTS.rows; r++) {
    d += `M${n(DOTS.x - PAGE.x0)} ${n(DOTS.y - PAGE.y0 + r * DOTS.step)}h${n((DOTS.cols - 1) * DOTS.step + 0.001)}`;
  }
  // Each row is one round-capped dashed line: 41 elements' worth of dots instead of 1,230.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${n(w * 20)}" height="${n(h * 20)}">`
    + `<path d="${d}" fill="none" stroke="#8c8c8c" stroke-width="${DOTS.r * 2}" stroke-linecap="round" stroke-dasharray="0 ${DOTS.step}"/></svg>`;
  return { frame: { ...PAGE }, url: `data:image/svg+xml,${encodeURIComponent(svg)}` };
}
