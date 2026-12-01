import { describe, it, expect } from 'vitest';
import { pagesGrown, timelineLoadText } from '../timeline-load.js';

describe('timeline load toast (TL-08)', () => {
  it('finds the pages a load added strokes to', () => {
    const before = new Map([['a', 3], ['b', 2]]);
    const after = new Map([['a', 3], ['b', 5], ['c', 1]]);
    expect(pagesGrown(before, after)).toEqual(['b', 'c']);
    expect(pagesGrown(null, new Map([['a', 1]]))).toEqual(['a']);
  });

  it('says what was added and that the canvas kept what it had', () => {
    expect(timelineLoadText({ imported: 312, before: 1240, pages: 2 }))
      .toBe('Added 312 strokes to the Editor. The 1,240 already in the Editor stay. Pages are in date order.');
    expect(timelineLoadText({ imported: 1, before: 0, pages: 1 }))
      .toBe('Added 1 stroke to the Editor. Pages are in date order.');
  });

  it('names the tag blocks of a scoped load, and says when nothing was new', () => {
    expect(timelineLoadText({ imported: 5, before: 0, pages: 1, tags: 'Tom' }))
      .toBe('Added 5 strokes to the Editor in the Tom blocks; the rest of the page is grey context. Pages are in date order.');
    expect(timelineLoadText({ imported: 0 })).toBe('Nothing new: that ink is already in the Editor.');
    expect(timelineLoadText({ imported: 0, tags: 'Tom' })).toMatch(/^Nothing new in the Tom blocks/);
  });
});

import { recordOpenTasks } from '../tasks.js';

describe('Timeline card open tasks', () => {
  it('counts TODO and WAITING from the scan summary', () => {
    expect(recordOpenTasks({ tasks: [{ checked: false }, { checked: false, marker: 'WAITING' }, { checked: true }] })).toBe(2);
    expect(recordOpenTasks(null)).toBe(0);
  });
});
