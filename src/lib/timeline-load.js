/**
 * timeline-load — what a Timeline load into the Editor says afterwards (TL-08, deferred past Wave 3).
 *
 * Loads always merge into the canvas (lib/storage/load-range.js never replaces: it can't drop
 * unsaved work), so the toast names what came in and what was already there, and offers to show
 * only the pages this load touched. Pure: the store (stores/timeline-actions.js) passes the counts.
 */
import { plural } from './plural.js';

const num = (n) => Number(n || 0).toLocaleString('en-US');

/**
 * Page keys (the `pages` store's) whose stroke count grew between two snapshots.
 * @param {Map<string, number>} before  page key -> strokes on the canvas before the load
 * @param {Map<string, number>} after   the same after it
 * @returns {string[]}
 */
export function pagesGrown(before, after) {
  const out = [];
  for (const [key, n] of after || []) if (n > ((before && before.get(key)) || 0)) out.push(key);
  return out;
}

/**
 * The toast sentence after a load.
 * @param {{ imported: number, before: number, pages: number, tags?: string|null }} r
 *   imported: strokes the load added; before: strokes on the canvas before it; pages: pages it read;
 *   tags: the tag filter's names when the load was scoped to their blocks
 * @returns {string}
 */
export function timelineLoadText({ imported = 0, before = 0, pages = 0, tags = null } = {}) {
  const what = `${num(imported)} ${plural(imported, 'stroke')}`;
  const scoped = tags ? ` in the ${tags} blocks; the rest of ${pages === 1 ? 'the page' : 'the pages'} is grey context` : '';
  if (!imported) {
    return tags
      ? `Nothing new in the ${tags} blocks: it is already in the Editor or there is none.`
      : 'Nothing new: that ink is already in the Editor.';
  }
  const already = before ? ` The ${num(before)} already in the Editor stay.` : '';
  return `Added ${what} to the Editor${scoped}.${already} Pages are in date order.`;
}
