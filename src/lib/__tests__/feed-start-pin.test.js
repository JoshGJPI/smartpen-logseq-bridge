/**
 * feed-start-pin.test.js — where the Timeline opens when days are shown ahead of its range (v4.10.0).
 */
import { describe, it, expect, vi } from 'vitest';
import { createStartPin, firstRangeDay } from '$lib/viewer/feed-start-pin.js';

describe('createStartPin', () => {
  it('jumps only while armed, and holds endless scroll until released', () => {
    const pin = createStartPin();
    const jump = vi.fn();
    pin.apply(jump, '2026-12-07');
    expect(jump).not.toHaveBeenCalled();
    expect(pin.holding()).toBe(false);

    pin.arm(true);
    pin.apply(jump, '2026-12-07');
    expect(jump).toHaveBeenCalledWith('2026-12-07');
    expect(pin.holding()).toBe(true);
    pin.release();
    expect(pin.holding()).toBe(false);
  });

  it('hold() alone (a place returned to) holds endless scroll but never jumps', () => {
    const pin = createStartPin();
    const jump = vi.fn();
    pin.hold();
    pin.apply(jump, '2026-12-07');
    expect(jump).not.toHaveBeenCalled();
    expect(pin.holding()).toBe(true);
    pin.release();
    expect(pin.holding()).toBe(false);
  });

  it('a user scroll, click or key releases it; no day = no jump', () => {
    const pin = createStartPin();
    const jump = vi.fn();
    pin.arm(true);
    pin.apply(jump, null);
    pin.release();
    pin.apply(jump, '2026-12-07');
    expect(jump).not.toHaveBeenCalled();
  });
});

describe('firstRangeDay', () => {
  const skeleton = [
    { kind: 'day', day: '2027-01-02', empty: true },
    { kind: 'empty', from: '2026-12-08', to: '2027-01-01' },
    { kind: 'day', day: '2026-12-07' },
    { kind: 'day', day: '2026-12-05' }
  ];

  it('the newest day inside the range, past the days ahead', () => {
    expect(firstRangeDay(skeleton, { from: '2026-12-01', to: '2026-12-07' })).toBe('2026-12-07');
    expect(firstRangeDay(skeleton, { from: '2026-12-07', to: '2026-12-01' })).toBe('2026-12-07');
  });

  it('null without a range or a day in it', () => {
    expect(firstRangeDay(skeleton, { from: '2026-11-01', to: '2026-11-02' })).toBeNull();
    expect(firstRangeDay([], { from: '2026-12-01', to: '2026-12-07' })).toBeNull();
    expect(firstRangeDay(skeleton, null)).toBeNull();
  });
});

describe('firstRangeDay prefers today', () => {
  const skeleton = [
    { kind: 'day', day: '2027-01-22', empty: true },
    { kind: 'empty', from: '2026-12-08', to: '2027-01-21' },
    { kind: 'day', day: '2026-12-07', empty: true },
    { kind: 'empty', from: '2026-12-06', to: '2026-12-06' },
    { kind: 'day', day: '2026-12-05' }
  ];

  it('today shown as an empty header beats the range\'s newest ink day', () => {
    expect(firstRangeDay(skeleton, { from: '2026-12-05', to: '2026-12-05' }, '2026-12-07')).toBe('2026-12-07');
  });

  it('today not in the outline: the range\'s newest day', () => {
    expect(firstRangeDay(skeleton, { from: '2026-12-05', to: '2026-12-05' }, '2026-12-08')).toBe('2026-12-05');
  });
});
