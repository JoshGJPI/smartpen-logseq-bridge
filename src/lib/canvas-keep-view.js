/**
 * Keep the same ink in view when the canvas gets narrower or wider (Field Book, the Editor's panel opening beside it).
 *
 * The renderer measures its pan from the canvas's left edge, so a narrower canvas simply loses its right side: with a
 * dozen sheets fitted to the window, opening the panel hid the last few. Here the view is worked out again instead:
 *   everything was in view and still fits    same size, centred as it was
 *   everything was in view and no longer fits    fitted again (the only case that changes the zoom)
 *   only part was in view    same size; moved left by no more than it takes to keep that part in view, when it fits
 * Always from the view at the width it was set at, so closing the panel puts back exactly what was there before.
 *
 * View only: no stroke, page position or unsaved mark is touched, and the drawing code isn't either.
 */

/** A hair of slack, so a fitted view counts as wholly in view. */
const SLACK = 1;

/**
 * Where the ink goes when the canvas turns from `from` px wide to `to`.
 * @param {{left: number, right: number, from: number, to: number}} s  `left` / `right`: the ink's edges on the canvas
 * @returns {{dx: number, fit?: boolean}} px to pan, or `fit` when it all has to be fitted again
 */
export function viewForWidth({ left, right, from, to }) {
  if (![left, right, from, to].every(Number.isFinite) || right <= left) return { dx: 0 };
  const whole = left >= -SLACK && right <= from + SLACK;
  if (whole) {
    const room = to - (right - left);
    if (room < 0) return { dx: 0, fit: true };
    const had = from - (right - left);
    return { dx: had > 0 ? (left * room) / had - left : room / 2 - left };
  }
  if (to >= from) return { dx: 0 };
  const seen = { left: Math.max(left, 0), right: Math.min(right, from) };
  if (seen.right <= seen.left || seen.right - seen.left > to) return { dx: 0 };
  return { dx: Math.min(0, to - seen.right) };
}

const near = (a, b) => Math.abs(a - b) < 0.01;
const sameView = (a, b) => near(a.zoom, b.zoom) && near(a.x, b.x) && near(a.y, b.y);
const viewOf = (r) => ({ zoom: r.zoom, x: r.panX, y: r.panY });

function setView(r, v) {
  r.setZoom(v.zoom);
  r.pan(v.x - r.panX, v.y - r.panY);
}

/**
 * The bookkeeping for one canvas: call `resized(renderer, width)` BEFORE the renderer takes its new size.
 * @param {(zoom: number) => void} [onZoom]  told when the zoom changed, to keep the store in step
 */
export function createViewKeeper(onZoom = () => {}) {
  let base = null;   // { view, width }: the view as it was last set by anything but this
  let last = null;   // what this set it to

  return {
    resized(r, width) {
      const from = r.viewWidth;
      if (!(width > 0) || !(from > 0) || Math.abs(width - from) < 0.5) return;
      const now = viewOf(r);
      if (!base || !last || !sameView(now, last)) base = { view: now, width: from };
      setView(r, base.view);
      if (Math.abs(width - base.width) >= 0.5 && Number.isFinite(r.bounds?.minX)) {
        const k = r.scale * r.zoom;
        const move = viewForWidth({ left: r.bounds.minX * k + r.panX, right: r.bounds.maxX * k + r.panX, from: base.width, to: width });
        if (move.fit) {
          r.resize();
          r.fitToContent();
          if (r.zoom < r.minZoom) r.setZoom(r.minZoom);
        } else {
          r.pan(move.dx, 0);
        }
      }
      last = viewOf(r);
      if (!near(now.zoom, last.zoom)) onZoom(last.zoom);
    }
  };
}

/**
 * Svelte action for the canvas's container. Its observer is made before the component's own (an action runs before
 * onMount), and observers run in that order: the view is right by the time the component resizes and repaints.
 * @param {HTMLElement} node
 * @param {{renderer: () => object|null, onZoom: (zoom: number) => void}} opts
 */
export function keepInkInView(node, { renderer, onZoom }) {
  const keeper = createViewKeeper(onZoom);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    const r = renderer();
    if (r) keeper.resized(r, node.getBoundingClientRect().width);
  }) : null;
  ro?.observe(node);
  return { destroy: () => ro?.disconnect() };
}
