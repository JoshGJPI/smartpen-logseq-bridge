/**
 * lib/canvas-keep-view.js: the same ink stays in view when the Editor's canvas changes width.
 */
import { describe, it, expect, vi } from 'vitest';
import { viewForWidth, createViewKeeper } from '$lib/canvas-keep-view.js';

describe('viewForWidth', () => {
  it('all in view and still fits: centred as it was', () => {
    expect(viewForWidth({ left: 100, right: 900, from: 1000, to: 840 })).toEqual({ dx: -80 });
  });
  it('all in view and no longer fits: fit again', () => {
    expect(viewForWidth({ left: 50, right: 950, from: 1000, to: 700 })).toEqual({ dx: 0, fit: true });
  });
  it('ink exactly as wide as the canvas counts as in view', () => {
    expect(viewForWidth({ left: 0, right: 1000, from: 1000, to: 1200 })).toEqual({ dx: 100 });
  });
  it('part in view: moved left only as far as that part needs', () => {
    expect(viewForWidth({ left: 600, right: 1500, from: 1000, to: 700 })).toEqual({ dx: -300 });
    expect(viewForWidth({ left: -500, right: 400, from: 1000, to: 700 }).dx).toBeCloseTo(0);
  });
  it('part in view and too wide to keep, or a wider canvas: stays put', () => {
    expect(viewForWidth({ left: -500, right: 2000, from: 1000, to: 700 })).toEqual({ dx: 0 });
    expect(viewForWidth({ left: 600, right: 1500, from: 1000, to: 1300 })).toEqual({ dx: 0 });
  });
  it('nothing in view, no ink or no numbers: stays put', () => {
    expect(viewForWidth({ left: 1200, right: 1500, from: 1000, to: 700 })).toEqual({ dx: 0 });
    expect(viewForWidth({ left: 5, right: 5, from: 1000, to: 700 })).toEqual({ dx: 0 });
    expect(viewForWidth({ left: Infinity, right: -Infinity, from: 1000, to: 700 })).toEqual({ dx: 0 });
  });
});

/** Just what the keeper reads and calls; the component's own resize sets viewWidth after it. */
function makeRenderer(over = {}) {
  return {
    scale: 1, zoom: 1, panX: 0, panY: 20, viewWidth: 1000, minZoom: 0.25, bounds: { minX: 100, maxX: 900 }, next: 1000,
    setZoom(z) { this.zoom = z; },
    pan(dx, dy) { this.panX += dx; this.panY += dy; },
    resize() { this.viewWidth = this.next; },
    fitToContent() { this.zoom = this.viewWidth / 1000; this.panX = 0; this.panY = 5; },
    ...over
  };
}
const widths = (keeper, r, ...ws) => { for (const w of ws) { r.next = w; keeper.resized(r, w); r.resize(); } };

describe('createViewKeeper', () => {
  it('closing again puts back exactly the view there was, also after a refit and a drag', () => {
    const onZoom = vi.fn();
    const r = makeRenderer();
    widths(createViewKeeper(onZoom), r, 700, 650, 600);
    expect(r.zoom).toBeLessThan(1);
    expect(onZoom).toHaveBeenLastCalledWith(r.zoom);
    const keeper = createViewKeeper(onZoom);
    const s = makeRenderer();
    widths(keeper, s, 700, 600, 1000);
    expect([s.zoom, s.panX, s.panY]).toEqual([1, 0, 20]);
  });
  it('a view the user changed meanwhile is the new starting point', () => {
    const keeper = createViewKeeper();
    const r = makeRenderer();
    widths(keeper, r, 700);
    r.setZoom(2); r.panX = -300; r.panY = 0;
    widths(keeper, r, 1000);
    expect([r.zoom, r.panX, r.panY]).toEqual([2, -300, 0]);
  });
  it('never fits below the smallest zoom, and ignores a hidden canvas', () => {
    const r = makeRenderer({ minZoom: 0.8 });
    const keeper = createViewKeeper();
    widths(keeper, r, 500);
    expect(r.zoom).toBe(0.8);
    const before = r.panX;
    keeper.resized(r, 0);
    expect(r.panX).toBe(before);
  });
});
