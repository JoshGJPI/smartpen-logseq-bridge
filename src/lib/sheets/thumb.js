/** A small picture of what an item shows (hidden strokes left out), for the On this sheet list. Kept with those strokes. */
import { generateThumbnailSVG } from '../viewer/page-svg.js';
import { visibleStrokes, INK_UNITS } from './ink.js';

const kept = new WeakMap();

export function itemThumb(ink, item) {
  if (!ink) return '';
  const shown = visibleStrokes(ink, item); // the same array while nothing about it changes
  if (!kept.has(shown)) {
    // Already upright, so no rotation here.
    kept.set(shown, generateThumbnailSVG(shown.map(({ xy }) => {
      const points = [];
      for (let i = 0; i < xy.length; i += 2) points.push([xy[i] / INK_UNITS, xy[i + 1] / INK_UNITS]);
      if (points.length === 1) points.push(points[0]); // a dot
      return { points };
    }), 104, 78));
  }
  return kept.get(shown);
}
