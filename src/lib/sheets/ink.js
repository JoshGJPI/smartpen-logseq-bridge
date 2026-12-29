/**
 * A page's ink made ready for a sheet, and drawn as few paths (pure). Nothing here writes a page.
 *
 *   prepareInk()      PageDoc strokes → upright strokes with their boxes, whole numbers of 1/100 Ncode unit (what the
 *                     pen records), so nothing is lost and the paths stay short
 *   visibleStrokes()  the ones an item shows (`only` / `hidden` ids)
 *   inkPaths()        ONE path per line width. A dense page is 4,700 strokes; an element each would make moving it slow
 *
 * Lines are curves through the recorded points (curve.js). How fine the curves and the steps between widths are goes by
 * detailOf(), so neither shows at the size the item prints. The screen asks for less while zoomed out (screenDetail).
 *
 * Widths follow lib/sketch-width.js, the app's one pressure → width mapping. Ink whose force never varies (some pages
 * hold a constant 127) has no pressure to follow and gets an even line.
 */
import { NOMINAL_FRAME, rotatePoint, rotateBox, normalizeRotation } from '../page-orientation.js';
import { normalizeProfile, widthsForPressures, seriesHasVariation } from '../sketch-width.js';
import { NCODE_INCH } from '../print/print-layout.js';
import { curveHandles, bulge, partOfCubic } from './curve.js';

/** Path units per Ncode unit. */
export const INK_UNITS = 100;

export const MM_PER_NCODE = NCODE_INCH * 25.4;

/** An ordinary line at life size, mm. */
export const PLAIN_LINE_MM = 0.4;

/**
 * On paper, mm, all too fine to see at reading distance: a step between widths (a whole number of them is a plain line), the
 * room a step needs before another is drawn, and how true a curve is. Runs between steps are what takes time to paint.
 */
const WIDTH_STEP_MM = PLAIN_LINE_MM / 3;
const SHORTEST_MM = 0.4;
const CURVE_MM = 0.04;
/** Beyond this enlargement neither gets finer. */
const MAX_DETAIL = 16;

/** The sheet's own pressure styles. The app's default is made for handwriting and fills a drawing's hatching solid. */
export const LINE_STYLES = Object.freeze([
  { id: 'fine', label: 'Fine', profile: { minWidth: 0.05, maxWidth: 0.45, gamma: 1.2, pressureFloor: 20, pressureCeil: 550, smoothing: 3, slewLimit: 0.12, flatWidth: 0.17 } },
  { id: 'medium', label: 'Medium', profile: { minWidth: 0.08, maxWidth: 0.8, gamma: 1.5, pressureFloor: 40, pressureCeil: 650, smoothing: 5, slewLimit: 0.15, flatWidth: 0.17 } },
  { id: 'brush', label: 'Brush', profile: { minWidth: 0.06, maxWidth: 1.3, gamma: 1.6, pressureFloor: 60, pressureCeil: 600, smoothing: 5, slewLimit: 0.25, flatWidth: 0.17 } }
]);

/** A copy of a style's profile; `own` is the app's Pressure ink settings (style id 'own'). */
export function profileForStyle(id, own = null) {
  if (id === 'own') return normalizeProfile(own);
  const s = LINE_STYLES.find((x) => x.id === id) || LINE_STYLES[0];
  return { ...s.profile };
}

const box = () => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
function grow(b, x0, y0, x1 = x0, y1 = y0) {
  if (x0 < b.x0) b.x0 = x0;
  if (y0 < b.y0) b.y0 = y0;
  if (x1 > b.x1) b.x1 = x1;
  if (y1 > b.y1) b.y1 = y1;
}

/** The box round strokes, in Ncode units, or null with none. @param {Array<{box: Object}>} strokes */
export function strokesBox(strokes) {
  if (!strokes.length) return null;
  const b = box();
  for (const s of strokes) grow(b, s.box.x0, s.box.y0, s.box.x1, s.box.y1);
  return b;
}

