/** A small picture of what an item shows (hidden strokes left out), for the On this sheet list. Kept with the ink. */
import { generateThumbnailSVG } from '../viewer/page-svg.js';
import { visibleStrokes, INK_UNITS } from './ink.js';

const kept = new WeakMap();

export function itemThumb(ink, item) {
  if (!ink) return '';
  const key = JSON.stringify([item.only || null, item.hidden || null]);
  if (!kept.has(ink)) kept.set(ink, new Map());
  const byKey = kept.get(ink);
  if (!byKey.has(key)) {
    // Already upright, so no rotation here.
    const strokes = visibleStrokes(ink, item).map(({ xy }) => {
      const points = [];
      for (let i = 0; i < xy.length; i += 2) points.push([xy[i] / INK_UNITS, xy[i + 1] / INK_UNITS]);
      return { points };
    });
    byKey.set(key, generateThumbnailSVG(strokes, 104, 78));
  }
  return byKey.get(key);
}
