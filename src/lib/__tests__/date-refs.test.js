/**
 * lib/date-refs.js: relative dates in the ink (docs/DATE-REFS-SPEC.md 1.1).
 * Real transcript lines from the data folder (hits and misses), then the boundaries.
 */
import { describe, it, expect } from 'vitest';
import { findDateRefs, resolveDateRef, lineDateRefs, firstFirmRef, mondayOf } from '$lib/date-refs.js';

const phrases = (text) => findDateRefs(text).map((r) => r.phrase);
const one = (text, anchor) => {
  const refs = lineDateRefs(text, anchor);
  expect(refs).toHaveLength(1);
  return refs[0];
};

describe('real hits', () => {
  it('Roof Trusses come tomorrow-install next week (written Wed Nov 4)', () => {
    const refs = lineDateRefs('Roof Trusses come tomorrow-install next week', '2026-11-04');
    expect(refs.map((r) => r.phrase)).toEqual(['tomorrow', 'next week']);
    expect(refs[0]).toMatchObject({ from: '2026-11-05', to: '2026-11-05', unit: 'day', dir: 'ahead', firm: true });
    expect(refs[1]).toMatchObject({ from: '2026-11-09', to: '2026-11-15', unit: 'week', dir: 'ahead', firm: true });
  });

  it('Send IFR set to city Friday (written Tue Dec 1)', () => {
    expect(one('Send IFR set to city Friday', '2026-12-01')).toMatchObject({ phrase: 'Friday', from: '2026-12-04', dir: 'ahead', firm: true });
  });

  it('Get 100% set end of day Friday or Monday morning: two refs, Friday first', () => {
    const refs = lineDateRefs('Get 100% set end of day Friday or Monday morning', '2026-10-27');
    expect(refs.map((r) => [r.phrase, r.from])).toEqual([['Friday', '2026-10-30'], ['Monday', '2026-11-02']]);
    expect(firstFirmRef(refs).from).toBe('2026-10-30');
  });

  it('Print out 2 full sets for Aaron tomorrow', () => {
    expect(one('Print out 2 full sets for Aaron tomorrow', '2026-10-22')).toMatchObject({ from: '2026-10-23', unit: 'day' });
  });

  it('John Crew called Friday: the previous Friday, a guess (D3)', () => {
    const r = one('John Crew called Friday', '2026-12-01');
    expect(r).toMatchObject({ from: '2026-11-27', dir: 'back', firm: false });
    expect(firstFirmRef([r])).toBeNull();
  });
});

describe('real misses', () => {
  it.each([
    'Next to Grace Church parking lot',
    'Blower tester needs 2 week notice',
    'Expecting 50-75 cars per week',
    'Would be interested in week long Revit training',
    'Next step is to check the footing',
    'Last one on the list',
    'Weekly meeting with the owner',
    'It took a week',
    'Inspection in may or march',
    'Use 3/4" plywood and 1-1/2 blocking, 4/12 pitch, 5/8 bolts',
    'We sat down and the sun was out',
    'Order 12 beams'
  ])('%s', (text) => {
    expect(phrases(text)).toEqual([]);
  });
});

