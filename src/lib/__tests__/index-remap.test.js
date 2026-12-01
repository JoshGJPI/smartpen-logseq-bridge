import { describe, it, expect } from 'vitest';
import { remapByIdentity, positionMover, remapPointKeys } from '../index-remap.js';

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


describe('positionMover / remapPointKeys (v4.0.0 review fix)', () => {
  const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' }, d = { id: 'd' };

  it('is null when nothing moved or the array shrank', () => {
    expect(positionMover([a, b], [a, b, c])).toBeNull();
    expect(positionMover([a, b, c], [a, b])).toBeNull();
  });

  it('maps each old position to where its stroke went', () => {
    const move = positionMover([a, b, c], [d, a, c, b]);
    expect(move(0)).toBe(1);
    expect(move(1)).toBe(3);
    expect(move(2)).toBe(2);
  });

  it('point keys follow their strokes, the point index unchanged', () => {
    const move = positionMover([a, b], [c, b, a]);
    const keys = new Set(['0:4', '1:0']);
    expect(remapPointKeys(keys, move)).toEqual(new Set(['2:4', '1:0']));
  });

  it('null when no key moved, or nothing selected', () => {
    const move = positionMover([a, b], [a, c, b]);
    expect(remapPointKeys(new Set(['0:1']), move)).toBeNull();
    expect(remapPointKeys(new Set(), move)).toBeNull();
  });
});
