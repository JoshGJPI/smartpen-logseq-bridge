/**
 * Snapping on a sheet (pure; sheet inches). Excalidraw's rules: what is moved snaps as one box; within `reach` (8 px on
 * screen, so inches that shrink as you zoom in) the nearest target wins; across and down are apart. Unlike there, edges
 * go to edges and centers to centers only, and the grid takes over only when nothing else is near.
 *
 *   prepareSnap()   what doesn't change during a drag
 *   snapMove()      a box being moved    → { dx, dy, guides }
 *   snapResize()    a box being resized from a corner, in proportion → { k, guides }
 *
 * Boxes are `{ x, y, w, h, under? }`: what an item shows (layout.js itemBox), so hidden strokes don't count. Gaps count the
 * title below it (`under`); edges and centers don't.
 * Guides, to be drawn: `{ type: 'line', axis, at, from, to, sheet }`, a line across the axis at `at`; and
 * `{ type: 'gap', axis, from, to, at, size? }`, a length along it (`size`: a width or height that is the same).
 */
import { withUnder } from './layout.js';

/** How near counts, px on screen. */
export const SNAP_PX = 8;

/** What an enlargement snaps to. */
export const SCALE_STEPS = Object.freeze([0.5, 1, 1.5, 2, 3, 4]);

export const SNAP_KINDS = Object.freeze(['objects', 'spacing', 'sheet', 'grid']);
export const DEFAULT_SNAPS = Object.freeze({ objects: true, spacing: true, sheet: true, grid: false });
const NONE = Object.freeze({ objects: false, spacing: false, sheet: false, grid: false });

/** What is on while Ctrl is held: nothing, or, with everything off, the usual ones. */
export const flipSnaps = (on) => (SNAP_KINDS.some((k) => on[k]) ? NONE : DEFAULT_SNAPS);

/** Two places this near are the same place. */
const SAME = 1e-5;
/** Items closer than this have no gap worth repeating. */
const MIN_GAP = 1 / 16;
const FAR = 1e6;

const AXES = { x: { at: 'x', size: 'w', cross: 'y', crossSize: 'h' }, y: { at: 'y', size: 'h', cross: 'x', crossSize: 'w' } };
const lo = (b, A) => b[A.at];
const hi = (b, A) => b[A.at] + b[A.size];
const mid = (b, A) => b[A.at] + b[A.size] / 2;
/** Where an item ends for whatever is below it: the title under it counts. */
const under = (b, A) => (A.at === 'y' ? b.under || 0 : 0);
const tail = (b, A) => hi(b, A) + under(b, A);
const FEATURE = { lo, hi, mid };

/** Do two boxes face each other along the axis? */
const beside = (a, b, A) => Math.min(a[A.cross] + a[A.crossSize], b[A.cross] + b[A.crossSize]) - Math.max(a[A.cross], b[A.cross]) > SAME;

/** Neighbors with nothing between them, the margins counting as neighbors: `{ a, b, gap }`, a before b. */
function neighborPairs(others, area, A) {
  const wall = (from, to) => ({ [A.at]: from, [A.size]: to - from, [A.cross]: -FAR, [A.crossSize]: 2 * FAR, wall: true });
  const [start, end] = A.at === 'x' ? [area.x0, area.x1] : [area.y0, area.y1];
  const all = [wall(-FAR, start), ...others, wall(end, FAR)];
  const pairs = [];
  for (const a of all) {
    for (const b of all) {
      const gap = lo(b, A) - tail(a, A);
      if (a === b || (a.wall && b.wall) || gap < MIN_GAP || !beside(a, b, A)) continue;
      if (others.some((c) => c !== a && c !== b && lo(c, A) < lo(b, A) && tail(c, A) > tail(a, A) && beside(c, a, A) && beside(c, b, A))) continue;
      pairs.push({ a, b, gap });
    }
  }
  return pairs;
}

/**
 * @param {{ others: Array, dims: {w, h}, area: {x0, y0, x1, y1}, spacing: number, grid: number }} o  `others`: the boxes
 *   that stay (locked items too); `dims` the paper, `area` inside the margins
 */
export function prepareSnap({ others, dims, area, spacing, grid }) {
  return { others, dims, area, spacing, grid, pairs: { x: neighborPairs(others, area, AXES.x), y: neighborPairs(others, area, AXES.y) } };
}

