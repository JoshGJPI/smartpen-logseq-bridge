/**
 * An item's drawing scale (pure). A length known in the sketch is marked on it, `item.known`:
 *   { a: {x, y}, b: {x, y}, feet }   two points of the page as it is stored, in Ncode units, and what it really is
 * Points of the page, not of the sheet or of strokes: moving, enlarging, hiding, Set time, a volume move and turning the
 * page all leave them true. The scale is never stored, only worked out from `item.scale`.
 *
 * A scale is a number here: inches on paper for one real foot (1/2" = 1'-0" is 0.5, 1" = 20' is 0.05). The architectural
 * ones, their names and `snapInches` (how finely a length is told at that scale) are jpi-tools' scale/catalog.ts, with
 * 3/32", 3/16" and 3/8" added; the lengths read as in its scale/feet-inches.ts. Freehand ink is never exact: every real
 * length shown says "about".
 */
import { NCODE_INCH } from '../print/print-layout.js';
import { NOMINAL_FRAME, rotatePoint, unrotatePoint } from '../page-orientation.js';
import { parseInches, formatInches } from './inches.js';
import { SCALE_STEPS } from './snap.js';

const arch = (paper, label, snapInches) => ({ id: `a${paper}`, group: 'Architectural', paper, label: `${label}" = 1'-0"`, snapInches });
const eng = (feet) => ({ id: `e${feet}`, group: 'Engineering', paper: 1 / feet, label: `1" = ${feet}'`, snapInches: feet >= 40 ? 12 : 6 });

export const DRAWING_SCALES = Object.freeze([
  arch(1 / 64, '1/64', 12), arch(1 / 32, '1/32', 12), arch(1 / 16, '1/16', 6), arch(3 / 32, '3/32', 3), arch(1 / 8, '1/8', 3),
  arch(3 / 16, '3/16', 1), arch(1 / 4, '1/4', 1), arch(3 / 8, '3/8', 0.5), arch(1 / 2, '1/2', 0.5), arch(3 / 4, '3/4', 0.25), arch(1, '1', 0.25),
  arch(1.5, '1-1/2', 0.125), arch(3, '3', 0.0625), arch(12, '12', 0.0625),
  ...[10, 20, 30, 40, 50, 60, 100].map(eng)
]);

/** Two scales this near (a part) are the same one. */
const SAME = 1e-4;
const near = (a, b) => Math.abs(a / b - 1) < SAME;

export const standardScale = (paper) => DRAWING_SCALES.find((d) => near(paper, d.paper)) || null;
const nearestScale = (paper) => DRAWING_SCALES.reduce((a, b) => (Math.abs(Math.log(b.paper / paper)) < Math.abs(Math.log(a.paper / paper)) ? b : a));

/** The shortest line that can be marked, Ncode units (about 1 mm): a shorter one says nothing about the drawing. */
export const MIN_KNOWN = 0.5;

const knownLength = ({ a, b }) => Math.hypot(b.x - a.x, b.y - a.y);

/** What `item.known` becomes for two points of the upright page (layout.js toInk) and a length, or null when they won't do. */
export function knownFrom(a, b, feet, rotation = 0) {
  if (!(feet > 0) || !Number.isFinite(feet) || Math.hypot(b.x - a.x, b.y - a.y) < MIN_KNOWN) return null;
  const stored = (p) => {
    const [x, y] = unrotatePoint(p.x, p.y, rotation, NOMINAL_FRAME);
    return { x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) };
  };
  return { a: stored(a), b: stored(b), feet };
}

/** The two marked points on the upright page. */
export function knownPoints({ a, b }, rotation = 0) {
  return [a, b].map((p) => {
    const [x, y] = rotatePoint(p.x, p.y, rotation, NOMINAL_FRAME);
    return { x, y };
  });
}

/** The item's drawing scale, or null when no length is marked. */
export const scaleOf = (item) => (item.known ? (knownLength(item.known) * NCODE_INCH * item.scale) / item.known.feet : null);

