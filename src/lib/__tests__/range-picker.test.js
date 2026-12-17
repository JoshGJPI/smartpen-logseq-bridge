import { describe, it, expect } from 'vitest';
import { monthChoices, yearRange, wholeUnit, stepRange, rangeName } from '../range-picker.js';

const bounds = { firstPick: '2025-10-14', lastPick: '2026-12-17' };
const today = '2026-12-17';
const r = (from, to = from) => ({ from, to });

describe('monthChoices', () => {
  it('gives twelve months, cut to the ink, and says which have some', () => {
    const list = monthChoices(2025, [{ day: '2025-10-14', strokes: 4 }, { day: '2025-12-01', strokes: 2 }], bounds);
    expect(list).toHaveLength(12);
    expect(list[8]).toMatchObject({ key: '2025-09', ink: false, range: null });
    expect(list[9]).toMatchObject({ key: '2025-10', label: 'Oct', ink: true, range: r('2025-10-14', '2025-10-31') });
    expect(list[10].ink).toBe(false);
    expect(monthChoices(2026, [], bounds)[11].range).toEqual(r('2026-12-01', '2026-12-17'));
  });
  it('survives no ink at all', () => {
    expect(monthChoices(2026, [], null).every((m) => !m.ink && m.range === null)).toBe(true);
  });
});

describe('wholeUnit', () => {
  it('knows a month and a year, also cut short', () => {
    expect(wholeUnit(r('2026-11-01', '2026-11-30'), bounds)).toBe('month');
    expect(wholeUnit(r('2026-12-01', '2026-12-17'), bounds)).toBe('month');
    expect(wholeUnit(yearRange('2025', bounds), bounds)).toBe('year');
    expect(wholeUnit(r('2026-11-02', '2026-11-30'), bounds)).toBeNull();
  });
  it('one day is never a month', () => {
    expect(wholeUnit(r('2026-12-01'), { firstPick: '2026-01-05', lastPick: '2026-12-01' })).toBeNull();
  });
});

describe('stepRange', () => {
  it('a month goes to a month, whatever their lengths', () => {
    expect(stepRange(r('2026-12-01', '2026-12-17'), -1, bounds)).toEqual(r('2026-11-01', '2026-11-30'));
    expect(stepRange(r('2026-11-01', '2026-11-30'), 1, bounds)).toEqual(r('2026-12-01', '2026-12-17'));
    expect(stepRange(r('2025-11-01', '2025-11-30'), -1, bounds)).toEqual(r('2025-10-14', '2025-10-31'));
  });
  it('a year goes to a year', () => {
    expect(stepRange(r('2026-01-01', '2026-12-17'), -1, bounds)).toEqual(r('2025-10-14', '2025-12-31'));
  });
  it('days go to the same number of days, and it stops at the ends', () => {
    expect(stepRange(r('2026-12-14', '2026-12-16'), -1, bounds)).toEqual(r('2026-12-11', '2026-12-13'));
    expect(stepRange(r('2026-12-14', '2026-12-16'), 1, bounds)).toEqual(r('2026-12-17'));
    expect(stepRange(r('2026-12-17'), 1, bounds)).toBeNull();
    expect(stepRange(r('2025-10-14'), -1, bounds)).toBeNull();
    expect(stepRange(r(null), -1, bounds)).toBeNull();
    expect(stepRange(r('2026-12-17'), -1, null)).toBeNull();
  });
});

describe('rangeName', () => {
  it('names a month, a year or the days', () => {
    expect(rangeName(r('2026-12-01', '2026-12-17'), bounds, today)).toBe('December');
    expect(rangeName(r('2025-11-01', '2025-11-30'), bounds, today)).toBe('Nov 2025');
    expect(rangeName(yearRange('2025', bounds), bounds, today)).toBe('2025');
    expect(rangeName(r('2026-12-14', '2026-12-17'), bounds, today)).toMatch(/Dec 14 to 17/);
    expect(rangeName(r(null), bounds, today)).toBe('');
  });
});
