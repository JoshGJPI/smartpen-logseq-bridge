import { describe, it, expect } from 'vitest';
import {
  feedKeyOf, placeMatches, sessionMatchesFocus, focusFresh, grownFrom, pageHiddenByFilter, withPageShown,
  FOCUS_FRESH_MS
} from '../timeline-place.js';
import { timelineSummaryText } from '../timeline-filters.js';

const session = (startTime, endTime, parts = [{ book: '388', pageId: '42' }]) => ({ startTime, endTime, parts });
const index = (pages) => ({ version: 1, pages });

describe('feedKeyOf / placeMatches', () => {
  it('keys on the near end, so growing the far end keeps the key', () => {
    const a = feedKeyOf({ range: { from: '2026-11-03', to: '2026-11-03' }, order: 'newest' });
    const b = feedKeyOf({ range: { from: '2026-10-24', to: '2026-11-03' }, order: 'newest' });
    expect(a).toBe(b);
    expect(feedKeyOf({ range: { from: '2026-10-24', to: '2026-11-03' }, order: 'oldest' })).not.toBe(b);
  });

  it('changes with the filters, in any order of entry', () => {
    const base = { range: { from: 'a', to: 'b' }, order: 'newest' };
    expect(feedKeyOf({ ...base, excluded: ['2', '1'], tags: new Set(['y', 'x']) }))
      .toBe(feedKeyOf({ ...base, excluded: ['1'], typeExcluded: ['2'], tags: ['x', 'y'] }));
    expect(feedKeyOf({ ...base, tags: ['x'] })).not.toBe(feedKeyOf(base));
  });

  it('a place matches only its own key and needs a day', () => {
    expect(placeMatches({ feedKey: 'k', day: '2026-11-03' }, 'k')).toBe(true);
    expect(placeMatches({ feedKey: 'k', day: '2026-11-03' }, 'j')).toBe(false);
    expect(placeMatches({ feedKey: 'k', day: null }, 'k')).toBe(false);
    expect(placeMatches(null, 'k')).toBe(false);
  });
});

describe('sessionMatchesFocus', () => {
  it('matches a time inside the sitting, with a minute of slack', () => {
    expect(sessionMatchesFocus(session(1e6, 2e6), { startTime: 1.5e6 })).toBe(true);
    expect(sessionMatchesFocus(session(1e6, 2e6), { startTime: 1e6 - 30000 })).toBe(true);
    expect(sessionMatchesFocus(session(1e6, 2e6), { startTime: 1e6 - 120000 })).toBe(false);
    expect(sessionMatchesFocus(session(1e6, 2e6), { startTime: 2e6 + 120000 })).toBe(false);
  });

  it('checks the page when the focus names one', () => {
    expect(sessionMatchesFocus(session(1e6, 2e6), { startTime: 1.5e6, book: '388', pageId: '42' })).toBe(true);
    expect(sessionMatchesFocus(session(1e6, 2e6), { startTime: 1.5e6, book: '388', pageId: '43' })).toBe(false);
  });

  it('never matches without a time or a focus', () => {
    expect(sessionMatchesFocus(session(1, 2), { book: '388', pageId: '42' })).toBe(false);
    expect(sessionMatchesFocus(session(1, 2), null)).toBe(false);
    expect(sessionMatchesFocus(null, { startTime: 1 })).toBe(false);
  });
});

describe('focusFresh', () => {
  it('is fresh for a while after it was asked', () => {
    expect(focusFresh({ n: 1, at: 1000 }, 1000 + FOCUS_FRESH_MS)).toBe(true);
    expect(focusFresh({ n: 1, at: 1000 }, 1001 + FOCUS_FRESH_MS)).toBe(false);
    expect(focusFresh({ n: 0, at: 1000 }, 1000)).toBe(false);
    expect(focusFresh(null)).toBe(false);
  });
});

describe('grownFrom', () => {
  it('names the picked range when scrolling widened it', () => {
    expect(grownFrom({ from: '2026-11-03', to: '2026-11-03' }, { from: '2026-10-24', to: '2026-11-03' }))
      .toEqual({ from: '2026-11-03', to: '2026-11-03' });
  });

  it('is null when equal, unrelated or unknown', () => {
    const r = { from: '2026-11-03', to: '2026-11-03' };
    expect(grownFrom(r, { ...r })).toBeNull();
    expect(grownFrom(r, { from: '2026-11-04', to: '2026-11-05' })).toBeNull();
    expect(grownFrom({ from: null, to: null }, r)).toBeNull();
    expect(grownFrom(null, r)).toBeNull();
  });
});

