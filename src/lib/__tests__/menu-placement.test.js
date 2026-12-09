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

import { horizontalShift, roomWidth, popoverBounds } from '../menu-placement.js';

describe('horizontalShift (v4.11.0)', () => {
  const pane = { left: 560, right: 1400 };
  it('moves a menu that runs off the pane\'s left edge back inside it', () => {
    expect(horizontalShift({ left: 300, right: 820 }, pane)).toBe(268);
  });
  it('moves one past the right edge left', () => {
    expect(horizontalShift({ left: 1000, right: 1520 }, pane)).toBe(-128);
  });
  it('leaves one that fits', () => {
    expect(horizontalShift({ left: 600, right: 1120 }, pane)).toBe(0);
  });
  it('lines a too-wide menu up with the left edge', () => {
    expect(horizontalShift({ left: 900, right: 1900 }, { left: 560, right: 1000 })).toBe(-332);
  });
  it('null in, 0 out', () => {
    expect(horizontalShift(null, pane)).toBe(0);
    expect(horizontalShift({ left: 0, right: 10 }, null)).toBe(0);
  });
});

describe('roomWidth', () => {
  it('is the bounds less a margin each side, never negative', () => {
    expect(roomWidth({ left: 560, right: 1400 })).toBe(824);
    expect(roomWidth({ left: 0, right: 10 })).toBe(0);
    expect(roomWidth(null)).toBe(0);
  });
});

describe('popoverBounds', () => {
  it('narrows the window to every clipping ancestor and data-popover-bounds', () => {
    const outer = document.createElement('div');
    const pane = document.createElement('div');
    const inner = document.createElement('div');
    const el = document.createElement('div');
    outer.appendChild(pane); pane.appendChild(inner); inner.appendChild(el);
    const rects = new Map([[outer, { left: 0, right: 1400, width: 1400 }], [pane, { left: 560, right: 1400, width: 840 }], [inner, { left: 500, right: 1300, width: 800 }]]);
    for (const [n, r] of rects) n.getBoundingClientRect = () => r;
    pane.style.overflowX = 'hidden';
    inner.setAttribute('data-popover-bounds', '');
    const win = { innerWidth: 1500, getComputedStyle: (n) => ({ overflowX: n.style.overflowX || 'visible' }) };
    expect(popoverBounds(el, win)).toEqual({ left: 560, right: 1300 });
  });
  it('is the window with no ancestors', () => {
    expect(popoverBounds(null, { innerWidth: 900 })).toEqual({ left: 0, right: 900 });
  });
});