describe('grammar', () => {
  it('today, tonight, tomorrow, tmrw, yesterday', () => {
    expect(lineDateRefs('today tonight tomorrow tmrw yesterday', '2026-12-01').map((r) => [r.from, r.dir]))
      .toEqual([['2026-12-01', 'same'], ['2026-12-01', 'same'], ['2026-12-02', 'ahead'], ['2026-12-02', 'ahead'], ['2026-11-30', 'back']]);
  });

  it('last night is yesterday', () => {
    expect(lineDateRefs('called Tom last night', '2026-12-01').map((r) => [r.phrase, r.from, r.dir]))
      .toEqual([['last night', '2026-11-30', 'back']]);
    expect(lineDateRefs('Last  Night', '2026-12-01').map((r) => r.from)).toEqual(['2026-11-30']);
  });

  it('abbreviations need a capital; full names any case', () => {
    expect(phrases('call Fri, meet Tues. sat in sun')).toEqual(['Fri', 'Tues.']);
    expect(phrases('due friday')).toEqual(['friday']);
    expect(phrases('Fridays are slow')).toEqual([]);
  });

  it('this / next / last + weekday is one ref', () => {
    expect(phrases('next Friday and last Mon')).toEqual(['next Friday', 'last Mon']);
    expect(one('last Monday', '2026-12-03').from).toBe('2026-11-30');
    expect(one('last Monday', '2026-11-30').from).toBe('2026-11-23');
    expect(one('this Friday', '2026-12-01').from).toBe('2026-12-04');
  });

  it('weeks: this / last week, end of week, EOW, early next week', () => {
    expect(one('this week', '2026-12-03')).toMatchObject({ from: '2026-11-30', to: '2026-12-06', dir: 'same' });
    expect(one('last week', '2026-12-03')).toMatchObject({ from: '2026-11-23', dir: 'back' });
    expect(one('by end of week', '2026-12-03').from).toBe('2026-11-30');
    expect(one('EOW', '2026-12-03').unit).toBe('week');
    expect(phrases('eow')).toEqual([]);
    expect(one('early next week', '2026-12-03')).toMatchObject({ phrase: 'early next week', from: '2026-12-07' });
  });

  it('months: next month, EOM, end of the month', () => {
    expect(one('next month', '2026-12-15')).toMatchObject({ from: '2027-01-01', to: '2027-01-31', unit: 'month', dir: 'ahead' });
    expect(one('EOM', '2026-02-10')).toMatchObject({ from: '2026-02-01', to: '2026-02-28', dir: 'same' });
    expect(one('end of the month', '2026-12-15').to).toBe('2026-12-31');
  });

  it('in N days / weeks, N days ago, N weeks from now', () => {
    expect(one('in 3 days', '2026-12-30').from).toBe('2027-01-02');
    expect(one('in two weeks', '2026-12-01')).toMatchObject({ unit: 'week', from: '2026-12-14', to: '2026-12-20' });
    expect(one('5 days ago', '2026-12-01')).toMatchObject({ from: '2026-11-26', dir: 'back' });
    expect(one('2 weeks from now', '2026-12-01').from).toBe('2026-12-14');
  });

  it('written dates: Dec 14, December 14th, 14 Dec, 12/14, 12/14/26, 12/4', () => {
    for (const t of ['Dec 14', 'December 14th', '14 Dec', '12/14', '12/14/26', '12/14/2026']) {
      expect(one(`due ${t}`, '2026-12-01').from).toBe('2026-12-14');
    }
    expect(one('Mtg 12/4', '2026-12-01').from).toBe('2026-12-04');
    expect(one('May 5', '2026-12-01').from).toBe('2027-05-05'); // D4: 155 days ahead beats 210 back
  });

  it('a two-digit year is read near the day written; a date over a year away is no mark', () => {
    expect(one('due 1/5/27', '2026-12-20').from).toBe('2027-01-05');
    expect(lineDateRefs('Existing Drawings - Jared to email dated 7/27/94', '2026-07-14')).toEqual([]);
    expect(lineDateRefs('per letter of 3/2/2019', '2026-07-14')).toEqual([]);
  });

  it('a date with no year is the occurrence nearest the day written (D4)', () => {
    expect(one('12/14', '2027-01-10').from).toBe('2026-12-14');
    expect(one('Jan 5', '2026-12-20').from).toBe('2027-01-05');
    expect(one('12/14/2025', '2026-03-01').from).toBe('2025-12-14');
  });
});

