import { describe, it, expect } from 'vitest';
import { spanLabel, dayNumber, dayWords } from '../timeline-span-label.js';

const opts = { day: 'numeric', month: 'long', year: 'numeric' };

describe('spanLabel', () => {
  it('is empty when an end is not a day', () => {
    expect(spanLabel('', '2026-11-03', opts)).toBe('');
    expect(spanLabel('2026-11-03', null, opts)).toBe('');
  });

  it('names both ends of a range', () => {
    const s = spanLabel('2026-11-03', '2026-11-05', opts);
    expect(s).toContain('2026');
    expect(s).toContain('3');
    expect(s).toContain('5');
  });
});

describe('dayNumber and dayWords', () => {
  it('names the day for the margin and beside it, with the year only when it differs', () => {
    expect(dayNumber('2026-12-06')).toBe('6');
    expect(dayWords('2026-12-16', '2026-12-16')).toEqual({ weekday: 'Wednesday', when: 'Today' });
    expect(dayWords('2026-11-04', '2026-12-16').when).toBe('November');
    expect(dayWords('2025-12-16', '2026-12-16').when).toBe('December 2025');
    expect(dayWords('nope', null)).toEqual({ weekday: 'nope', when: '' });
  });
});
