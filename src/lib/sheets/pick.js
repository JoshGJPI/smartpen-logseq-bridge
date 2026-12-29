/**
 * Which strokes a loop or a click means (pure). Everything is in upright Ncode units, as prepareInk() gives them; the
 * caller brings the pointer there with layout.js toInk(), so a turned page, any scale and any zoom are the same here.
 */
import { INK_UNITS, PLAIN_LINE_MM, pressing } from './ink.js';
import { NCODE_INCH } from '../print/print-layout.js';
import { normalizeProfile, widthsForPressures } from '../sketch-width.js';

/** The part of a stroke's length that must be inside a loop. */
export const LOOP_SHARE = 0.7;

/** Shorter than this (Ncode units, about 0.1 mm) is a dot: it is in when its middle is. */
const DOT = 0.05;

/**
 * A loop as a test for points and segments. It closes itself, and going round twice still counts as inside (nonzero
 * winding), as it is filled on screen. Edges are sorted into bands by y, so a long loop costs no more per stroke.
 */
function loopTest(poly) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of poly) {
    box.x0 = Math.min(box.x0, p.x); box.x1 = Math.max(box.x1, p.x);
    box.y0 = Math.min(box.y0, p.y); box.y1 = Math.max(box.y1, p.y);
  }
  const bands = Array.from({ length: Math.min(256, Math.max(1, poly.length)) }, () => []);
  const bandOf = (y) => Math.min(bands.length - 1, Math.max(0, Math.floor(((y - box.y0) / (box.y1 - box.y0 || 1)) * bands.length)));
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const edge = [a.x, a.y, b.x, b.y, i];
    for (let n = bandOf(Math.min(a.y, b.y)), to = bandOf(Math.max(a.y, b.y)); n <= to; n++) bands[n].push(edge);
  });

  function has(x, y) {
    if (!(x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1)) return false;
    let turns = 0;
    for (const [ax, ay, bx, by] of bands[bandOf(y)]) {
      if ((ay > y) === (by > y)) continue;
      if (x < ((bx - ax) * (y - ay)) / (by - ay) + ax) turns += by > ay ? 1 : -1;
    }
    return turns !== 0;
  }

  /** How much of a segment is inside, 0 to 1: cut where it meets the loop, each piece judged by its middle. */
  function share(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const cuts = [];
    const seen = new Set();
    for (let n = bandOf(Math.min(y0, y1)), to = bandOf(Math.max(y0, y1)); n <= to; n++) {
      for (const [ax, ay, bx, by, i] of bands[n]) {
        if (seen.has(i)) continue;
        const ex = bx - ax;
        const ey = by - ay;
        const den = dx * ey - dy * ex;
        if (!den) continue;
        const t = ((ax - x0) * ey - (ay - y0) * ex) / den;
        const u = ((ax - x0) * dy - (ay - y0) * dx) / den;
        if (t > 0 && t < 1 && u >= 0 && u <= 1) {
          cuts.push(t);
          seen.add(i);
        }
      }
    }
    cuts.sort((a, b) => a - b);
    let inside = 0;
    let from = 0;
    for (const t of [...cuts, 1]) {
      const mid = (from + t) / 2;
      if (has(x0 + dx * mid, y0 + dy * mid)) inside += t - from;
      from = t;
    }
    return inside;
  }
  return { box, has, share };
}

/**
 * The strokes with at least LOOP_SHARE of their length inside a loop.
 * @param {Array<{xy: number[], box: object}>} strokes  of prepareInk()
 * @param {Array<{x: number, y: number}>} poly
 */
export function strokesInLoop(strokes, poly) {
  if (poly.length < 3) return [];
  const loop = loopTest(poly);
  const L = loop.box;
  return strokes.filter(({ xy, box: b }) => {
    if (b.x1 < L.x0 || b.x0 > L.x1 || b.y1 < L.y0 || b.y0 > L.y1) return false;
    if (b.x1 - b.x0 < DOT && b.y1 - b.y0 < DOT) return loop.has((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
    let all = 0;
    let inside = 0;
    for (let i = 2; i < xy.length; i += 2) {
      const [x0, y0, x1, y1] = [xy[i - 2] / INK_UNITS, xy[i - 1] / INK_UNITS, xy[i] / INK_UNITS, xy[i + 1] / INK_UNITS];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (!len) continue;
      all += len;
      inside += len * loop.share(x0, y0, x1, y1);
    }
    return inside >= all * LOOP_SHARE - 1e-9;
  });
}

/** From a point to a stroke's middle line. */
function distanceTo(xy, x, y) {
  let best = xy.length === 2 ? Math.hypot(x - xy[0] / INK_UNITS, y - xy[1] / INK_UNITS) : Infinity;
  for (let i = 2; i < xy.length; i += 2) {
    const ax = xy[i - 2] / INK_UNITS;
    const ay = xy[i - 1] / INK_UNITS;
    const dx = xy[i] / INK_UNITS - ax;
    const dy = xy[i + 1] / INK_UNITS - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

/**
 * The stroke nearest a point, no further than `tol` from its drawn edge, or null. On several lines at once, the one whose
 * middle is nearest.
 * @param {(stroke: object) => number} [half]  half a stroke's drawn width, Ncode units
 */
export function strokeNear(strokes, x, y, tol, half = () => 0) {
  let best = null;
  let bestGap = Infinity;
  let bestDist = Infinity;
  for (const s of strokes) {
    const r = tol + half(s);
    const b = s.box;
    if (x < b.x0 - r || x > b.x1 + r || y < b.y0 - r || y > b.y1 + r) continue;
    const d = distanceTo(s.xy, x, y);
    const gap = Math.max(0, d - (r - tol));
    if (gap > tol || gap > bestGap || (gap === bestGap && d >= bestDist)) continue;
    best = s;
    bestGap = gap;
    bestDist = d;
  }
  return best;
}

/** For strokeNear(): half the width each stroke is drawn at under the item's settings (its widest, with pressure). */
export function halfWidths(item, lineWidthMm) {
  const { pressure, weight, grow } = item.ink;
  const profile = normalizeProfile(item.ink.profile);
  const factor = weight * (grow ? 1 : lineWidthMm / PLAIN_LINE_MM / item.scale);
  const plain = PLAIN_LINE_MM / (NCODE_INCH * 25.4);
  const known = new Map();
  return (s) => {
    if (!pressing(s, pressure)) return (plain * factor) / 2;
    if (!known.has(s)) known.set(s, (Math.max(...widthsForPressures(s.force, profile)) * factor) / 2);
    return known.get(s);
  };
}
