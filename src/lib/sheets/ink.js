/**
 * A page's ink made ready for a sheet, and drawn as few paths (pure). Nothing here writes a page.
 *
 *   prepareInk()      PageDoc strokes → upright strokes with their boxes, whole numbers of 1/100 Ncode unit (what the
 *                     pen records), so nothing is lost and the paths stay short
 *   visibleStrokes()  the ones an item shows (`only` / `hidden` ids)
 *   inkPaths()        ONE path per line width. A dense page is 4,700 strokes; an element each would make moving it slow
 *
 * Widths follow lib/sketch-width.js, the app's one pressure → width mapping. Ink whose force never varies (some pages
 * hold a constant 127) has no pressure to follow and gets an even line.
 */
import { NOMINAL_FRAME, rotatePoint, rotateBox, normalizeRotation } from '../page-orientation.js';
import { normalizeProfile, widthsForPressures, seriesHasVariation } from '../sketch-width.js';
import { NCODE_INCH } from '../print/print-layout.js';

/** Path units per Ncode unit. */
export const INK_UNITS = 100;

const MM_PER_NCODE = NCODE_INCH * 25.4;

/** An ordinary line at life size, mm. */
export const PLAIN_LINE_MM = 0.4;

/** Widths are drawn in steps this wide (mm at life size): too fine to see, and what keeps the paths few. */
const WIDTH_STEP_MM = 0.04;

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
  for (const s of strokes || []) {
    const points = s && Array.isArray(s.points) ? s.points.filter((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1])) : [];
    if (points.length < 2) continue; // as every other view: nothing to draw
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
    const isMarked = s.sketch === true;
    if (isMarked) marked++;
    if (varies) pressed++;
    out.push({ id: s.id, xy, force: varies ? force : null, marked: isMarked, box: b });
  }
  const p = paper || NOMINAL_FRAME;
  const turned = rotateBox({ minX: p.x0, minY: p.y0, maxX: p.x1, maxY: p.y1 }, turn, NOMINAL_FRAME);
  const page = { x0: turned.minX, y0: turned.minY, x1: turned.maxX, y1: turned.maxY };
  for (const s of out) grow(page, s.box.x0, s.box.y0, s.box.x1, s.box.y1);
  return { rotation: turn, paper, page, strokes: out, marked, pressed };
}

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

/** Strokes as one plain path in INK_UNITS: hidden ink in the hide mode, the stroke under the pointer. */
export function outlinePath(strokes) {
  return strokes.map(({ xy }) => {
    let d = `M${xy[0]} ${xy[1]}L`;
    for (let i = 2; i < xy.length; i += 2) d += `${xy[i]} ${xy[i + 1]} `;
    return d.trimEnd();
  }).join('');
}

/** What inkPaths() depends on besides visibleStrokes(); equal keys draw the same. An item that thickens keeps it while resized. */
export function pathsKey(item, lineWidthMm) {
  const k = item.ink;
  return JSON.stringify([k.pressure, k.pressure === 'off' ? 0 : k.profile, k.weight, k.grow ? 0 : [item.scale, lineWidthMm]]);
}

/**
 * An item's ink as one path per width, thin to thick. Coordinates and widths are in INK_UNITS per Ncode unit, for a
 * group scaled to the sheet (layout.js inkTransform), so placing or enlarging it rebuilds nothing.
 * @param {ReturnType<typeof prepareInk>} ink
 * @param {{scale: number, ink: {pressure: string, profile: Object, weight: number, grow: boolean}}} item
 * @param {number} lineWidthMm  an ordinary line on paper when enlarging keeps line widths
 * @returns {Array<{width: number, d: string}>}
 */
export function inkPaths(ink, item, lineWidthMm) {
  const { pressure, weight, grow: thickens } = item.ink;
  const profile = normalizeProfile(item.ink.profile);
  const factor = weight * (thickens ? 1 : lineWidthMm / PLAIN_LINE_MM / item.scale);
  const byStep = new Map();
  const put = (step, d) => {
    if (byStep.has(step)) byStep.get(step).push(d);
    else byStep.set(step, [d]);
  };
  const plain = Math.round(PLAIN_LINE_MM / WIDTH_STEP_MM);

  for (const s of visibleStrokes(ink, item)) {
    const { xy } = s;
    const n = xy.length / 2;
    const widths = pressing(s, pressure) ? widthsForPressures(s.force, profile) : null;
    const stepAt = (i) => (widths
      ? Math.max(1, Math.round((((widths[i - 1] + widths[i]) / 2) * MM_PER_NCODE) / WIDTH_STEP_MM))
      : plain);
    let step = stepAt(1);
    let d = `M${xy[0]} ${xy[1]}L`;
    for (let i = 1; i < n; i++) {
      const next = stepAt(i);
      if (next !== step) {
        put(step, d.trimEnd());
        step = next;
        d = `M${xy[2 * i - 2]} ${xy[2 * i - 1]}L`;
      }
      d += `${xy[2 * i]} ${xy[2 * i + 1]} `;
    }
    put(step, d.trimEnd());
  }
  const unit = (WIDTH_STEP_MM / MM_PER_NCODE) * INK_UNITS * factor;
  return [...byStep].sort((a, b) => a[0] - b[0]).map(([step, ds]) => ({ width: Math.round(step * unit * 1000) / 1000, d: ds.join('') }));
}
