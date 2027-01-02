/**
 * Tests for lib/planner.js (which day each box of a planner belongs to) and electron/planners-sidecar.cjs.
 * The 2026 facts are from Neo's own file for the 2026 Pro, whose months start on Sunday.
 */
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import {
  defaultPlanner, normalizePlanner, normalizePlanners, mondayOf, weekCount, monthCount, plannerPage, plannerDay,
  strokesInBox, dayInk, inkByDay, dayPaper, withoutPlanningPages, isNotesPage, dottedPaper, blankColumn
} from '../planner.js';
import { addDays } from '../timeline.js';

const require = createRequire(import.meta.url);
const { parsePlannersFile, applyPlanner, serializePlannersFile } = require('../../../electron/planners-sidecar.cjs');
const { requireBookKey } = require('../../../electron/page-store.cjs');

const P27 = defaultPlanner(2027);
const P26 = defaultPlanner(2026);
const stroke = (...pts) => ({ points: pts });
const days = (p, page) => plannerPage(p, page).boxes.map((b) => b.day);

describe('dates from the first Monday', () => {
  it('starts on the Monday on or before January 1', () => {
    expect(P27.firstMonday).toBe('2026-12-28');
    expect(mondayOf('2029-01-01')).toBe('2029-01-01');
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
  });
  it('three days on a left page, two and the weekend on a right', () => {
    expect(days(P27, 34)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30']);
    expect(days(P27, 35)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  });
  it('runs through the week with December 31, then stops', () => {
    expect(weekCount(P27)).toBe(53);
    expect(days(P27, 139)).toEqual(['2027-12-30', '2027-12-31', '2028-01-01', '2028-01-02']);
    expect(plannerPage(P27, 140)).toBeNull();
    expect(days(P26, 139)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  });
  it('every day of the book has one column, and the page agrees (leap years and clock changes too)', () => {
    for (const year of [2027, 2028]) {
      const p = defaultPlanner(year);
      for (let d = p.firstMonday, i = 0; i < weekCount(p) * 7; d = addDays(d, 1), i++) {
        const at = plannerDay(p, d);
        expect(at.box.day).toBe(d);
        expect(days(p, at.page)).toContain(d);
      }
    }
  });
  it('a day outside the book has none', () => {
    expect(plannerDay(P27, '2026-12-27')).toBeNull();
    expect(plannerDay(P27, '2028-01-03')).toBeNull();
    expect(plannerDay(P27, 'soon')).toBeNull();
    expect(plannerDay(null, '2027-01-01')).toBeNull();
  });
});

describe('months', () => {
  it('two pages each, December before the year through its December', () => {
    expect(monthCount(P27)).toBe(13);
    expect(plannerPage(P27, 8)).toMatchObject({ kind: 'month', side: 'left', month: '2026-12' });
    expect(plannerPage(P27, 33)).toMatchObject({ side: 'right', month: '2027-12' });
    expect(plannerPage(P27, 7)).toBeNull();
  });
  it('each day is on exactly one of the two pages', () => {
    const all = [...days(P27, 10), ...days(P27, 11)].sort();
    expect(all).toHaveLength(31);
    expect(new Set(all).size).toBe(31);
  });
  it('four weekdays left and three right, from the first column', () => {
    expect(days(P27, 8).slice(0, 2)).toEqual(['2026-12-01', '2026-12-02']); // a Tuesday: Sunday, Monday, Tuesday, Wednesday
    expect(days(P27, 10)).toContain('2027-01-03'); // Sunday
    expect(days(P27, 11)).toContain('2027-01-02'); // Saturday
    const monday = { ...P27, monthStart: 'mon' };
    expect(days(monday, 10)).toContain('2027-01-04');
    expect(days(monday, 11)).toContain('2027-01-03');
  });
  it('four, five or six weeks share one height', () => {
    const height = (p, page) => { const b = plannerPage(p, page).boxes[0]; return b.y1 - b.y0; };
    expect(height(P26, 12)).toBeCloseTo(71.8 / 4); // February 2026
    expect(height(P26, 10)).toBeCloseTo(71.8 / 5);
    expect(height(P26, 18)).toBeCloseTo(71.8 / 6); // May 2026
  });
  it('never run into the week pages', () => {
    expect(monthCount({ ...P27, monthPage: 30 })).toBe(2);
    expect(monthCount({ ...P27, monthPage: null })).toBe(0);
  });
});

describe('normalizePlanner', () => {
  it('keeps a good record and snaps the first day to its Monday', () => {
    expect(normalizePlanner(P27)).toEqual(P27);
    expect(normalizePlanner({ ...P27, firstMonday: '2026-12-31' }).firstMonday).toBe('2026-12-28');
  });
  it('refuses what it cannot date', () => {
    for (const bad of [null, [], {}, { ...P27, layout: 'other' }, { ...P27, year: 27 }, { ...P27, weekPage: 0 },
      { ...P27, firstMonday: '2027-02-31' }, { ...P27, firstMonday: '' }, { ...P27, firstMonday: '2028-01-03' }]) {
      expect(normalizePlanner(bad)).toBeNull();
    }
  });
  it('a bad month falls back, no month page is allowed', () => {
    expect(normalizePlanner({ ...P27, firstMonth: '2027-13' }).firstMonth).toBe('2026-12');
    expect(normalizePlanner({ ...P27, monthPage: null }).monthPage).toBeNull();
  });
  it('a file: canonical book keys with good records', () => {
    expect(Object.keys(normalizePlanners({ 3346: P27, '3346v2': P26, B1: P27, 7: {} }))).toEqual(['3346', '3346v2']);
    expect(normalizePlanners(null)).toEqual({});
  });
});

describe('ink', () => {
  const tue = plannerDay(P27, '2026-12-29').box;
  const word = stroke([30, 35], [34, 36]);
  it('goes to the column holding most of it', () => {
    expect(strokesInBox([word], tue)).toEqual([word]);
    expect(strokesInBox([stroke([42, 35], [43, 35], [43.5, 35], [44.5, 35])], tue)).toHaveLength(1);
    expect(strokesInBox([stroke([5, 87], [20, 87], [35, 87], [50, 87], [63, 87])], tue)).toHaveLength(0);
    expect(strokesInBox([stroke()], tue)).toHaveLength(0);
  });
  it('splits Saturday from Sunday below it', () => {
    const { boxes } = plannerPage(P27, 35);
    expect(inkByDay([stroke([50, 25], [51, 25]), stroke([50, 60], [51, 60]), stroke([50, 10], [51, 10])], boxes))
      .toEqual({ '2027-01-02': 1, '2027-01-03': 1 });
  });
  it('a retraced printed line is not ink of the day; an underline, a half-hour bar and an arrow are', () => {
    const edge = stroke([24.9, 27.95], [43.8, 28.1]);
    const side = stroke([24.8, 19.2], [25, 60]);
    const underline = stroke([30, 27.9], [36, 28]);
    const bar = stroke([33.5, 25], [33.5, 28]);
    const arrow = stroke([30, 34], [30.2, 39.7]);
    expect(dayInk([edge, side, underline, bar, arrow], tue)).toEqual([underline, bar, arrow]);
  });
  it('the paper: hours labelled, cut below the last Memo ink, never past the page', () => {
    const bare = dayPaper(tue);
    expect(bare.labels.map((l) => l.text)).toEqual(['All Day', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', 'Memo']);
    expect(bare.rules).toHaveLength(17);
    expect(dayPaper(tue, [stroke([30, 78], [34, 79])]).end).toBeGreaterThan(79);
    expect(dayPaper(tue, [stroke([30, 87.4], [34, 87.4])]).end).toBe(tue.y1);
  });
});

describe('withoutPlanningPages', () => {
  const index = { built: 1, pages: { '3346/34': {}, '3346/35b': {}, '3346/8': {}, '3346/150': {}, '388/34': {} } };
  it('of a planner keeps only the dotted pages, and those asked for', () => {
    expect(Object.keys(withoutPlanningPages(index, { 3346: P27 }).pages)).toEqual(['3346/150', '388/34']);
    expect(Object.keys(withoutPlanningPages(index, { 3346: P27 }, new Set(['3346/34'])).pages)).toContain('3346/34');
  });
  it('the same index when nothing goes', () => {
    expect(withoutPlanningPages(index, {})).toBe(index);
    expect(withoutPlanningPages(null, { 3346: P27 })).toBeNull();
  });
  it('the dotted pages start after the last week, and have dots', () => {
    expect([139, 140, 191].map((p) => isNotesPage(P27, p))).toEqual([false, true, true]);
    expect(isNotesPage(null, 140)).toBe(false);
    expect(dottedPaper().url).toMatch(/^data:image\/svg/);
  });
});

describe('blankColumn', () => {
  const at = { mtimeMs: 5, size: 9 };
  const raw = { pages: { '3346/36': at, '388/38': at } };
  it('the page with its file, or the page to come', () => {
    expect(blankColumn({ 3346: P27 }, '2027-01-05', raw, raw)).toEqual({ key: '3346/36', book: '3346', pageId: '36', rev: '5:9' });
    expect(blankColumn({ 3346: P27 }, '2027-01-11', raw, raw)).toEqual({ key: '3346/38', book: '3346', pageId: '38', rev: null });
  });
  it('nothing outside the book, or for what the filters hide', () => {
    expect(blankColumn({ 3346: P27 }, '2026-12-27', raw, raw)).toBeNull();
    expect(blankColumn({}, '2027-01-05', raw, raw)).toBeNull();
    expect(blankColumn({ 3346: P27 }, '2027-01-05', { pages: {} }, raw)).toBeNull();
    expect(blankColumn({ 3346: P27 }, '2027-01-11', raw, raw, new Set(['3346']))).toBeNull();
  });
  it('a week in two books is its own year’s', () => {
    const two = { 3346: P27, 3400: defaultPlanner(2028) };
    expect(blankColumn(two, '2028-01-01', null, null).book).toBe('3400');
    expect(blankColumn(two, '2027-12-31', null, null).book).toBe('3346');
  });
});

describe('planners sidecar', () => {
  it('missing, damaged and newer files', () => {
    expect(parsePlannersFile(null)).toMatchObject({ state: 'missing', file: { books: {} } });
    expect(parsePlannersFile('{').state).toBe('corrupt');
    expect(parsePlannersFile('[]').state).toBe('corrupt');
    expect(parsePlannersFile('{"version":9}').state).toBe('newer');
  });
  it('sets and clears one book, keeping the rest and unknown fields', () => {
    const { file } = parsePlannersFile('{"version":1,"note":"x","books":{"388":{"layout":"neo-weekly"}}}');
    const set = applyPlanner(file, '3346', P27, { requireBookKey });
    expect(JSON.parse(serializePlannersFile(set))).toEqual({ version: 1, note: 'x', books: { 388: { layout: 'neo-weekly' }, 3346: P27 } });
    expect(Object.keys(applyPlanner(set, '3346', null, { requireBookKey }).books)).toEqual(['388']);
  });
  it('rejects bad keys and records', () => {
    const { file } = parsePlannersFile(null);
    expect(() => applyPlanner(file, '../x', P27, { requireBookKey })).toThrow();
    for (const bad of ['x', [], {}, { layout: 'a', deep: {} }, { layout: 'a', long: 'x'.repeat(50) }]) {
      expect(() => applyPlanner(file, '3346', bad, { requireBookKey })).toThrow('Invalid planner settings');
    }
  });
});