describe('pageHiddenByFilter / withPageShown', () => {
  const raw = index({ a: { book: '388', pageId: '42', days: { '2026-11-03': 5 } }, b: { book: '390', pageId: '1', days: {} } });
  const filtered = index({ b: raw.pages.b });

  it('says when the filters hide a page that has ink', () => {
    expect(pageHiddenByFilter(raw, filtered, '388', '42')).toBe(true);
    expect(pageHiddenByFilter(raw, filtered, '390', '1')).toBe(false);
    expect(pageHiddenByFilter(raw, filtered, '999', '1')).toBe(false);
    expect(pageHiddenByFilter(raw, filtered, null, null)).toBe(false);
  });

  it('puts one page back whole, leaving the rest as filtered', () => {
    const shown = withPageShown(filtered, raw, { book: '388', pageId: '42' });
    expect(Object.keys(shown.pages).sort()).toEqual(['a', 'b']);
    expect(shown.pages.a).toBe(raw.pages.a);
    expect(filtered.pages.a).toBeUndefined();
  });

  it('returns the same object when there is nothing to add', () => {
    expect(withPageShown(filtered, raw, null)).toBe(filtered);
    expect(withPageShown(filtered, raw, { book: '390', pageId: '1' })).toBe(filtered);
    expect(withPageShown(null, raw, { book: '388', pageId: '42' })).toBeNull();
  });

  it('under a tag filter, a page without scoped ink on the clicked day counts as hidden (review fix)', () => {
    const rawT = index({ a: { book: '388', pageId: '42', days: { '2026-11-03': 5, '2026-11-04': 2 } } });
    const scoped = index({ a: { book: '388', pageId: '42', days: { '2026-11-04': 2 } } });
    expect(pageHiddenByFilter(rawT, scoped, '388', '42', '2026-11-03')).toBe(true);
    expect(pageHiddenByFilter(rawT, scoped, '388', '42', '2026-11-04')).toBe(false);
    expect(pageHiddenByFilter(rawT, scoped, '388', '42')).toBe(false);
    const shown = withPageShown(scoped, rawT, { book: '388', pageId: '42', day: '2026-11-03' });
    expect(shown.pages.a).toBe(rawT.pages.a);
    expect(withPageShown(scoped, rawT, { book: '388', pageId: '42', day: '2026-11-04' })).toBe(scoped);
  });
});

describe('timelineSummaryText', () => {
  it('counts days, pages and strokes', () => {
    expect(timelineSummaryText({ days: 5, pages: 9, strokes: 4210 })).toBe(`5 days · 9 pages · ${(4210).toLocaleString()} strokes`);
    expect(timelineSummaryText({ days: 1, pages: 1, strokes: 1 })).toBe('1 day · 1 page · 1 stroke');
    expect(timelineSummaryText(null)).toBe('0 days · 0 pages · 0 strokes');
  });

  it('says block scope under a tag filter', () => {
    expect(timelineSummaryText({ days: 1, pages: 2, strokes: 310 }, ['P2026-141']))
      .toBe('1 day · 2 pages · 310 strokes · only the blocks under P2026-141');
    expect(timelineSummaryText({ days: 1, pages: 2, strokes: 3 }, ['Tom', 'P2026-141', 'beam']))
      .toBe('1 day · 2 pages · 3 strokes · only the blocks under Tom, P2026-141 or beam');
  });
});

describe('dayLabel (TL-11)', () => {
  it('adds the year only outside the current year', async () => {
    const { dayLabel } = await import('../timeline.js');
    const now = new Date(2026, 10, 30).getTime();
    expect(dayLabel('2026-10-28', undefined, now)).not.toMatch(/2026/);
    expect(dayLabel('2025-12-30', undefined, now)).toMatch(/2025/);
    expect(dayLabel('2025-12-30', { day: 'numeric', month: 'short' }, now)).toMatch(/2025/);
    expect(dayLabel('nonsense', undefined, now)).toBe('nonsense');
    expect(dayLabel(null, undefined, now)).toBe('');
  });
});

describe('presetText (TL-12)', () => {
  it('names the dates each preset picks', async () => {
    const { presetText } = await import('../timeline-range.js');
    const fmt = (d) => d.slice(5);
    const extent = { first: '2026-01-01', last: '2026-11-03' };
    const range = { from: '2026-11-03', to: '2026-11-03' };
    expect(presetText('latest', range, extent, fmt)).toEqual({ label: 'Last day with ink', dates: '11-03' });
    expect(presetText('day', range, extent, fmt)).toEqual({ label: 'Just 11-03', dates: '' });
    expect(presetText('week', range, extent, fmt)).toEqual({ label: 'Week to 11-03', dates: '10-28 – 11-03' });
    expect(presetText('month', range, extent, fmt)).toEqual({ label: '30 days to 11-03', dates: '10-05 – 11-03' });
    expect(presetText('week', range, null, fmt)).toEqual({ label: '7 days', dates: '' });
  });
});
