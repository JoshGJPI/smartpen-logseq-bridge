/**
 * Report SVGs for export_sketch (v4.12.0): one sketch's (or line's, or page's) ink as a
 * stand-alone, real-size, resizable SVG.
 *
 * Unlike render.js (a picture for Claude to look at), this is a file for a report:
 *   - user units are millimetres on the paper (an Ncode unit is NCODE_SCALE mm), and the
 *     root carries width / height in mm, so Word, Inkscape or a browser place it at the
 *     size asked for and it scales cleanly from there;
 *   - the stored rotation is applied to the POINTS, so the file has no transforms, no clip
 *     path and no grey context: just the ink, in one group, easy to edit;
 *   - coordinates are rounded to 0.1 mm (well under a pen line) to keep the markup small.
 *
 * Line weight: a resize scales the strokes with the drawing, so a sketch shrunk to a column
 * would print hairlines and one blown up would print marker lines. `lineMm` sets the printed
 * width of a plain stroke; without it, the drawn width (0.5 mm) scaled with the drawing, kept
 * within MIN_LINE_MM..MAX_LINE_MM. Pressure-ink strokes (`sketch: true`) keep their pressure
 * widths, scaled by the same weight.
 *
 * Size: plain strokes are simplified (Ramer-Douglas-Peucker, SIMPLIFY_MM on the paper, well
 * under the 0.5 mm line) and written with relative moves, which roughly halves the markup of a
 * dense sketch. Pressure strokes keep every point (their widths are per point).
 */
import { NCODE_SCALE, DEFAULT_STROKE_WIDTH, strokeToWidthRuns } from '../../src/lib/viewer/page-svg.js';
import { DEFAULT_SKETCH_PROFILE } from '../../src/lib/sketch-width.js';
import { rotateFrame, rotatePoint, normalizeRotation } from '../../src/lib/page-orientation.js';
import { isBogusPoint } from '../../src/lib/timeline-feed.js';
import { strokeBox } from './bounds.js';

export const INK = '#1a1a2e';
/** Thinnest printed line the default weight allows, mm. */
export const MIN_LINE_MM = 0.25;
/** Thickest printed line the default weight allows, mm (the pen's own line). */
export const MAX_LINE_MM = 0.5;
/** Simplification tolerance for plain strokes, mm on the paper. */
export const SIMPLIFY_MM = 0.08;
/** Default margin round the ink, mm. */
export const DEFAULT_PAD_MM = 2;
/** Largest output edge accepted, mm (an A0 sheet's long side). */
export const MAX_OUTPUT_MM = 1189;

const COLOR_RE = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]{3,20})$/;

/** A colour safe to put in an attribute: #rgb, #rrggbb or a plain CSS name. */
export function checkColor(c) {
  if (c == null || c === '') return INK;
  const s = String(c).trim();
  if (!COLOR_RE.test(s)) throw new Error(`Invalid color "${s}": use #rgb, #rrggbb or a CSS colour name`);
  return s;
}

const r1 = (n) => {
  const v = Math.round(n * 10) / 10;
  return Object.is(v, -0) ? 0 : v;
};
/** Round every number in a path to 0.1 (page-svg.js writes 2 decimals). */
const roundPath = (d) => d.replace(/-?\d+\.\d+/g, (m) => String(r1(Number(m))));
const xmlEscape = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
const mm = (n) => `${+n.toFixed(2)}mm`;

/**
 * Size of the output, from the drawing's natural size (mm on the paper).
 * `widthMm` / `heightMm` fit within both when both are given; `scale` multiplies the natural
 * size (1 = as drawn); with none, as drawn.
 * @returns {number} output mm per paper mm
 */
