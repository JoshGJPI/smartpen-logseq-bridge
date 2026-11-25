/**
 * Save copies as page (v3.31.0, V4-05): lib/create-page.js.
 */
import { describe, it, expect } from 'vitest';
import { parsePageTarget, placeCopies, storedBottom, copiesLabel, BELOW_GAP } from '$lib/create-page.js';

const copy = (ys) => ({ dotArray: ys.map((y) => ({ x: 1, y })) });

describe('parsePageTarget', () => {
  it('takes volume keys and suffixed pages', () => {
    expect(parsePageTarget('388v2', '151b')).toEqual({ book: '388v2', pageId: '151b', page: 151, suffixed: true, error: null });
    expect(parsePageTarget(' 3017 ', '42')).toEqual({ book: '3017', pageId: '42', page: 42, suffixed: false, error: null });
    expect(parsePageTarget('388', '12B').pageId).toBe('12b');
  });

  it('says what is wrong with a bad notebook or page', () => {
    expect(parsePageTarget('abc', '1').error).toMatch(/notebook/);
    expect(parsePageTarget('388', '12bc').error).toMatch(/page/);
    expect(parsePageTarget('388', '-1').pageId).toBe(null);
  });

  it('treats blanks as not chosen yet, not as errors', () => {
    expect(parsePageTarget('', '')).toEqual({ book: null, pageId: null, page: null, suffixed: false, error: null });
  });
});

describe('placeCopies', () => {
  const existing = [{ points: [[0, 10], [0, 40, 1, 2]] }, { points: [[0, 25]] }];

  it('puts copies below the lowest stored ink, with a gap', () => {
    const out = placeCopies([copy([0, 3]), copy([1])], existing, 'below');
    expect(out[0].dotArray.map((d) => d.y)).toEqual([40 + BELOW_GAP, 43 + BELOW_GAP]);
    expect(out[1].dotArray[0].y).toBe(41 + BELOW_GAP);
  });

  it('leaves them at the top left on top, on an empty or missing page, and never changes its input', () => {
    const input = [copy([0, 3])];
    expect(placeCopies(input, existing, 'top')).toBe(input);
    expect(placeCopies(input, null, 'below')).toBe(input);
    expect(placeCopies(input, [], 'below')).toBe(input);
    placeCopies(input, existing, 'below');
    expect(input[0].dotArray[0].y).toBe(0);
  });

  it('reads the bottom of stored strokes', () => {
    expect(storedBottom(existing)).toBe(40);
    expect(storedBottom(null)).toBe(-Infinity);
  });

  it('names copies', () => {
    expect(copiesLabel(1)).toBe('1 copy');
    expect(copiesLabel(18)).toBe('18 copies');
  });
});
