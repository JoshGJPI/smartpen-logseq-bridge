/** An item's ink on a canvas (needs Path2D). Runs in ink-worker.js, or in the window when there is no worker. */
import { inkPaths, INK_UNITS } from './ink.js';

/**
 * No line is thinner than this on the screen, canvas px: one of 0.03 px is painted at 3 % strength, so it was gone. At much more
 * than this, 25 % weight looks like 60 % when zoomed out. Files keep the true width.
 */
const THINNEST_PX = 0.12;

/**
 * @param {{ ink: Object, item: Object, lineWidthMm: number, detail: number, color: string, box: Object, perUnit: number }} o
 *   `box`: the part to draw, Ncode units, its corner at the canvas's; `perUnit`: canvas px per Ncode unit
 */
export function drawInk(ctx, { ink, item, lineWidthMm, detail, color, box, perUnit }) {
  const k = perUnit / INK_UNITS;
  ctx.setTransform(k, 0, 0, k, -box.x0 * perUnit, -box.y0 * perUnit);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  for (const { width, d, reach } of inkPaths(ink, item, lineWidthMm, detail)) {
    const pad = width / INK_UNITS;
    if (reach.x1 + pad < box.x0 || reach.x0 - pad > box.x1 || reach.y1 + pad < box.y0 || reach.y0 - pad > box.y1) continue;
    ctx.lineWidth = Math.max(width, THINNEST_PX / k);
    ctx.stroke(new Path2D(d));
  }
}
