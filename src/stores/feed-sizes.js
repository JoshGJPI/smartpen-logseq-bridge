/**
 * The Timeline's two sizes as View ▾ shows them: the pages, and the column beside them. They are the widths you can also
 * drag (stores/panel-widths.js), as a percentage of the usual one; ink is drawn to its column's width, so this is its
 * zoom. TimelineFeed says what shows and what there is room for (lib/viewer/feed-columns.js `sizes`).
 */
import { writable, get } from 'svelte/store';
import { setPanelWidth } from './panel-widths.js';

/** `{ pages: size, side: size|null }` while the Timeline shows, a size being `{ id, now, usual, min, max }` in px. */
export const feedSizes = writable(null);

/** Called from a `$:`, so it stays quiet when nothing changed. */
export function noteFeedSizes(sizes) {
  if (JSON.stringify(get(feedSizes)) !== JSON.stringify(sizes)) feedSizes.set(sizes);
}

/** @param {number} percent of the usual size */
export function setFeedSize(size, percent) {
  setPanelWidth(size.id, (size.usual * percent) / 100, size.max);
}