describe('boundaries', () => {
  it('tomorrow on Dec 31 is next year', () => {
    expect(one('tomorrow', '2026-12-31').from).toBe('2027-01-01');
  });

  it('2/29 picks the nearest leap day; a bad date is nothing', () => {
    expect(one('2/29', '2028-03-01').from).toBe('2028-02-29');
    expect(one('2/29', '2027-03-10').from).toBe('2028-02-29');
    expect(lineDateRefs('2/30/2026', '2026-01-01')).toEqual([]);
  });

  it('a weekday on its own day is that day (D1)', () => {
    expect(one('Friday', '2026-12-04')).toMatchObject({ from: '2026-12-04', dir: 'same' });
  });

  it('next Friday is the Friday of next week (D2), on a Thursday, Saturday and Monday', () => {
    expect(one('next Friday', '2026-12-03').from).toBe('2026-12-11');
    expect(one('next Friday', '2026-12-05').from).toBe('2026-12-11');
    expect(one('next Friday', '2026-11-30').from).toBe('2026-12-11');
    expect(one('Friday', '2026-11-30').from).toBe('2026-12-04');
    expect(one('Friday', '2026-12-05').from).toBe('2026-12-11');
  });

  it('past tense only before the weekday, and never on this / next / last', () => {
    expect(one('Friday we called', '2026-12-01').firm).toBe(true);
    expect(one('Sent it last Friday', '2026-12-01')).toMatchObject({ from: '2026-11-27', firm: true });
  });

  it('no anchor, no resolution', () => {
    expect(lineDateRefs('tomorrow', null)).toEqual([]);
    expect(resolveDateRef(findDateRefs('tomorrow')[0], 'nope')).toBeNull();
    expect(findDateRefs('')).toEqual([]);
    expect(findDateRefs(null)).toEqual([]);
  });

  it('mondayOf: Sunday belongs to the week before', () => {
    expect(mondayOf('2026-12-06')).toBe('2026-11-30');
    expect(mondayOf('2026-11-30')).toBe('2026-11-30');
  });
});

import { lineAnchors, pageDateRefs, refsByDayOf, taskWhen, isOverdue, whenLabel } from '$lib/date-refs.js';
import { buildTaskRows, groupTaskRows } from '$lib/tasks.js';

describe('anchors (spec 1.2: rules 1–3)', () => {
  const days = { '2026-10-22': 5, '2026-11-04': 3, '2026-12-01': 9 };

  it('rule 1: the line\'s own day on a linked page', () => {
    expect(lineAnchors(3, { days, linked: true, lineDays: [1, null, 2] })).toEqual(['2026-11-04', null, '2026-12-01']);
  });

  it('an untrusted page gets no own anchor; several days → none', () => {
    expect(lineAnchors(2, { days, linked: false, lineDays: [1, 2] })).toEqual([null, null]);
  });

  it('rule 2: the page\'s only capture day, also for lines without ink and when lengths differ', () => {
    const one = { '2026-11-04': 7 };
    expect(lineAnchors(2, { days: one, linked: false, lineDays: null })).toEqual(['2026-11-04', '2026-11-04']);
    expect(lineAnchors(3, { days: one, linked: true, lineDays: [0] })).toEqual(['2026-11-04', '2026-11-04', '2026-11-04']);
  });

  it('rule 3: no entry, nothing', () => {
    expect(lineAnchors(1, null)).toEqual([null]);
  });
});