export function outputScale(natural, { widthMm, heightMm, scale } = {}) {
  const pos = (v, name) => {
    if (v == null) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} must be a positive number`);
    return n;
  };
  const w = pos(widthMm, 'width_mm'), h = pos(heightMm, 'height_mm'), s = pos(scale, 'scale');
  if (s != null && (w != null || h != null)) throw new Error('Give scale, or width_mm / height_mm, not both');
  let out = 1;
  if (w != null && h != null) out = Math.min(w / natural.w, h / natural.h);
  else if (w != null) out = w / natural.w;
  else if (h != null) out = h / natural.h;
  else if (s != null) out = s;
  if (natural.w * out > MAX_OUTPUT_MM || natural.h * out > MAX_OUTPUT_MM) {
    throw new Error(`That would be ${Math.round(natural.w * out)} x ${Math.round(natural.h * out)} mm; the most is ${MAX_OUTPUT_MM} mm a side`);
  }
  return out;
}

/** Stroke weight multiplier so a plain stroke prints `lineMm` wide at output scale `s`. */
export function lineWeight(s, lineMm) {
  const drawn = DEFAULT_STROKE_WIDTH * s;   // printed width of a plain stroke, as drawn
  if (lineMm != null) {
    const n = Number(lineMm);
    if (!Number.isFinite(n) || n <= 0 || n > 10) throw new Error('line_mm must be a number above 0 and at most 10');
    return n / drawn;
  }
  return Math.min(Math.max(drawn, MIN_LINE_MM), MAX_LINE_MM) / drawn;
}

/** Ramer-Douglas-Peucker over [x, y] pairs (any units); keeps the first and last point. */
export function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let worst = -1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let d2;
      if (len2 === 0) d2 = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d2 = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      }
      if (d2 > worst) { worst = d2; at = i; }
    }
    if (worst > t2) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * A plain stroke's path in paper mm from `origin`: simplified, absolute start, then relative
 * `l` moves. Deltas are taken between ROUNDED absolute points so rounding never drifts.
 */
function plainPathD(stroke, origin) {
  const mmPts = stroke.points.map((p) => [(p[0] - origin.minX) * NCODE_SCALE, (p[1] - origin.minY) * NCODE_SCALE]);
  const pts = simplify(mmPts, SIMPLIFY_MM).map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);
  const f = (n) => String(n / 10);
  const d = `M${f(pts[0][0])} ${f(pts[0][1])}l`;
  let prev = pts[0];
  const parts = [];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - prev[0], dy = pts[i][1] - prev[1];
    if (dx === 0 && dy === 0 && i < pts.length - 1) continue;
    parts.push(`${f(dx)} ${f(dy)}`);
    prev = pts[i];
  }
  return d + parts.join(' ').replace(/ -/g, '-');
}

/**
 * @param {Array} strokes  stored strokes (points `[x, y, ts?, force?]` in Ncode units)
 * @param {{ rotation?: number, padMm?: number, widthMm?: number, heightMm?: number, scale?: number,
 *           lineMm?: number, color?: string, background?: 'none'|'white', title?: string }} [opts]
 * @returns {{ svg: string, widthMm: number, heightMm: number, naturalMm: {w:number,h:number},
 *             scale: number, lineMm: number, strokes: number, pressureStrokes: number }|null}
 *   null when there is no ink
 */
export function reportSvg(strokes, opts = {}) {
  const clean = [];
  for (const s of strokes || []) {
    if (!s || !Array.isArray(s.points)) continue;
    const points = s.points.filter((p) => !isBogusPoint(p));
    if (points.length >= 2) clean.push({ ...s, points });
  }
  if (!clean.length) return null;

  let box = null;
  for (const s of clean) {
    const b = strokeBox(s);
    if (!b) continue;
    box = box ? { minX: Math.min(box.minX, b.minX), minY: Math.min(box.minY, b.minY), maxX: Math.max(box.maxX, b.maxX), maxY: Math.max(box.maxY, b.maxY) } : b;
  }
  const padMm = opts.padMm == null ? DEFAULT_PAD_MM : Number(opts.padMm);
  if (!Number.isFinite(padMm) || padMm < 0 || padMm > 50) throw new Error('padding_mm must be 0 to 50');
  const pad = padMm / NCODE_SCALE;
  const frame = { x0: box.minX - pad, y0: box.minY - pad, x1: box.maxX + pad, y1: box.maxY + pad };

  // Turn the points themselves: the file stays transform-free.
  const rotation = normalizeRotation(opts.rotation || 0);
  const turned = rotation
    ? clean.map((s) => ({ ...s, points: s.points.map((p) => { const [x, y] = rotatePoint(p[0], p[1], rotation, frame); return [x, y, ...p.slice(2)]; }) }))
    : clean;
  const up = rotateFrame(frame, rotation);
  const origin = { minX: up.x0, minY: up.y0 };
  const natural = { w: (up.x1 - up.x0) * NCODE_SCALE, h: (up.y1 - up.y0) * NCODE_SCALE };

  const s = outputScale(natural, opts);
  const weight = lineWeight(s, opts.lineMm);
  const color = checkColor(opts.color);
  const plainW = r1(DEFAULT_STROKE_WIDTH * weight * 100) / 100;   // user units (paper mm)

  let body = '', pressure = 0;
  for (const st of turned) {
    if (st.sketch) {
      pressure++;
      for (const run of strokeToWidthRuns(st, origin, DEFAULT_SKETCH_PROFILE, NCODE_SCALE, weight)) {
        body += `<path d="${roundPath(run.d)}" stroke-width="${run.width}"/>`;
      }
    } else {
      body += `<path d="${plainPathD(st, origin)}"/>`;
    }
  }

  const W = r1(natural.w), H = r1(natural.h);
  const outW = natural.w * s, outH = natural.h * s;
  const title = opts.title ? `<title>${xmlEscape(opts.title)}</title>` : '';
  const bg = opts.background === 'white' ? `<rect width="${W}" height="${H}" fill="#ffffff"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${mm(outW)}" height="${mm(outH)}">`
    + title + bg
    + `<g fill="none" stroke="${color}" stroke-width="${plainW}" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
  return {
    svg, widthMm: +outW.toFixed(1), heightMm: +outH.toFixed(1),
    naturalMm: { w: +natural.w.toFixed(1), h: +natural.h.toFixed(1) },
    scale: +s.toFixed(4), lineMm: +(DEFAULT_STROKE_WIDTH * weight * s).toFixed(2),
    strokes: clean.length, pressureStrokes: pressure
  };
}
