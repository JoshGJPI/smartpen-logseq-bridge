/**
 * pointed-here.test.js — a Timeline day's "Pointed here" list (v4.3.0, docs/DATE-REFS-SPEC.md Phase 2).
 */
import { describe, it, expect } from 'vitest';
import { pointedHereRows, agoLabel, daysBetween, scopedLineSet, writtenStartTime, filteredInkOnDay, pointedDaysIn } from '$lib/pointed-here.js';
import { pageDateRefs, refsByDayOf } from '$lib/date-refs.js';
import { linesFromText } from '$lib/tag-scope.js';

describe('agoLabel / daysBetween', () => {
  it('days under two weeks, then weeks, then months; before or after', () => {
    expect(agoLabel('2026-11-04', '2026-11-05')).toEqual({ n: '1 d', side: 'before' });
    expect(agoLabel('2026-10-28', '2026-11-05')).toEqual({ n: '8 d', side: 'before' });
    expect(agoLabel('2026-10-22', '2026-11-05')).toEqual({ n: '2 wk', side: 'before' });
    expect(agoLabel('2026-08-01', '2026-11-05')).toEqual({ n: '3 mo', side: 'before' });
    expect(agoLabel('2026-11-09', '2026-11-06')).toEqual({ n: '3 d', side: 'after' });
    expect(agoLabel('2026-11-05', '2026-11-05')).toBeNull();
    expect(agoLabel(null, '2026-11-05')).toBeNull();
  });

  it('across a DST change is still whole days', () => {
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2);
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
  });
});

// Two pages: P179 written Wed Nov 4 (one day), P177 written over Oct 28 and Nov 5 (linked).
const p179 = { book: '388', pageId: '179', transcriptionText: 'Site visit\n  Roof Trusses come tomorrow\n  Sheathing Thursday\n  Pour slab next week' };
const p177 = { book: '388', pageId: '177', transcriptionText: 'Shop drawings back by Thursday next week\nTrusses delivered tomorrow\nJohn called Wednesday' };
const e179 = { days: { '2026-11-04': 9 } };
const e177 = { days: { '2026-10-28': 4, '2026-11-05': 6 }, linked: true, lineDays: [0, 1, 1] };
const byPage = new Map([
  ['388/179', pageDateRefs(p179, e179)],
  ['388/177', pageDateRefs(p177, e177)]
]);
const byDay = refsByDayOf(byPage);
const records = new Map([['388/179', p179], ['388/177', p177]]);