describe('pageDateRefs / refsByDayOf / taskWhen', () => {
  const record = { transcriptionText: 'Coordination\n  Roof Trusses come tomorrow-install next week\n  [sketch] Friday plan\n  Send IFR set to city Friday\n  Bolts EOM' };
  const entry = { days: { '2026-11-04': 4, '2026-12-01': 2 }, linked: true, lineDays: [0, 0, 0, 1, null] };
  const refs = pageDateRefs(record, entry);

  it('one entry per phrase, positioned in the row, sketch rows skipped, unanchored left unresolved', () => {
    expect(refs.map((r) => [r.lineIndex, r.phrase, r.from, r.writtenDay])).toEqual([
      [1, 'tomorrow', '2026-11-05', '2026-11-04'],
      [1, 'next week', '2026-11-09', '2026-11-04'],
      [3, 'Friday', '2026-12-04', '2026-12-01'],
      [4, 'EOM', null, null]
    ]);
    const row = record.transcriptionText.split('\n')[1];
    expect(row.slice(refs[0].start, refs[0].end)).toBe('tomorrow');
    expect(refs[3].firm).toBe(false);
    expect(pageDateRefs({ transcriptionText: 'dated 7/27/94' }, { days: { '2026-07-14': 1 } })).toEqual([]);
  });

  it('a day lists day refs on their day and week refs on each of seven; never months', () => {
    const byDay = refsByDayOf(new Map([['388/12', refs]]));
    expect(byDay.get('2026-11-05').map((r) => r.phrase)).toEqual(['tomorrow']);
    expect(byDay.get('2026-11-09').map((r) => r.phrase)).toEqual(['next week']);
    expect(byDay.get('2026-11-15').map((r) => r.pageKey)).toEqual(['388/12']);
    expect(byDay.has('2026-11-16')).toBe(false);
    expect(refsByDayOf(new Map([['388/12', refs]]), () => false).size).toBe(0);
  });

  it('a task\'s When is the first firm ref of its own line', () => {
    expect(taskWhen(refs, 3)).toMatchObject({ day: '2026-12-04', unit: 'day', phrase: 'Friday', writtenDay: '2026-12-01' });
    expect(taskWhen(refs, 0)).toBeNull();
    expect(taskWhen(refs, 4)).toBeNull();
    expect(taskWhen(refs, null)).toBeNull();
  });

  it('overdue once the whole span has passed', () => {
    expect(isOverdue({ day: '2026-12-04', to: '2026-12-04' }, '2026-12-05')).toBe(true);
    expect(isOverdue({ day: '2026-12-04', to: '2026-12-04' }, '2026-12-04')).toBe(false);
    expect(isOverdue({ day: '2026-11-30', to: '2026-12-06', unit: 'week' }, '2026-12-03')).toBe(false);
    expect(isOverdue(null, '2026-12-05')).toBe(false);
  });

  it('labels', () => {
    expect(whenLabel({ day: '2026-12-04', unit: 'day' })).toBe('Fri Dec 4');
    expect(whenLabel({ day: '2026-12-07', unit: 'week' })).toBe('Wk of Dec 7');
    expect(whenLabel({ day: '2026-12-01', unit: 'month' })).toBe('Dec 2026');
    expect(whenLabel({ day: '2027-01-01', unit: 'day', writtenDay: '2026-12-31' })).toBe('Fri Jan 1, 2027');
  });
});

describe('buildTaskRows when (spec 1.4)', () => {
  const records = [{
    book: '388', page: 12, pageId: '12', transcriptionText: 'a\nb',
    tasks: [
      { id: 'x', text: 'Send IFR set to city Friday', checked: false, marker: null, heads: [], lineIndex: 1 },
      { id: 'y', text: 'No date', checked: false, marker: null, heads: [], lineIndex: 0 }
    ]
  }];
  const dateRefs = new Map([['388/12', [{ lineIndex: 1, phrase: 'Friday', from: '2026-12-04', to: '2026-12-04', unit: 'day', firm: true, writtenDay: '2026-12-01' }]]]);

  it('rows carry when from their own line; none without refs', () => {
    const rows = buildTaskRows(records, { dateRefs });
    expect(rows.find((r) => r.lineId === 'x').when).toMatchObject({ day: '2026-12-04' });
    expect(rows.find((r) => r.lineId === 'y').when).toBeNull();
    expect(buildTaskRows(records).every((r) => r.when === null)).toBe(true);
  });

  it('sort by When puts dated tasks first, soonest first', () => {
    const rows = buildTaskRows(records, { dateRefs });
    expect(groupTaskRows(rows, 'book', 'when')[0].rows.map((r) => r.lineId)).toEqual(['x', 'y']);
    expect(groupTaskRows(rows, 'book', 'written')[0].rows.map((r) => r.lineId)).toEqual(['x', 'y']);
    const later = [{ ...rows[0], key: 'k2', lineId: 'z', when: { day: '2026-12-10' } }, rows[1], rows[0]];
    expect(groupTaskRows(later, 'book', 'when')[0].rows.map((r) => r.lineId)).toEqual(['x', 'z', 'y']);
  });
});
