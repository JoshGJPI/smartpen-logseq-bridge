import { describe, it, expect } from 'vitest';
import { clampPanel, readPanelWidths, PANEL_LIMITS } from '../panel-widths.js';

describe('clampPanel', () => {
  it('keeps a size within its limits and the room there is', () => {
    expect(clampPanel('left-reading', 341.6)).toBe(342);
    expect(clampPanel('left-reading', 10)).toBe(PANEL_LIMITS['left-reading'].min);
    expect(clampPanel('left-reading', 5000)).toBe(PANEL_LIMITS['left-reading'].max);
    expect(clampPanel('left-reading', 600, 400)).toBe(400);
    // Never below the least, however little room.
    expect(clampPanel('left-reading', 600, 50)).toBe(PANEL_LIMITS['left-reading'].min);
  });
  it('keeps a share as a fraction', () => {
    expect(clampPanel('reader-text', 0.41234)).toBe(0.412);
    expect(clampPanel('reader-text', 2)).toBe(0.75);
  });
  it('refuses what is not a size', () => {
    for (const v of [NaN, null, undefined, '300', Infinity]) expect(clampPanel('left-reading', v)).toBeNull();
    expect(clampPanel('nope', 300)).toBeNull();
  });
});

it('readPanelWidths drops unknown ids and bad values', () => {
  expect(readPanelWidths({ 'left-reading': 400, 'feed-ink': 'x', other: 5 })).toEqual({ 'left-reading': 400 });
  expect(readPanelWidths(null)).toEqual({});
});
