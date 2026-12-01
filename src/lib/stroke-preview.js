/**
 * stroke-preview.js - the pure helpers behind the Edit Transcription dialog's
 * stroke preview (components/dialog/TranscriptStrokePreview.svelte): canvas
 * strokes in the storage shape, which strokes a focused line owns, and the
 * Y band that marks it. No UI, no stores.
 */
import { NCODE_SCALE } from './viewer/page-svg.js';

/** Y-overlap slack (Ncode units) when a line has no stroke ids to match on. */
export const Y_TOLERANCE = 1;

/** Canvas dotArray → storage-format point tuples. */
export function dotsToPoints(dotArray) {
  const out = [];
  for (const d of dotArray || []) {
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.y)) continue;
    out.push([d.x, d.y, d.timestamp ?? null, d.f]);
  }
  return out;
}

/** A canvas stroke as `{ id, points, sketch, lineId }`, the shape page-svg renders. */
export function fromCanvasStroke(stroke, i) {
  return {
    id: stroke.id || (stroke.startTime ? `s${stroke.startTime}` : `i${i}`),
    points: dotsToPoints(stroke.dotArray),
    sketch: !!stroke.sketch,
    lineId: stroke.blockUuid || stroke.lineId || null
  };
}

/**
 * Which strokes belong to the focused line: the explicit stroke→line link
 * first, else Y-overlap (freshly recognised lines have no id yet). A Set of
 * stroke ids, or null for "no highlight".
 */
export function computeHighlightIds(list, line, ncodeY) {
  if (!line || list.length === 0) return null;

  if (line.blockUuid) {
    const byId = list.filter((s) => s.lineId && s.lineId === line.blockUuid);
    if (byId.length > 0) return new Set(byId.map((s) => s.id));
  }

  if (!ncodeY) return null;
  const lo = ncodeY.minY - Y_TOLERANCE;
  const hi = ncodeY.maxY + Y_TOLERANCE;
  const hits = list.filter((s) => s.points.some((p) => p[1] >= lo && p[1] <= hi));
  return hits.length > 0 ? new Set(hits.map((s) => s.id)) : null;
}

/**
 * Band geometry in unzoomed paper pixels, clamped to the page. Exact for a
 * line from the batch being confirmed (its origin is known); for a line off
 * disk the conversion still assumes whole-page recognition, so a partial
 * re-transcription shifts the band. Clamping keeps a bad estimate at the page
 * edge rather than floating outside it.
 */
export function bandFor(ncodeY, b, pageHeight) {
  if (!ncodeY || !b || !pageHeight) return null;
  const rawTop = (ncodeY.minY - b.minY) * NCODE_SCALE;
  const rawBottom = (ncodeY.maxY - b.minY) * NCODE_SCALE;
  const top = Math.min(Math.max(rawTop, 0), pageHeight);
  const bottom = Math.min(Math.max(rawBottom, 0), pageHeight);
  const height = Math.max(bottom - top, 3);
  if (top >= pageHeight) return { top: pageHeight - height, height };
  return { top, height };
}