/** The `item.scale` that puts it at a drawing scale. */
export const enlargementFor = (item, paper) => (item.scale * paper) / scaleOf(item);

/** The factors an item's size snaps to: to standard drawing scales with a known length, else to round percentages. */
export const resizeSteps = (item) => (item.known ? DRAWING_SCALES.map((d) => d.paper / scaleOf(item)) : SCALE_STEPS.map((s) => s / item.scale));

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/** 0.09375 → "3/32", 1.5 → "1-1/2"; null when it isn't a whole number of 128ths. */
function fraction(v) {
  const n = Math.round(v * 128);
  if (!n || !near(v * 128, n)) return null;
  const whole = Math.floor(n / 128);
  const rest = n % 128;
  const g = gcd(rest, 128);
  return [whole || '', rest ? `${rest / g}/${128 / g}` : ''].filter(Boolean).join('-');
}

/**
 * A scale in words: `1/2" = 1'-0"`, `1" = 20'`, else its decimals, `0.23" = 1'-0"`.
 * Any true fraction counts, not only the standard ones: half of 3/16" is 3/32", and half of 1/64" still has a name.
 */
export function scaleText(paper) {
  const known = standardScale(paper);
  if (known) return known.label;
  const feet = Math.round(1 / paper);
  if (feet >= 10 && feet % 10 === 0 && near(1 / paper, feet)) return `1" = ${feet}'`;
  const f = fraction(paper);
  return `${f || Number(paper.toPrecision(3))}" = 1'-0"`;
}

/** What the properties say: the scale, or about what it is with the standard one next to it. */
export function aboutScale(paper) {
  if (standardScale(paper)) return scaleText(paper);
  const next = nearestScale(paper);
  return `about ${scaleText(paper)}${Math.abs(next.paper / paper - 1) < 0.25 ? `, near ${next.label}` : ''}`;
}

/** Feet and inches as jpi-tools writes them: `12'-6 1/2"`, `8"` under a foot. */
export function formatFeet(feet, snapInches = 0.5) {
  const total = Math.round((Math.abs(feet) * 12) / snapInches) * snapInches;
  const ft = Math.floor(total / 12 + 1e-9);
  const rest = total - ft * 12;
  const whole = Math.floor(rest + 1e-9);
  const part = rest - whole > 1e-9 ? ` ${formatInches(rest - whole).replace('"', '')}` : '';
  return `${feet < 0 && total ? '-' : ''}${ft ? `${ft}'-` : ''}${whole}${part}"`;
}

/** A real length at a drawing scale, as finely as that scale is read: `23'-9"`. */
export const realLength = (inches, paper) => formatFeet(inches / paper, nearestScale(paper).snapInches);

/**
 * Feet and inches as they are typed: `12'-6"`, `12' 6 1/2"`, `12.5'`, `12 ft 6 in`, `8"`, `8 1/2 in`. A bare number is
 * feet. Null when it isn't a length, or could mean two (`12-6`, `1/2`).
 */
export function parseFeet(text) {
  const s = String(text ?? '').trim().replace(/[’′]/g, "'").replace(/[”″]|''/g, '"').replace(/\s*(?:feet|foot|ft)\.?/gi, "'").replace(/\s*(?:inches|inch|in)\.?$/i, '"');
  if (/^(\d+\.?\d*|\.\d+)$/.test(s)) return Number(s) || null;
  if (s.startsWith('-')) return null;
  const m = s.match(/^(?:(\d+\.?\d*|\.\d+)\s*')?\s*-?\s*(.*)$/);
  const [, ft, rest] = m;
  if (!rest) return ft === undefined ? null : Number(ft) || null;
  if (ft === undefined && !rest.endsWith('"')) return null;
  const inches = parseInches(rest);
  if (inches === null || inches < 0 || (ft !== undefined && (inches >= 12 || ft.includes('.')))) return null;
  return Number(ft || 0) + inches / 12 || null;
}