/**
 * @param {Array<{id: string, points: number[][], sketch?: boolean}>} strokes  as stored
 * @param {{rotation?: number, paper?: {x0:number,y0:number,x1:number,y1:number}|null}} [page]  its display rotation and
 *   its paper in Ncode units (null = the common notebook page)
 * @returns {{ rotation: number, paper: Object|null, page: Object, strokes: Array, marked: number, pressed: number }}
 *   `page`: the upright page, grown to take in ink outside it; `marked` / `pressed`: strokes marked as Pressure ink,
 *   and with real pressure
 */
export function prepareInk(strokes, { rotation = 0, paper = null } = {}) {
  const turn = normalizeRotation(rotation);
  const out = [];
  let marked = 0;
  let pressed = 0;
  const even = new Set(); // the forces of strokes that hold just one: what stands in where no pressure was recorded
  for (const s of strokes || []) {
    const points = s && Array.isArray(s.points) ? s.points.filter((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1])) : [];
    if (!points.length) continue;
    const xy = new Array(points.length * 2);
    const b = box();
    points.forEach((p, i) => {
      const [x, y] = turn ? rotatePoint(p[0], p[1], turn, NOMINAL_FRAME) : p;
      xy[2 * i] = Math.round(x * INK_UNITS);
      xy[2 * i + 1] = Math.round(y * INK_UNITS);
      grow(b, x, y);
    });
    const force = points.map((p) => (Number.isFinite(p[3]) ? p[3] : NaN));
    const varies = seriesHasVariation(force);
    if (!varies && points.length > 2) even.add(force[0]);
    const isMarked = s.sketch === true;
    if (isMarked) marked++;
    if (varies) pressed++;
    out.push({ id: s.id, line: s.lineId || null, xy, force: varies || points.length === 1 ? force : null, marked: isMarked, box: b });
  }
  // One tap of the pen has nothing to vary: its force counts on a page with real pressure, unless it is the stand-in.
  for (const s of out) if (isDot(s) && s.force && (!pressed || !Number.isFinite(s.force[0]) || even.has(s.force[0]))) s.force = null;
  const p = paper || NOMINAL_FRAME;
  const turned = rotateBox({ minX: p.x0, minY: p.y0, maxX: p.x1, maxY: p.y1 }, turn, NOMINAL_FRAME);
  const page = { x0: turned.minX, y0: turned.minY, x1: turned.maxX, y1: turned.maxY };
  for (const s of out) grow(page, s.box.x0, s.box.y0, s.box.x1, s.box.y1);
  return { rotation: turn, paper, page, strokes: out, marked, pressed };
}

/** A single tap of the pen. Only sheets draw these: in a stippled drawing they are the drawing. */
export const isDot = (stroke) => stroke.xy.length === 2;

const picked = new WeakMap(); // ink → id list → its strokes. Items are never changed in place, so a list stands for itself.

/** The strokes an item shows: only `only` when it has one, else all but `hidden`. Don't change the array. */
export function visibleStrokes(ink, item) {
  const list = Array.isArray(item.only) ? item.only : item.hidden;
  if (!Array.isArray(list)) return ink.strokes;
  if (!picked.has(ink)) picked.set(ink, new WeakMap());
  const known = picked.get(ink);
  if (!known.has(list)) known.set(list, pickStrokes(ink, item));
  return known.get(list);
}

function pickStrokes(ink, item) {
  if (Array.isArray(item.only)) {
    const keep = new Set(item.only);
    return ink.strokes.filter((s) => keep.has(s.id));
  }
  if (!Array.isArray(item.hidden) || !item.hidden.length) return ink.strokes;
  const gone = new Set(item.hidden);
  return ink.strokes.filter((s) => !gone.has(s.id));
}

/** Does this stroke's width follow its pressure under the item's setting? */
export const pressing = (stroke, pressure) => pressure !== 'off' && !!stroke.force && (pressure === 'all' || stroke.marked);

