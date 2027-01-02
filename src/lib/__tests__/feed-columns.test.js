import { describe, it, expect } from 'vitest';
import { feedColumns, percentOf } from '../viewer/feed-columns.js';

describe('feedColumns', () => {
  it('keeps the Points to column between its limits', () => {
    expect(feedColumns(1000, true).aside).toBe(208);
    expect(feedColumns(1434, true).aside).toBe(208);
    expect(feedColumns(3000, true).aside).toBe(300);
    expect(feedColumns(1600, true, { widths: { 'feed-points': 420 } }).aside).toBe(420);
  });
  it('the ink alone stops at a readable width, and gives way to the column', () => {
    expect(feedColumns(1010, false).pxPerUnit).toBeGreaterThan(feedColumns(1010, true).pxPerUnit);
    expect(feedColumns(2400, true).pxPerUnit).toBe(feedColumns(3400, false).pxPerUnit);
    expect(feedColumns(2400, false).text).toBe(0);
  });
  it('shares the room between text and ink', () => {
    const c = feedColumns(1600, false, { text: true });
    expect(c.text).toBe(Math.round((1180 - 24) * 5 / 13));
    const dragged = feedColumns(1600, false, { text: true, widths: { 'feed-text': 300 } });
    expect(dragged.text).toBe(300);
    expect(dragged.pxPerUnit).toBeGreaterThan(c.pxPerUnit);
  });
  it('a size dragged in a wide window leaves the ink room in a narrow one', () => {
    const c = feedColumns(1000, true, { text: true, widths: { 'feed-text': 900, 'feed-both': 1900, 'feed-points': 560 } });
    expect(c.text).toBeGreaterThanOrEqual(160);
    expect(c.text + c.aside + 24 + 26 + 204).toBeLessThan(1000);
  });
  it('never goes below a readable scale, measured or not', () => {
    expect(feedColumns(0, false).pxPerUnit).toBe(4);
    expect(feedColumns(undefined, true, { text: true }).pxPerUnit).toBe(4);
  });

  it('the sizes View offers: what shows, and what there is room for', () => {
    const { pages, side } = feedColumns(1434, true).sizes;
    expect(pages).toMatchObject({ id: 'feed-ink', now: 820, usual: 820 });
    expect(percentOf(pages)).toEqual({ now: 100, min: 55, max: 120, off: false });
    expect(side).toMatchObject({ id: 'feed-points', now: 208, min: 140 });
    expect(feedColumns(1434, true, { widths: { 'feed-ink': 615, 'feed-points': 145 } }).sizes)
      .toMatchObject({ pages: { now: 615 }, side: { now: 145 } });
    expect(feedColumns(1434, false, { text: true }).sizes).toMatchObject({ pages: { id: 'feed-both', usual: 1180 }, side: null });
  });

  it('no room to choose: the size is off', () => {
    expect(percentOf(feedColumns(600, false).sizes.pages).off).toBe(true);
  });
});
