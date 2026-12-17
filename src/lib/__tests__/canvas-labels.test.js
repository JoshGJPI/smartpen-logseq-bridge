import { describe, it, expect } from 'vitest';
import { labelFontPx, fitLabel } from '$lib/canvas-labels.js';

describe('canvas page labels', () => {
  it('stay a readable size at any zoom', () => {
    expect([0.05, 1, 5, NaN].map(labelFontPx)).toEqual([11, 13, 15, 13]);
  });

  it('take the fullest form that fits the sheet, or none', () => {
    const forms = ['Dec 17 · Field Dotted · P12', 'Dec 17 · P12', 'P12'];
    const at = (room) => fitLabel(forms, room, (t) => t.length * 6);
    expect([200, 100, 40, 10].map(at)).toEqual([forms[0], forms[1], 'P12', '']);
    expect(fitLabel([], 50, () => 1)).toBe('');
  });
});