/**
 * Writes path data: `move`, then `line` or `curve` from there. Each point is given from the last one, in tenths of a unit
 * (a third shorter than whole places), and the last one is where it was written, so rounding never adds up.
 */
function pen() {
  let d = '';
  let last = '';
  let x = 0; // in tenths
  let y = 0;
  const num = (tenths) => {
    const t = tenths % 10 ? String(tenths / 10) : String(tenths / 10 | 0);
    return t[0] === '-' ? t : ` ${t}`;
  };
  const from = (px, py) => num(Math.round(px * 10) - x) + num(Math.round(py * 10) - y);
  const go = (px, py) => {
    x = Math.round(px * 10);
    y = Math.round(py * 10);
  };
  const add = (letter, text) => {
    d += last === letter ? text : letter + text.trimStart();
    last = letter;
  };
  return {
    move(px, py) {
      go(px, py);
      d = `M${x / 10} ${y / 10}`;
      last = 'M';
    },
    line(px, py) {
      add('l', from(px, py));
      go(px, py);
    },
    curve(c) {
      add('c', from(c[2], c[3]) + from(c[4], c[5]) + from(c[6], c[7]));
      go(c[6], c[7]);
    },
    /** What was drawn since the last move; '' for nothing. */
    drawn: () => (last === 'M' ? '' : d)
  };
}

/** The curve's pieces: `each(i, cubic | null)` for the one that ends at point i; null = as good as straight. */
function eachPiece(xy, tol, each) {
  const h = curveHandles(xy);
  for (let i = 1; i < xy.length / 2; i++) {
    const [x0, y0, x1, y1] = [xy[2 * i - 2], xy[2 * i - 1], xy[2 * i], xy[2 * i + 1]];
    const k = 4 * (i - 1);
    each(i, bulge(x1 - x0, y1 - y0, h[k], h[k + 1], h[k + 2], h[k + 3]) <= tol ? null
      : [x0, y0, x0 + h[k], y0 + h[k + 1], x1 + h[k + 2], y1 + h[k + 3], x1, y1]);
  }
}

/** Strokes as one plain path in INK_UNITS: hidden ink in the hide mode, the stroke under the pointer. */
export function outlinePath(strokes) {
  const p = pen();
  return strokes.map(({ xy }) => {
    p.move(xy[0], xy[1]);
    if (xy.length === 2) p.line(xy[0], xy[1]);
    eachPiece(xy, 0.5, (i, c) => (c ? p.curve(c) : p.line(xy[2 * i], xy[2 * i + 1])));
    return p.drawn();
  }).join('');
}

/** The next power of two: so that resizing an item makes its paths again only now and then. */
const upTo = (v, min) => Math.min(MAX_DETAIL, Math.max(min, 2 ** Math.ceil(Math.log2(v) - 1e-9)));

/** How much larger than life an item's shapes and its line widths print, rounded up: what its paths are fine enough for. */
export function detailOf(item, lineWidthMm) {
  const { weight, grow: thickens } = item.ink;
  return { shape: upTo(item.scale, 1), width: upTo(weight * (thickens ? item.scale : lineWidthMm / PLAIN_LINE_MM), 2) };
}

/**
 * On the screen, px: how true a curve is, how near two points may be, the shortest run between two widths, and a piece's
 * side. A page of 4,665 pressed strokes is 70,000 runs at print detail, which took seconds to paint at every zoom step.
 */
const CURVE_PX = 0.25;
const POINT_PX = 1;
const SHORTEST_PX = 2.5;
const PIECE_PX = 800;
/** Steps between widths on the screen go by the square root: 0.15 px apart at 0.2 px, 0.7 at 4 px. */
const ROOT_STEPS = 6;
const powerOf2 = (v) => 2 ** Math.ceil(Math.log2(v) - 1e-9);

