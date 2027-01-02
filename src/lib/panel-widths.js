/**
 * panel-widths: the sizes you can drag (pure). One entry per draggable edge: what it may be, and what it is until
 * dragged (the panel's own CSS or formula, so a size never dragged still follows the window).
 *
 * `share` entries are fractions of their area, so they hold when the window changes; the rest are px.
 */
export const PANEL_LIMITS = Object.freeze({
  'left-reading': { min: 250, max: 720 },   // the left panel beside the Library and the Timeline's search
  'left-editor': { min: 300, max: 800 },    // the left panel beside the canvas
  'feed-text': { min: 200, max: 900 },      // Timeline: the transcript beside the ink
  'feed-both': { min: 620, max: 1900 },     // Timeline: transcript and ink together
  'feed-ink': { min: 420, max: 1700 },      // Timeline: the ink alone
  'feed-points': { min: 140, max: 560 },    // Timeline: the "Points to" and Planner column
  'reader-text': { min: 0.2, max: 0.75, share: true },   // an open page: the transcript beside the ink
  'reader-under': { min: 0.15, max: 0.8, share: true },  // two open pages: the transcript under the ink
  'reader-tags': { min: 200, max: 560 },     // an open page: the tags beside it
  'focus-pages': { min: 120, max: 440 },
  'focus-side': { min: 260, max: 720 }
});

/** `value` kept within its limits (and `max`, what the window has room for), or null when it isn't a size. */
export function clampPanel(id, value, max = Infinity) {
  const l = PANEL_LIMITS[id];
  if (!l || typeof value !== 'number' || !Number.isFinite(value)) return null;
  const v = Math.max(l.min, Math.min(l.max, max, value));
  return l.share ? Math.round(v * 1000) / 1000 : Math.round(v);
}

/** A stored map with only known ids and usable sizes. */
export function readPanelWidths(raw) {
  const out = {};
  for (const id of Object.keys(PANEL_LIMITS)) {
    const v = clampPanel(id, raw && raw[id]);
    if (v != null) out[id] = v;
  }
  return out;
}
