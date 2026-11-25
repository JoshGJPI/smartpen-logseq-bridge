/**
 * The Timeline's active filters as chips (v3.31.0, V4-11): lib/timeline-filters.js.
 */
import { describe, it, expect } from 'vitest';
import { timelineFilterChips, filterButtonLabel } from '$lib/timeline-filters.js';

const books = [{ book: '388' }, { book: '388v2' }, { book: '3017' }];
const bookName = (b) => ({ 388: 'Field notes', '388v2': 'Field notes · Vol 2', 3017: 'JPI Dotted' }[b]);

describe('timelineFilterChips', () => {
  it('is empty with no filter', () => {
    expect(timelineFilterChips({ books })).toEqual([]);
    expect(filterButtonLabel(0)).toBe('Filter');
  });

  it('shows the type, the notebooks left out and each tag', () => {
    const chips = timelineFilterChips({
      books, excluded: new Set(['388']), typeFilter: 'Work', tags: new Set(['tom', '2327-018']),
      bookName, tagName: (t) => (t === 'tom' ? 'Tom' : t)
    });
    expect(chips.map((c) => [c.kind, c.label])).toEqual([
      ['type', 'Work'], ['books', 'Not Field notes'], ['tag', '2327-018'], ['tag', 'Tom']
    ]);
    expect(chips[1].title).toMatch(/Kept from last time/);
    expect(filterButtonLabel(chips.length)).toBe('Filter (4)');
  });

  it('names the notebooks kept, or counts them', () => {
    const only = timelineFilterChips({ books, excluded: new Set(['388', '388v2']), bookName });
    expect(only[0].label).toBe('Only JPI Dotted');
    const many = timelineFilterChips({ books: [...books, { book: '55' }], excluded: new Set(['388', '388v2']), bookName });
    expect(many[0].label).toBe('2 of 4 notebooks');
  });

  it('ignores an exclusion of a notebook not listed', () => {
    expect(timelineFilterChips({ books, excluded: new Set(['999']) })).toEqual([]);
  });
});