/** px on the screen per mm of paper, rounded up to a power of two so that zooming makes paths again only now and then; 8 = print detail. */
export const screenDetail = (pxPerInch) => Math.min(8, powerOf2(Math.max(pxPerInch, 1) / 25.4));

/** What the paths' shapes depend on besides the strokes. Their widths also go by weight and size, which costs nothing. */
function shapeKey(item, detail) {
  const k = item.ink;
  return JSON.stringify([k.pressure, k.pressure === 'off' ? 0 : k.profile, detail.shape, detail.width, detail.screen || 0]);
}

/** detailOf(), and for the screen `screen`: px per life-size mm of shape and of line width, and a piece's side in mm. */
function detailFor(item, lineWidthMm, pxPerMm) {
  const detail = detailOf(item, lineWidthMm);
  if (!pxPerMm) return detail;
  const { weight, grow: thickens } = item.ink;
  return { ...detail, screen: {
    rough: pxPerMm < 8,
    shape: powerOf2(pxPerMm * item.scale),
    width: powerOf2(pxPerMm * weight * (thickens ? item.scale : lineWidthMm / PLAIN_LINE_MM)),
    piece: PIECE_PX / powerOf2(pxPerMm * item.scale)
  } };
}

/** What inkPaths() depends on besides visibleStrokes(); equal keys draw the same. */
export function pathsKey(item, lineWidthMm, pxPerMm = 0) {
  const k = item.ink;
  return `${shapeKey(item, detailFor(item, lineWidthMm, pxPerMm))}${JSON.stringify([k.weight, k.grow ? 0 : [item.scale, lineWidthMm]])}`;
}

/** The points far enough apart to tell on the screen, with their widths; the first and the last always. */
function thinned(xy, widths, near) {
  const n = xy.length / 2;
  if (n < 3) return { xy, widths };
  const out = [xy[0], xy[1]];
  const w = widths && [widths[0]];
  for (let i = 1; i < n; i++) {
    if (i < n - 1 && Math.hypot(xy[2 * i] - out.at(-2), xy[2 * i + 1] - out.at(-1)) < near) continue;
    out.push(xy[2 * i], xy[2 * i + 1]);
    if (w) w.push(widths[i]);
  }
  return { xy: out, widths: w };
}

