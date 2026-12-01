/**
 * index-remap — keep position-keyed sets (deletion marks, the selection)
 * pointing at the same strokes when the strokes array is re-ordered (v4.0.0).
 *
 * Loading a page merges its strokes in and re-sorts the whole array by time
 * (lib/storage/load-page.js mergeCanvasStrokes, also load-range.js), so a stroke
 * loaded earlier can move. A deletion mark left at its old position would delete
 * a different stroke at the next save. Strokes keep their object identity
 * through a merge, so each position is re-found by identity.
 *
 * Only for arrays that grew or kept their length: removals are re-pointed
 * explicitly by their callers (adjustDeletionsAfterRemoval,
 * adjustSelectionAfterDeletion), and an edit that replaces a stroke object in
 * place (a flag, a retime) leaves it where it was, so a position whose object
 * isn't found elsewhere stays.
 */

/**
 * @param {Array} prev  the strokes array before
 * @param {Array} next  the strokes array after
 * @param {Set<number>} indices  positions into `prev`
 * @returns {Set<number>|null}  the positions into `next`, or null when nothing moved
 */
export function remapByIdentity(prev, next, indices) {
  if (!Array.isArray(prev) || !Array.isArray(next) || !indices || indices.size === 0) return null;
  if (next.length < prev.length) return null;
  let where = null;
  let moved = false;
  const out = new Set();
  for (const i of indices) {
    const obj = prev[i];
    if (obj === undefined || next[i] === obj) { out.add(i); continue; }
    if (!where) {
      where = new Map();
      next.forEach((s, j) => { if (!where.has(s)) where.set(s, j); });
    }
    const j = where.get(obj);
    if (j === undefined) { out.add(i); continue; }
    out.add(j);
    moved = true;
  }
  return moved ? out : null;
}

/**
 * Where each position of `prev` went in `next`, by identity (v4.0.0 review fix: one mapping for the
 * stroke selection, `lastSelectedIndex` and the point-edit keys). Same rules as remapByIdentity: only
 * for an array that grew or kept its length; a position whose object isn't found keeps its index.
 * @returns {((i: number) => number)|null}  null when nothing moved
 */
export function positionMover(prev, next) {
  if (!Array.isArray(prev) || !Array.isArray(next) || next.length < prev.length) return null;
  let where = null;
  let moved = false;
  for (let i = 0; i < prev.length; i++) {
    if (next[i] === prev[i]) continue;
    moved = true;
    break;
  }
  if (!moved) return null;
  return (i) => {
    const obj = prev[i];
    if (obj === undefined || next[i] === obj) return i;
    if (!where) {
      where = new Map();
      next.forEach((s, j) => { if (!where.has(s)) where.set(s, j); });
    }
    const j = where.get(obj);
    return j === undefined ? i : j;
  };
}

/**
 * Point-edit keys ("strokeIdx:pointIdx") moved with their strokes.
 * @param {Set<string>} keys
 * @param {(i: number) => number} move  from positionMover
 * @returns {Set<string>|null}  null when no key changed
 */
export function remapPointKeys(keys, move) {
  if (!keys || keys.size === 0 || typeof move !== 'function') return null;
  let changed = false;
  const out = new Set();
  for (const key of keys) {
    const [si, pi] = String(key).split(':');
    const from = Number(si);
    const to = Number.isInteger(from) ? move(from) : from;
    if (to !== from) changed = true;
    out.add(`${to}:${pi}`);
  }
  return changed ? out : null;
}