describe('pointedHereRows', () => {
  it('lists lines from other days pointing at the day, one row per line, nearest first', () => {
    const { days, weeks, count } = pointedHereRows(byDay.get('2026-11-05'), '2026-11-05', { records });
    // "Thursday next week" on Oct 28 is two refs: "Thursday" (Oct 29) and "next week" (Nov 2–8).
    expect(days.map((r) => [r.pageKey, r.text, r.phrases, r.ago.n])).toEqual([
      ['388/179', 'Roof Trusses come tomorrow', ['tomorrow'], '1 d'],
      ['388/179', 'Sheathing Thursday', ['Thursday'], '1 d']
    ]);
    expect(weeks.map((r) => [r.pageKey, r.lineIndex, r.phrases])).toEqual([
      ['388/177', 0, ['next week']]
    ]);
    expect(count).toBe(3);
    expect(days[0]).toMatchObject({ book: '388', pageId: '179', lineIndex: 1, writtenDay: '2026-11-04', guess: false, record: p179 });
  });

  it('leaves out refs written on the day itself', () => {
    // P177 line 1, "tomorrow" written Nov 5, points at Nov 6; on Nov 5 the week ref written Nov 5 is not listed.
    const nov6 = pointedHereRows(byDay.get('2026-11-06'), '2026-11-06', { records });
    expect(nov6.days.map((r) => r.text)).toEqual(['Trusses delivered tomorrow']);
    const own = pointedHereRows([{ pageKey: '388/177', lineIndex: 1, phrase: 'today', unit: 'day', firm: true, writtenDay: '2026-11-05', from: '2026-11-05', to: '2026-11-05' }], '2026-11-05', { records });
    expect(own.count).toBe(0);
  });

  it('a past-tense guess (D3) stays, marked, after firm rows at the same distance', () => {
    // "John called Wednesday", written Thu Nov 5 → Wed Nov 4, a guess.
    const { days } = pointedHereRows(byDay.get('2026-11-04'), '2026-11-04', { records });
    expect(days.map((r) => [r.text, r.guess, r.ago])).toEqual([
      ['John called Wednesday', true, { n: '1 d', side: 'after' }]
    ]);
  });

  it('never a month ref (D6), nor an unresolved one', () => {
    const refs = [
      { pageKey: '388/179', lineIndex: 1, phrase: 'EOM', unit: 'month', firm: true, writtenDay: '2026-11-04', from: '2026-11-01', to: '2026-11-30' },
      { pageKey: '388/179', lineIndex: 2, phrase: 'Friday', unit: null, firm: false, writtenDay: null, from: null, to: null }
    ];
    expect(pointedHereRows(refs, '2026-11-20', { records }).count).toBe(0);
    expect(pointedHereRows(undefined, '2026-11-20').count).toBe(0);
  });

  it('a line with a day ref and a week ref to the day is one day row', () => {
    const refs = [
      { pageKey: '388/179', lineIndex: 3, phrase: 'Friday', unit: 'day', firm: true, writtenDay: '2026-11-04', from: '2026-11-13', to: '2026-11-13' },
      { pageKey: '388/179', lineIndex: 3, phrase: 'next week', unit: 'week', firm: true, writtenDay: '2026-11-04', from: '2026-11-09', to: '2026-11-15' }
    ];
    const { days, weeks } = pointedHereRows(refs, '2026-11-13', { records });
    expect(days).toHaveLength(1);
    expect(weeks).toHaveLength(0);
  });

  it('under a tag filter only lines inside the chosen tags\' blocks count', () => {
    const rec = { book: '388', pageId: '5', transcriptionText: '5444-006 Smith residence\n  Trusses tomorrow\nP2026-141 Office\n  Walkthrough tomorrow' };
    const refs = pageDateRefs(rec, { days: { '2026-11-04': 3 } });
    const day = refsByDayOf(new Map([['388/5', refs]])).get('2026-11-05');
    const ctx = { records: new Map([['388/5', rec]]), pageTags: { '388/5': ['5444-006', 'P2026-141'] } };
    expect(pointedHereRows(day, '2026-11-05', ctx).count).toBe(2);
    const scoped = pointedHereRows(day, '2026-11-05', { ...ctx, chosen: new Set(['5444-006']) });
    expect(scoped.days.map((r) => r.text)).toEqual(['Trusses tomorrow']);
    // A chosen tag not on the page leaves every line in (the filter's own page rule decides the page).
    expect(pointedHereRows(day, '2026-11-05', { ...ctx, chosen: new Set(['tom']) }).count).toBe(2);
  });

  it('hand corrections apply through lines with ids, only when they line up with the scan text', () => {
    const rec = { book: '388', pageId: '6', transcriptionText: '5444-006 Smith\n  Trusses tomorrow\nOther\n  Walkthrough tomorrow' };
    const refs = refsByDayOf(new Map([['388/6', pageDateRefs(rec, { days: { '2026-11-04': 3 } })]])).get('2026-11-05');
    const withIds = linesFromText(rec.transcriptionText).map((l, i) => ({ ...l, id: `l${i}` }));
    const ctx = {
      records: new Map([['388/6', rec]]), pageTags: { '388/6': ['5444-006'] }, chosen: new Set(['5444-006']),
      blocks: { '388/6': { '5444-006': { add: ['l2'] } } }, scopeLines: new Map([['388/6', withIds]])
    };
    expect(pointedHereRows(refs, '2026-11-05', ctx).days.map((r) => r.text)).toEqual(['Trusses tomorrow', 'Walkthrough tomorrow']);
    const stale = { ...ctx, scopeLines: new Map([['388/6', withIds.slice(1)]]) };
    expect(pointedHereRows(refs, '2026-11-05', stale).days.map((r) => r.text)).toEqual(['Trusses tomorrow']);
  });
});

describe('scopedLineSet', () => {
  const lines = linesFromText('5444-006 Smith\n  a\nb');
  it('null with no tags or a whole-page tag; else the covered lines', () => {
    expect(scopedLineSet(lines, [])).toBeNull();
    expect(scopedLineSet(lines, ['p2026-999'])).toBeNull();
    expect([...scopedLineSet(lines, ['5444-006'])]).toEqual([0, 1]);
  });
});