/** The strokes as path data by width: `width`, life-size mm. On the screen in pieces, so that what is out of sight isn't painted. */
function makeShapes(strokes, { pressure, profile: raw }, detail) {
  const profile = normalizeProfile(raw);
  const stepMm = WIDTH_STEP_MM / detail.width;
  const { screen } = detail;
  const rough = screen?.rough ? screen : null;
  const units = (mm) => (mm / MM_PER_NCODE) * INK_UNITS;
  const tol = units(rough ? CURVE_PX / rough.shape : CURVE_MM / detail.shape);
  const shortest = units(rough ? SHORTEST_PX / rough.shape : SHORTEST_MM / detail.shape);
  const stepOf = rough ? (mm) => Math.sqrt(mm * rough.width) * ROOT_STEPS : (mm) => mm / stepMm;
  const widthOf = rough ? (step) => (step / ROOT_STEPS) ** 2 / rough.width : (step) => step * stepMm;
  const plain = stepOf(PLAIN_LINE_MM);
  const pieces = new Map();
  let byStep = null;
  const p = pen();
  const put = (step) => {
    const d = p.drawn();
    if (!d) return;
    if (byStep.has(step)) byStep.get(step).push(d);
    else byStep.set(step, [d]);
  };

  for (const s of strokes) {
    const side = screen ? screen.piece / MM_PER_NCODE : Infinity;
    const piece = `${Math.floor((s.box.x0 + s.box.x1) / 2 / side)},${Math.floor((s.box.y0 + s.box.y1) / 2 / side)}`;
    if (!pieces.has(piece)) pieces.set(piece, { steps: new Map(), reach: box() });
    const its = pieces.get(piece);
    byStep = its.steps;
    grow(its.reach, s.box.x0, s.box.y0, s.box.x1, s.box.y1);
    let { xy } = s;
    let widths = pressing(s, pressure) ? widthsForPressures(s.force, profile).map((w) => stepOf(w * MM_PER_NCODE)) : null;
    if (rough) ({ xy, widths } = thinned(xy, widths, units(POINT_PX / rough.shape)));
    let step = widths ? Math.max(1, Math.round(widths[0])) : plain;
    p.move(xy[0], xy[1]);
    if (isDot(s)) p.line(xy[0], xy[1]); // no length and a round cap: a round dot
    eachPiece(xy, tol, (i, c) => {
      const [x0, y0, x1, y1] = [xy[2 * i - 2], xy[2 * i - 1], xy[2 * i], xy[2 * i + 1]];
      const goal = widths ? Math.max(1, Math.round(widths[i])) : step;
      let from = 0;
      const drawTo = (at) => {
        if (at <= from) return;
        if (c) p.curve(from || at < 1 ? partOfCubic(c, from, at) : c);
        else p.line(x0 + (x1 - x0) * at, y0 + (y1 - y0) * at);
        from = at;
      };
      // The width changes along the piece, so it is cut where each next step begins; no more often than shows.
      const most = step === goal ? 1 : Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / shortest));
      const stride = Math.ceil(Math.abs(goal - step) / most);
      while (step !== goal) {
        const next = goal > step ? Math.min(goal, step + stride) : Math.max(goal, step - stride);
        const at = Math.min(1, Math.max(0, ((step + next) / 2 - widths[i - 1]) / (widths[i] - widths[i - 1])));
        drawTo(at);
        put(step);
        step = next;
        const end = c ? partOfCubic(c, 0, at) : null;
        if (end) p.move(end[6], end[7]);
        else p.move(x0 + (x1 - x0) * at, y0 + (y1 - y0) * at);
      }
      drawTo(1);
    });
    put(step);
  }
  return [...pieces.values()].flatMap(({ steps, reach }) => [...steps].sort((a, b) => a[0] - b[0])
    .map(([step, ds]) => ({ width: widthOf(step), d: ds.join(''), reach })));
}

const made = new WeakMap(); // strokes shown → their shapes by key, the last few made: a zoom goes back and forth
const KEPT = 3;

/**
 * An item's ink as one path per width, thin to thick. Coordinates and widths are in INK_UNITS per Ncode unit, for a
 * group scaled to the sheet (layout.js inkTransform), so placing or enlarging it rebuilds nothing.
 * @param {ReturnType<typeof prepareInk>} ink
 * @param {{scale: number, ink: {pressure: string, profile: Object, weight: number, grow: boolean}}} item
 * @param {number} lineWidthMm  an ordinary line on paper when enlarging keeps line widths
 * @param {number} [pxPerMm]  screenDetail() when it is only looked at: no finer than shows, and in pieces; 0 = to print
 * @returns {Array<{width: number, d: string, reach: Object}>}  `reach`: the box round a piece's points, Ncode units
 */
export function inkPaths(ink, item, lineWidthMm, pxPerMm = 0) {
  const { weight, grow: thickens } = item.ink;
  const strokes = visibleStrokes(ink, item);
  const detail = detailFor(item, lineWidthMm, pxPerMm);
  const key = shapeKey(item, detail);
  if (!made.has(strokes)) made.set(strokes, new Map());
  const known = made.get(strokes);
  const runs = known.get(key) || makeShapes(strokes, item.ink, detail);
  known.delete(key);
  known.set(key, runs); // the last used last
  if (known.size > KEPT) known.delete(known.keys().next().value);
  const factor = weight * (thickens ? 1 : lineWidthMm / PLAIN_LINE_MM / item.scale);
  const unit = (INK_UNITS / MM_PER_NCODE) * factor;
  return runs.map(({ width, d, reach }) => ({ width: Math.round(width * unit * 1000) / 1000, d, reach }));
}
