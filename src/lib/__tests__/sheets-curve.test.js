import { describe, it, expect } from 'vitest';
import { curveHandles, partOfCubic, bulge } from '../sheets/curve.js';

const cubics = (xy) => {
  const h = curveHandles(xy);
  return Array.from({ length: h.length / 4 }, (_, i) => [xy[2 * i], xy[2 * i + 1], xy[2 * i] + h[4 * i], xy[2 * i + 1] + h[4 * i + 1],
    xy[2 * i + 2] + h[4 * i + 2], xy[2 * i + 3] + h[4 * i + 3], xy[2 * i + 2], xy[2 * i + 3]]);
};
const at = (c, t) => partOfCubic(c, 0, t).slice(6);

describe('curveHandles', () => {
  it('an even arc comes out round', () => {
    const xy = Array.from({ length: 12 }, (_, i) => [1000 * Math.cos(i * 0.4), 1000 * Math.sin(i * 0.4)]).flat();
    for (const c of cubics(xy)) for (const t of [0.25, 0.5, 0.75]) expect(Math.hypot(...at(c, t))).toBeCloseTo(1000, -1);
  });
  it('a straight line stays straight, a corner sharp', () => {
    expect(bulge(10, 0, ...curveHandles([0, 0, 10, 0, 20, 0]).slice(0, 4))).toBe(0);
    expect([...curveHandles([0, 0, 100, 0, 100, 100])]).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
  it('hatching (back on itself) and a stop are never rounded', () => {
    expect([...curveHandles([0, 0, 100, 0, 5, 8, 100, 16])].every((n) => n === 0)).toBe(true);
    expect([...curveHandles([0, 0, 50, 0, 50, 0, 50, 90])].every((n) => Number.isFinite(n) && n === 0)).toBe(true);
  });
  it('does not swing out beside a short piece', () => {
    for (const c of cubics([0, 0, 400, 0, 404, 3, 410, 10])) {
      const [xs, ys] = [[c[0], c[6]], [c[1], c[7]]].map((v) => [Math.min(...v), Math.max(...v)]);
      for (let t = 0; t <= 1; t += 0.05) {
        const [x, y] = at(c, t);
        expect(x).toBeGreaterThanOrEqual(xs[0] - 2);
        expect(x).toBeLessThanOrEqual(xs[1] + 2);
        expect(y).toBeGreaterThanOrEqual(ys[0] - 2);
        expect(y).toBeLessThanOrEqual(ys[1] + 2);
      }
    }
  });
  it('copes with one and two points', () => {
    expect(curveHandles([1, 1])).toHaveLength(0);
    expect([...curveHandles([0, 0, 5, 5])]).toEqual([0, 0, 0, 0]);
  });
});

it('partOfCubic cuts without changing the curve', () => {
  const c = [0, 0, 10, 30, 40, 30, 50, 0];
  const part = partOfCubic(c, 0.25, 0.75);
  expect(part.slice(0, 2)).toEqual(at(c, 0.25));
  const [mid, whole] = [at(part, 0.5), at(c, 0.5)];
  expect(mid[0]).toBeCloseTo(whole[0], 9);
  expect(mid[1]).toBeCloseTo(whole[1], 9);
});