import { phraseSegments } from '$lib/pointed-here.js';

describe('phraseSegments', () => {
  it('marks each phrase once, in order, never overlapping', () => {
    expect(phraseSegments('Shop drawings back by Thursday next week', ['next week', 'Thursday'])).toEqual([
      { text: 'Shop drawings back by ', hit: false },
      { text: 'Thursday', hit: true },
      { text: ' ', hit: false },
      { text: 'next week', hit: true }
    ]);
    expect(phraseSegments('tomorrow', ['tomorrow'])).toEqual([{ text: 'tomorrow', hit: true }]);
    expect(phraseSegments('Pour slab', ['Friday'])).toEqual([{ text: 'Pour slab', hit: false }]);
    expect(phraseSegments('', ['x'])).toEqual([]);
  });
});

describe('writtenStartTime (v4.10.0: a row opens the Timeline where its line was written)', () => {
  const at = (d, h) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).getTime();
  const doc = {
    transcript: { lines: [{ id: 'a' }, { id: 'b' }] },
    strokes: [
      { startTime: at('2026-11-03', 9), lineId: 'b' },
      { startTime: at('2026-11-04', 8), lineId: 'a' },
      { startTime: at('2026-11-04', 14), lineId: 'b' },
      { startTime: at('2026-11-04', 15), lineId: 'b' }
    ]
  };

  it("the line's earliest ink on the day written", () => {
    expect(writtenStartTime(doc, 1, '2026-11-04')).toBe(at('2026-11-04', 14));
  });

  it("the page's earliest ink that day when the line has none then", () => {
    expect(writtenStartTime(doc, 0, '2026-11-03')).toBe(at('2026-11-03', 9));
    expect(writtenStartTime(doc, 9, '2026-11-04')).toBe(at('2026-11-04', 8));
  });

  it('null with no ink that day or no page', () => {
    expect(writtenStartTime(doc, 1, '2026-11-10')).toBeNull();
    expect(writtenStartTime(null, 0, '2026-11-04')).toBeNull();
  });
});

describe('filteredInkOnDay (v4.10.0: only ink the filters leave in counts)', () => {
  const index = { pages: { '388/12': { days: { '2026-11-04': 30, '2026-11-05': 0 } } } };

  it('true only for a page with ink that day in the filtered index', () => {
    expect(filteredInkOnDay(index, '388/12', '2026-11-04')).toBe(true);
    expect(filteredInkOnDay(index, '388/12', '2026-11-05')).toBe(false);
    expect(filteredInkOnDay(index, '388/12', '2026-11-06')).toBe(false);
  });

  it('a page the filters left out (a personal notebook while viewing Work) never counts', () => {
    expect(filteredInkOnDay(index, '27/3', '2026-11-04')).toBe(false);
    expect(filteredInkOnDay(null, '388/12', '2026-11-04')).toBe(false);
  });
});

describe('pointedDaysIn (v4.10.0: days that keep an empty header)', () => {
  const refs = new Map([
    ['2026-11-05', [{ pageKey: '388/12', lineIndex: 0, phrase: 'tomorrow', unit: 'day', firm: true, writtenDay: '2026-11-04' }]],
    ['2026-11-06', [{ pageKey: '388/12', lineIndex: 1, phrase: 'this week', unit: 'week', firm: true, writtenDay: '2026-11-04' }]],
    ['2026-11-07', [{ pageKey: '388/12', lineIndex: 2, phrase: 'today', unit: 'day', firm: true, writtenDay: '2026-11-07' }]],
    ['2026-12-01', [{ pageKey: '388/12', lineIndex: 3, phrase: 'Dec 1', unit: 'day', firm: true, writtenDay: '2026-11-04' }]]
  ]);

  it('day refs from other days, in the range; never week refs alone or a ref to its own day', () => {
    expect(pointedDaysIn(refs, '2026-11-01', '2026-11-30')).toEqual(['2026-11-05']);
    expect(pointedDaysIn(refs, '2026-11-01', '2026-12-31')).toEqual(['2026-11-05', '2026-12-01']);
    expect(pointedDaysIn(null, '2026-11-01', '2026-12-31')).toEqual([]);
  });
});
