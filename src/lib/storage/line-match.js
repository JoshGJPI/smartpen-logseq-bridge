/**
 * line-match — which stored strokes a MyScript line covers (moved out of
 * save-page.js in v3.21.0 so Relink's plan, lib/relink-plan.js, uses the very
 * same matching code as the save; tested through save-page.test.js and
 * relink-plan.test.js).
 */
import { yBoundsToNcode } from '$lib/myscript-api.js';
import { normalizeRotation, rotateStoredPoints } from '$lib/page-orientation.js';

/**
 * How far outside a line's own Y range a stroke may sit and still be counted as
 * part of it, in **Ncode units** (~2.4mm each; a recognised line is 2.4-5 units
 * tall across the saved corpus).
 *
 * MyScript's word boxes wrap the text core, so descenders, a stray i-dot and a
 * comma dropped below the baseline land just outside. This is the same number
 * TranscriptStrokePreview uses for its own "which strokes are this line?"
 * highlight - the two have to agree, or the preview shows one answer while the
 * saved lineId records another.
 */
export const LINE_MATCH_TOLERANCE_NCODE = 1;

/**
 * For each new MyScript line, find the storage-format strokes whose Y range
 * touches the line's. Used to attach lineId to strokes.
 *
 * A line's `yBounds` are MyScript **millimetres** measured from the batch
 * origin; stroke points are raw **Ncode**. They are not the same space, and
 * comparing them directly - as this did until Aug 2026 - links strokes to
 * whichever line happens to collide numerically. `yBoundsToNcode` is the inverse
 * of the transform `convertStrokesToMyScript` applied on the way out.
 *
 * The returned `overlap` is how much of the stroke's Y range falls inside the
 * line's, and is **negative** for a stroke matched only by the tolerance - so
 * ordering by it means "most overlapping, else nearest", which is what settles a
 * stroke that touches two lines.
 *
 * @param {Object} line - { yBounds: {minY, maxY} } in MyScript mm
 * @param {Array} storedStrokes - StoredStroke[]
 * @param {number} originNcodeY - see transcriptionOriginY
 * @param {number} tol - tolerance in Ncode units
 * @returns {Array<{id: string, overlap: number}>}
 */
export function strokesIntersectingLine(line, storedStrokes, originNcodeY, tol = LINE_MATCH_TOLERANCE_NCODE) {
  const range = yBoundsToNcode(line.yBounds, originNcodeY);
  // null covers an absent or unusable yBounds and an origin we could not work
  // out. Assigning nothing is right in both cases: a wrong link is worse than
  // none, since it also marks the stroke as already transcribed.
  if (!range) return [];

  const out = [];
  for (const s of storedStrokes) {
    if (!s.points || s.points.length === 0) continue;
    let minY = Infinity, maxY = -Infinity;
    for (const p of s.points) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    const overlap = Math.min(maxY, range.maxY) - Math.max(minY, range.minY);
    if (overlap >= -tol) out.push({ id: s.id, overlap });
  }
  return out;
}

/**
 * Stored strokes as the transcription saw them: turned upright when the page
 * was sent rotated (ActionBar records the rotation on the transcription), so
 * their Y can be compared with the batch's yBounds and origin. A matching-only
 * copy of `{ id, lineId, points }` — never what is written back.
 *
 * @param {Array} storedStrokes
 * @param {number} [rotation]
 * @returns {Array}
 */
export function strokesInTranscriptionFrame(storedStrokes, rotation) {
  if (!normalizeRotation(rotation)) return storedStrokes;
  return storedStrokes.map(s => ({ id: s.id, lineId: s.lineId ?? null, points: rotateStoredPoints(s.points || [], rotation) }));
}

/** How far apart two lines' boxes may be and still be one line read twice, in millimetres. */
const SAME_PLACE_MM = 3;
/** Of the shorter one's height: how much a line and a saved line's ink share when they are one line. */
const SAME_PLACE_SHARE = 0.5;

/**
 * "Is this the same place on the page?", for telling a line read twice from another line with the same
 * words (the save's and the Edit transcript dialog's duplicate check).
 *
 * A line's yBounds are millimetres from the top of ITS batch, so two batches' numbers don't compare: the
 * first line of every batch reads as 1-3 mm down, and "Action items" heading two of them was dropped as
 * a duplicate (2026-12-15). The saved line's linked ink says where it really is, so that is compared, in
 * Ncode. A saved line with no linked ink, or a run with no known origin, has only its box: compared
 * within 3 mm, as before.
 *
 * @param {Array} strokes  the page's stored strokes, in the run's frame (strokesInTranscriptionFrame)
 * @param {number|null} originNcodeY  the run's origin
 * @returns {(savedId: string, savedBounds: object|null, bounds: object|null) => boolean}
 */
export function samePlaceTest(strokes, originNcodeY) {
  const inkOf = new Map();
  for (const s of strokes || []) {
    if (!s || !s.lineId) continue;
    let ink = inkOf.get(s.lineId);
    for (const p of s.points || []) {
      if (!ink) inkOf.set(s.lineId, (ink = { minY: p[1], maxY: p[1] }));
      else if (p[1] < ink.minY) ink.minY = p[1];
      else if (p[1] > ink.maxY) ink.maxY = p[1];
    }
  }
  return (savedId, saved, bounds) => {
    const ink = inkOf.get(savedId);
    const at = originNcodeY == null ? null : yBoundsToNcode(bounds, originNcodeY);
    if (ink && at) {
      const shared = Math.min(ink.maxY, at.maxY) - Math.max(ink.minY, at.minY);
      return shared > 0 && shared >= SAME_PLACE_SHARE * Math.min(ink.maxY - ink.minY, at.maxY - at.minY);
    }
    if (!saved || !bounds) return false;
    return !(saved.maxY + SAME_PLACE_MM < bounds.minY || bounds.maxY + SAME_PLACE_MM < saved.minY);
  };
}

/**
 * Which MyScript line each stroke goes to: the line it overlaps most, else the
 * nearest within the tolerance; a stroke no line touches is left out. The one
 * rule Relink's plan and its review's ink preview share.
 *
 * @param {Array<{yBounds}>} myscriptLines
 * @param {Array} strokes  in the batch's frame
 * @param {number} originNcodeY
 * @returns {Map<string, number>}  stroke id → MyScript line index
 */
export function bestLineOfStrokes(myscriptLines, strokes, originNcodeY) {
  const best = new Map(); // stroke id → { overlap, j }
  (myscriptLines || []).forEach((line, j) => {
    for (const { id, overlap } of strokesIntersectingLine(line, strokes, originNcodeY)) {
      const held = best.get(id);
      if (!held || overlap > held.overlap) best.set(id, { overlap, j });
    }
  });
  return new Map([...best].map(([id, b]) => [id, b.j]));
}