/** Everything a box could snap to along an axis: `{ f, v, guides }`: feature f ('lo' | 'hi' | 'mid') to the place v. */
function targets(ctx, axis, box, on) {
  const A = AXES[axis];
  const out = [];
  const add = (f, v, guides) => out.push({ f, v, guides });

  if (on.objects) {
    for (const o of ctx.others) {
      const line = (at) => (m) => [{ type: 'line', axis, at, from: Math.min(m[A.cross], o[A.cross]), to: Math.max(m[A.cross] + m[A.crossSize], o[A.cross] + o[A.crossSize]) }];
      for (const v of [lo(o, A), hi(o, A)]) for (const f of ['lo', 'hi']) add(f, v, line(v));
      add('mid', mid(o, A), line(mid(o, A)));
    }
  }

  if (on.sheet) {
    const { dims, area } = ctx;
    const [end, start, stop, across] = axis === 'x' ? [dims.w, area.x0, area.x1, dims.h] : [dims.h, area.y0, area.y1, dims.w];
    const line = (at) => () => [{ type: 'line', axis, at, from: 0, to: across, sheet: true }];
    for (const v of new Set([0, start])) add('lo', v, line(v));
    for (const v of new Set([end, stop])) add('hi', v - under(box, A), line(v));
    add('mid', end / 2, line(end / 2));
  }

  if (on.spacing) {
    const near = ctx.others.filter((o) => beside(o, box, A));
    // Drawn halfway along what faces what; a margin faces everything, so then the item alone decides.
    const between = (from, to, p, q) => ({
      type: 'gap', axis, from, to,
      at: (Math.max(p[A.cross], q[A.cross]) + Math.min(p[A.cross] + p[A.crossSize], q[A.cross] + q[A.crossSize])) / 2
    });
    const s = ctx.spacing;
    const u = under(box, A);
    if (s > 0) {
      for (const o of near) {
        add('lo', tail(o, A) + s, (m) => [between(tail(o, A), tail(o, A) + s, o, m)]);
        add('hi', lo(o, A) - s - u, (m) => [between(lo(o, A) - s, lo(o, A), o, m)]);
      }
    }
    for (const { a, b, gap } of ctx.pairs[axis]) {
      const [faceA, faceB] = [beside(a, box, A), beside(b, box, A)];
      const [from, to] = [tail(a, A), lo(b, A)];
      if (faceA && faceB && gap > box[A.size] + u && !near.some((c) => lo(c, A) < to - SAME && tail(c, A) > from + SAME)) {
        add('mid', (from + to - u) / 2, (m) => [between(from, lo(m, A), a, m), between(tail(m, A), to, b, m)]);
      }
      if (faceB && !b.wall) add('lo', tail(b, A) + gap, (m) => [between(from, to, a, b), between(tail(b, A), tail(b, A) + gap, b, m)]);
      if (faceA && !a.wall) add('hi', lo(a, A) - gap - u, (m) => [between(from, to, a, b), between(lo(a, A) - gap, lo(a, A), a, m)]);
    }
  }
  return out;
}

/** The same guide once, and lines at one place as one line. */
function tidyGuides(list) {
  const out = new Map();
  const r = (n) => Math.round(n * 1e4);
  for (const g of list) {
    const key = g.type === 'line' ? `line ${g.axis} ${r(g.at)}` : `gap ${g.axis} ${r(g.from)} ${r(g.to)} ${g.size ? r(g.at) : ''}`;
    const was = out.get(key);
    if (!was) out.set(key, g);
    else if (g.type === 'line') out.set(key, { ...was, from: Math.min(was.from, g.from), to: Math.max(was.to, g.to), ...(was.sheet || g.sheet ? { sheet: true } : {}) });
  }
  return [...out.values()];
}

/** The guides for everything a box, where it now lies, agrees with. `features`: which of its places count. */
const guidesAt = (ctx, axis, box, on, features) => targets(ctx, axis, box, on)
  .filter((t) => features.includes(t.f) && Math.abs(t.v - FEATURE[t.f](box, AXES[axis])) < SAME)
  .flatMap((t) => t.guides(box));

