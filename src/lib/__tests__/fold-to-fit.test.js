import { describe, it, expect } from 'vitest';
import { foldOrder, rowOverflow } from '../fold-to-fit.js';

describe('foldOrder', () => {
  it('folds the highest priority first, each once', () => {
    expect(foldOrder(['3', '9', 3, '5', '9'])).toEqual([9, 5, 3]);
  });

  it('ignores missing and non-numeric priorities', () => {
    expect(foldOrder(['', 'x', undefined, null, '2'])).toEqual([2]);
  });

  it('is empty for nothing to fold', () => {
    expect(foldOrder([])).toEqual([]);
    expect(foldOrder(null)).toEqual([]);
  });
});

describe('rowOverflow', () => {
  it('adds widths and the gaps between them', () => {
    expect(rowOverflow([100, 50, 50], 8, 216)).toBe(0);
    expect(rowOverflow([100, 50, 50], 8, 200)).toBe(16);
  });

  it('is negative when there is room', () => {
    expect(rowOverflow([100], 8, 300)).toBe(-200);
  });

  it('skips zero-width (hidden) children and their gaps', () => {
    expect(rowOverflow([100, 0, 50], 10, 160)).toBe(0);
  });

  it('an empty row fits', () => {
    expect(rowOverflow([], 8, 300)).toBe(-300);
  });
});
