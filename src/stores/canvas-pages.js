/**
 * canvas-pages — which canvas pages are shown (v4.0.0, V4-22). Was the bottom
 * bar's "Filter:" state inside StrokeCanvas; now one store, so the On canvas
 * tab's ticks, the bottom bar's Pages ▾ and the canvas agree.
 *
 * Keys are the `pages` store's ("S3/O1012/B388v2/P12"). New pages are shown,
 * pages that leave the canvas are dropped (lib/canvas-pages.js
 * nextShownPages). Session-only, like the rest of the canvas.
 */
import { writable } from 'svelte/store';
import { pages } from './strokes.js';
import { nextShownPages } from '$lib/canvas-pages.js';

export const shownPages = writable(new Set());

let previous = [];
pages.subscribe(($pages) => {
  const options = Array.from($pages.keys());
  const before = previous;
  previous = options;
  shownPages.update((cur) => {
    const next = nextShownPages(cur, before, options);
    // Same pages: keep the Set, so a flag edit (which re-derives `pages`) doesn't re-render the canvas filter.
    return next.size === cur.size && [...next].every((k) => cur.has(k)) ? cur : next;
  });
});

/** Show or hide one page. */
export function togglePageShown(key) {
  shownPages.update((cur) => {
    const next = new Set(cur);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
}

/** Show these pages (or hide them with `on` false), leaving the others as they are. */
export function setPagesShown(keys, on) {
  shownPages.update((cur) => {
    const next = new Set(cur);
    for (const k of keys) {
      if (on) next.add(k);
      else next.delete(k);
    }
    return next;
  });
}

/** Show every page on the canvas, or none. */
export function showAllPages(on, allKeys) {
  shownPages.set(on ? new Set(allKeys) : new Set());
}