/**
 * @param {object} ctx  prepareSnap()
 * @param {{x, y, w, h}} box  where the pointer has it
 * @param {{ reach: number, on: object, hold?: 'x'|'y'|null }} o  `hold`: the axis a straight drag doesn't move along
 */
export function snapMove(ctx, box, { reach, on, hold = null }) {
  const by = { x: 0, y: 0 };
  const free = ['x', 'y'].filter((axis) => axis !== hold);
  for (const axis of free) {
    const A = AXES[axis];
    let best = null;
    for (const t of targets(ctx, axis, box, on)) {
      const d = t.v - FEATURE[t.f](box, A);
      if (Math.abs(d) <= reach && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    }
    if (best !== null) by[axis] = best;
    else if (on.grid && ctx.grid > 0) by[axis] = Math.round(lo(box, A) / ctx.grid) * ctx.grid - lo(box, A);
  }
  const at = { ...box, x: box.x + by.x, y: box.y + by.y };
  return { dx: by.x, dy: by.y, guides: tidyGuides(free.flatMap((axis) => guidesAt(ctx, axis, at, on, ['lo', 'hi', 'mid']))) };
}

/** A box `k` times its size with the corner opposite `corner` staying. `corner`: `{ x: 1|-1, y: 1|-1 }`, 1 = right / bottom. */
export function scaleFrom(box, corner, k) {
  const w = box.w * k;
  const h = box.h * k;
  return withUnder({ x: corner.x > 0 ? box.x : box.x + box.w - w, y: corner.y > 0 ? box.y : box.y + box.h - h, w, h }, box.under);
}

/**
 * In proportion there is one thing to choose, so every target is a factor and the nearest wins, measured by how far the
 * corner under the pointer would jump.
 * @param {number} k  the factor the pointer asks for
 * @param {{ reach: number, on: object, min?: number, max?: number, steps?: number[] }} o  `steps`: the factors that take a
 *   single item to a round percentage or a standard drawing scale
 */
export function snapResize(ctx, box, corner, k, { reach, on, min = 0, max = Infinity, steps = [] }) {
  const raw = Math.min(max, Math.max(min, k));
  const diagonal = Math.hypot(box.w, box.h);
  const far = (f) => Math.abs(f - raw) * diagonal;
  const moves = { x: ['mid', corner.x > 0 ? 'hi' : 'lo'], y: ['mid', corner.y > 0 ? 'hi' : 'lo'] };
  /** The factor that takes a feature to v. */
  const factor = (axis, f, v) => {
    const A = AXES[axis];
    const fixed = corner[axis] > 0 ? lo(box, A) : hi(box, A);
    return ((v - fixed) * corner[axis]) / (box[A.size] * (f === 'mid' ? 0.5 : 1));
  };
  const now = scaleFrom(box, corner, raw);
  const all = [];
  for (const axis of ['x', 'y']) for (const t of targets(ctx, axis, now, on)) if (moves[axis].includes(t.f)) all.push(factor(axis, t.f, t.v));
  if (on.objects) for (const o of ctx.others) all.push(o.w / box.w, o.h / box.h);
  if (on.sheet) all.push(...steps);
  const allowed = (f) => f > 0 && f >= min && f <= max;
  const nearest = (list) => list.filter(allowed).reduce((a, b) => (a === null || far(b) < far(a) ? b : a), null);

  let best = nearest(all.filter((f) => far(f) <= reach));
  if (best === null && on.grid && ctx.grid > 0) {
    best = nearest(['x', 'y'].map((axis) => {
      const f = moves[axis][1];
      return factor(axis, f, Math.round(FEATURE[f](now, AXES[axis]) / ctx.grid) * ctx.grid);
    }));
  }
  const at = scaleFrom(box, corner, best ?? raw);
  const guides = ['x', 'y'].flatMap((axis) => guidesAt(ctx, axis, at, on, moves[axis]));
  if (on.objects) {
    for (const axis of ['x', 'y']) {
      const A = AXES[axis];
      const same = ctx.others.filter((o) => Math.abs(o[A.size] - at[A.size]) < SAME);
      if (same.length) for (const b of [at, ...same]) guides.push({ type: 'gap', axis, from: lo(b, A), to: hi(b, A), at: b[A.cross], size: true });
    }
  }
  return { k: best ?? raw, guides: tidyGuides(guides) };
}
