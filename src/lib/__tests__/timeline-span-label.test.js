import { describe, it, expect } from 'vitest';
import { spanLabel } from '../timeline-span-label.js';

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
