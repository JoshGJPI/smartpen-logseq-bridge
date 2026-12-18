/**
 * The page names drawn over the Editor's sheets: one readable size at any zoom, and never wider than their own sheet,
 * so a screen of many sheets doesn't run its names together. Pure; lib/canvas-renderer.js draws them.
 */
export const LABEL_MIN_PX = 11;
export const LABEL_MAX_PX = 15;

/** The label's font size at a zoom. */
export function labelFontPx(zoom) {
  return Math.min(LABEL_MAX_PX, Math.max(LABEL_MIN_PX, 13 * (Number(zoom) || 1)));
}

/**
 * The fullest of `forms` (longest first) that fits `room` px, or '' when not even the last does.
 * @param {string[]} forms  e.g. ['Dec 17 · JPI Dotted · P12', 'Dec 17 · P12', 'P12']
 * @param {number} room
 * @param {(text: string) => number} measure
 */
export function fitLabel(forms, room, measure) {
  return (forms || []).find((f) => f && measure(f) <= room) || '';
}
