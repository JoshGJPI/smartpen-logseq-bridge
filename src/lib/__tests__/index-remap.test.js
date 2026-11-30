import { describe, it, expect } from 'vitest';
import { remapByIdentity } from '../index-remap.js';

const a = { t: 1 }, b = { t: 2 }, c = { t: 3 }, x = { t: 0 };

describe('remapByIdentity', () => {
  it('follows strokes moved by a re-sort after a merge', () => {
    expect([...remapByIdentity([a, b, c], [x, a, b, c], new Set([1]))]).toEqual([2]);
  });
  it('is null when nothing moved (appended at the end)', () => {
    expect(remapByIdentity([a, b], [a, b, c], new Set([0, 1]))).toBeNull();
  });
  it('keeps a position whose object was replaced in place (an edit)', () => {
    const b2 = { ...b };
    expect(remapByIdentity([a, b, c], [a, b2, c], new Set([1]))).toBeNull();
  });
  it('leaves removals to the explicit adjusters', () => {
    expect(remapByIdentity([a, b, c], [a, c], new Set([2]))).toBeNull();
  });
  it('handles empty input', () => {
    expect(remapByIdentity([a], [a], new Set())).toBeNull();
    expect(remapByIdentity(null, [a], new Set([0]))).toBeNull();
  });
});
