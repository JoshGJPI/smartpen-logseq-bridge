import { describe, it, expect } from 'vitest';
import {
  REF_WIDTH, MIN_AUTO, SCALE_MIN, SCALE_MAX,
  autoInkWeight, inkWeight, clampScale, normalizeInkWeight
} from '$lib/ink-weight.js';
import { strokeToWidthRuns } from '$lib/viewer/page-svg.js';

describe('autoInkWeight', () => {
  it('leaves wide pages as they were', () => {
    expect(autoInkWeight(REF_WIDTH)).toBe(1);
    expect(autoInkWeight(120)).toBe(1);
  });
  it('thins narrow frames in proportion', () => {
    expect(autoInkWeight(66)).toBeCloseTo(66 / REF_WIDTH, 6);
  });
  it('never goes below the floor, and ignores bad widths', () => {
    expect(autoInkWeight(5)).toBe(MIN_AUTO);
    expect(autoInkWeight(0)).toBe(1);
    expect(autoInkWeight(NaN)).toBe(1);
    expect(autoInkWeight(undefined)).toBe(1);
  });
});

describe('inkWeight', () => {
  it('multiplies the automatic part by the slider', () => {
    expect(inkWeight(66, { match: true, scale: 1.2 })).toBeCloseTo((66 / REF_WIDTH) * 1.2, 6);
  });
  it('skips the automatic part when match is off', () => {
    expect(inkWeight(66, { match: false, scale: 0.8 })).toBeCloseTo(0.8, 6);
  });
  it('defaults to matching at 100 %', () => {
    expect(inkWeight(200)).toBe(1);
  });
});

describe('prefs', () => {
  it('clamps the slider', () => {
    expect(clampScale(0.1)).toBe(SCALE_MIN);
    expect(clampScale(9)).toBe(SCALE_MAX);
    expect(clampScale('x')).toBe(1);
    expect(clampScale(null)).toBe(1);
  });
  it('reads junk as the defaults', () => {
    expect(normalizeInkWeight(null)).toEqual({ match: true, scale: 1 });
    expect(normalizeInkWeight({ match: 'no', scale: 2 })).toEqual({ match: true, scale: SCALE_MAX });
    expect(normalizeInkWeight({ match: false })).toEqual({ match: false, scale: 1 });
  });
});

describe('strokeToWidthRuns weight', () => {
  const stroke = { points: [[0, 0, 0, 400], [5, 0, 1, 400], [10, 0, 2, 400]] };
  const b = { minX: 0, minY: 0 };
  it('scales every run width', () => {
    const full = strokeToWidthRuns(stroke, b, {});
    const half = strokeToWidthRuns(stroke, b, {}, undefined, 0.5);
    expect(half[0].width).toBeCloseTo(full[0].width * 0.5, 1);
  });
  it('treats a bad weight as 1', () => {
    expect(strokeToWidthRuns(stroke, b, {}, undefined, 0)).toEqual(strokeToWidthRuns(stroke, b, {}));
  });
});
