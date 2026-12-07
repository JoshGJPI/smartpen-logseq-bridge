/**
 * ink-weight — how heavy the reading views draw a page's lines (v4.11.0).
 *
 * Stroke widths are fixed in page units, but the Library and Timeline fit a page
 * to the pane, so a narrower page is magnified more and its lines come out
 * thicker on screen. The Timeline's frame is `max(PAGE_MIN_WIDTH, ink width)`
 * (timeline-feed.js), so a small notebook sits at 66 and a letter sheet at 91 or
 * more: the same pen looked about a third heavier on the small one.
 *
 * `inkWeight()` is the factor on every width of a page:
 *   automatic part  frameWidth / REF_WIDTH, never above 1 and never below MIN_AUTO,
 *                   so pages at least REF_WIDTH wide stay exactly as they were
 *                   and narrower ones are thinned to the same on-screen weight;
 *   user part       the "Line weight" slider (50 % to 150 %).
 * Display only: nothing here touches a stroke, and print and the Editor keep
 * their own width rules.
 */

/** Frame width (Ncode units) from which lines are drawn as they always were. */
export const REF_WIDTH = 91;
/** The thinnest the automatic part goes, so a tiny frame never turns to hairlines. */
export const MIN_AUTO = 0.5;
export const SCALE_MIN = 0.5;
export const SCALE_MAX = 1.5;

export const DEFAULT_INK_WEIGHT = Object.freeze({ match: true, scale: 1 });

/** @param {unknown} v @returns {number} the slider value, clamped, 1 when unusable */
export function clampScale(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, n));
}

/** Coerce stored prefs: any junk reads as the defaults. */
export function normalizeInkWeight(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    match: typeof r.match === 'boolean' ? r.match : DEFAULT_INK_WEIGHT.match,
    scale: clampScale(r.scale ?? 1)
  };
}

/** The automatic part alone: 1 for a wide page, less for a narrow one. */
export function autoInkWeight(frameWidth) {
  if (!(frameWidth > 0)) return 1;
  return Math.min(1, Math.max(MIN_AUTO, frameWidth / REF_WIDTH));
}

/**
 * @param {number} frameWidth  the page frame's width in Ncode units (turned frame)
 * @param {{match?: boolean, scale?: number}} [prefs]
 * @returns {number} factor on every line width
 */
export function inkWeight(frameWidth, prefs = DEFAULT_INK_WEIGHT) {
  const p = normalizeInkWeight(prefs);
  return (p.match ? autoInkWeight(frameWidth) : 1) * p.scale;
}
