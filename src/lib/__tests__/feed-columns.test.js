import { describe, it, expect } from 'vitest';
import { feedColumns } from '../viewer/feed-columns.js';

describe('feedColumns', () => {
  it('keeps the column between its limits', () => {
    expect(feedColumns(1000, true).aside).toBe(208);
    expect(feedColumns(1434, true).aside).toBe(208);
    expect(feedColumns(3000, true).aside).toBe(300);
  });
  it('gives the ink more room without the column, up to the widest content', () => {
    expect(feedColumns(1194, false).pxPerUnit).toBeGreaterThan(feedColumns(1194, true).pxPerUnit);
    expect(feedColumns(2400, true).pxPerUnit).toBe(feedColumns(3400, false).pxPerUnit);
  });
  it('never goes below a readable scale, measured or not', () => {
    expect(feedColumns(0, false).pxPerUnit).toBe(4);
    expect(feedColumns(undefined, true).pxPerUnit).toBe(4);
  });
});
