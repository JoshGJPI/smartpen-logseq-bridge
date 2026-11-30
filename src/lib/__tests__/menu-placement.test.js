import { describe, it, expect } from 'vitest';
import { menuPlacement } from '../menu-placement.js';

const btn = (top, h = 20) => ({ top, bottom: top + h });

describe('menuPlacement', () => {
  it('opens below when it fits', () => {
    const p = menuPlacement(btn(100), 200, 800);
    expect(p.side).toBe('below');
    expect(p.top).toBe(124);
    expect(p.bottom).toBeNull();
    expect(p.maxHeight).toBe(800 - 8 - 124);
  });

  it('flips up near the bottom of the window', () => {
    const p = menuPlacement(btn(700), 200, 800);
    expect(p.side).toBe('above');
    expect(p.bottom).toBe(800 - 700 + 4);
    expect(p.top).toBeNull();
    expect(p.maxHeight).toBe(700 - 4 - 8);
  });

  it('fits neither side: clamps to the bigger side (below)', () => {
    const p = menuPlacement(btn(150), 900, 600);
    expect(p.side).toBe('below');
    expect(p.maxHeight).toBe(600 - 8 - 174);
  });

  it('fits neither side: clamps to the bigger side (above)', () => {
    const p = menuPlacement(btn(400), 900, 600);
    expect(p.side).toBe('above');
    expect(p.maxHeight).toBe(400 - 12);
  });

  it('exactly fitting below stays below', () => {
    const p = menuPlacement(btn(100), 800 - 8 - 124, 800);
    expect(p.side).toBe('below');
  });

  it('never returns a negative max height', () => {
    const p = menuPlacement({ top: -50, bottom: 900 }, 100, 600);
    expect(p.maxHeight).toBeGreaterThanOrEqual(0);
  });
});
