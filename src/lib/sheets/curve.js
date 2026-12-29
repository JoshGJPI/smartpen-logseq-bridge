/**
 * A smooth line through a stroke's points (pure). The pen records a fast stroke every 1.5 to 3 mm, so enlarged four times
 * its straight pieces show. The points themselves never move: a cubic runs from each to the next.
 *
 * What keeps it from inventing a shape:
 *   - the direction at a point is that of the circle through it and its neighbors, so an even arc comes out round;
 *   - a handle is no longer than a third of its piece, nor than two thirds of the piece on the other side of the point, so
 *     a long piece beside a short one doesn't swing out;
 *   - from a turn of 60° the rounding fades, and at 90° it is gone: corners, and the ends of hatching, stay sharp.
 */
const FULL = Math.cos(Math.PI / 3);

/**
 * @param {number[]} xy  x, y, x, y …
 * @returns {Float64Array} for each piece from point i to i + 1 its two handles, `[ax, ay, bx, by]`, as offsets from the
 *   piece's own two ends; all 0 = straight
 */
export function curveHandles(xy) {
  const n = xy.length / 2;
  const out = new Float64Array(Math.max(0, n - 1) * 4);
  for (let i = 1; i < n - 1; i++) {
    const ax = xy[2 * i] - xy[2 * i - 2];
    const ay = xy[2 * i + 1] - xy[2 * i - 1];
    const bx = xy[2 * i + 2] - xy[2 * i];
    const by = xy[2 * i + 3] - xy[2 * i + 1];
    const a = Math.hypot(ax, ay);
    const b = Math.hypot(bx, by);
    if (!a || !b) continue; // the same place twice: a stop, so a corner
    const cos = (ax * bx + ay * by) / (a * b);
    const round = cos >= FULL ? 1 : cos <= 0 ? 0 : cos / FULL;
    if (!round) continue;
    const tx = (ax / a) * b + (bx / b) * a;
    const ty = (ay / a) * b + (by / b) * a;
    const t = Math.hypot(tx, ty);
    const before = (round * Math.min(a, 2 * b)) / 3 / t;
    const after = (round * Math.min(b, 2 * a)) / 3 / t;
    out[4 * i - 2] = -tx * before;
    out[4 * i - 1] = -ty * before;
    out[4 * i] = tx * after;
    out[4 * i + 1] = ty * after;
  }
  if (n > 2) {
    // The two ends have a neighbor on one side only: there the piece is the plain arc its other handle asks for.
    endHandle(out, 0, 2, xy[2] - xy[0], xy[3] - xy[1]);
    const last = 4 * (n - 2);
    endHandle(out, last + 2, last, xy[2 * n - 4] - xy[2 * n - 2], xy[2 * n - 3] - xy[2 * n - 1]);
  }
  return out;
}

/** (dx, dy): from the end to the piece's other point, whose handle is at `from`. */
function endHandle(out, to, from, dx, dy) {
  if (!out[from] && !out[from + 1]) return;
  out[to] = (2 / 3) * dx + out[from];
  out[to + 1] = (2 / 3) * dy + out[from + 1];
}

/** How far a piece with these handles can lie from its straight line, at most. (dx, dy): the straight line. */
export function bulge(dx, dy, ax, ay, bx, by) {
  const len = Math.hypot(dx, dy);
  return len ? (0.75 * Math.max(Math.abs(ax * dy - ay * dx), Math.abs(bx * dy - by * dx))) / len : 0;
}

/** The part of a cubic (8 numbers) between t0 and t1, as another cubic. */
export function partOfCubic(c, t0, t1) {
  const at = (a, b, d, e, u, v, w) => {
    // Blossom: the cubic's value with its three parameters given one by one.
    const ab = a + (b - a) * u, bc = b + (d - b) * u, cd = d + (e - d) * u;
    const x = ab + (bc - ab) * v, y = bc + (cd - bc) * v;
    return x + (y - x) * w;
  };
  const X = (u, v, w) => at(c[0], c[2], c[4], c[6], u, v, w);
  const Y = (u, v, w) => at(c[1], c[3], c[5], c[7], u, v, w);
  return [X(t0, t0, t0), Y(t0, t0, t0), X(t0, t0, t1), Y(t0, t0, t1), X(t0, t1, t1), Y(t0, t1, t1), X(t1, t1, t1), Y(t1, t1, t1)];
}
