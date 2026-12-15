/**
 * live-sheet — the live pen window's page (docs/TIMELINE-LIVE-PEN-SPEC.md): two canvases the size of the
 * whole page, finished ink on one, the stroke being written on the other, behind a window that moves
 * over them with a CSS transform. Imperative on purpose: nothing here runs through Svelte, so a dot
 * costs one line segment. The drawing and the follow rule are lib/live-ink.js.
 */
import { createLivePainter, followView, liveExtent, liveFrame, liveProjection, livePaintDiff } from '../live-ink.js';

const dotsOf = (stroke) => stroke.dotArray || [];
const startOf = (stroke) => Number(stroke.startTime);

/**
 * @param {{ view: HTMLElement, sheet: HTMLElement, base: HTMLCanvasElement, live: HTMLCanvasElement,
 *   onPlace?: (at: { top: number, height: number, pageHeight: number }) => void,
 *   onSize?: (px: { width: number, height: number }) => void }} el
 *   view: the window; sheet: what moves behind it, holding both canvases. onSize: the page in px.
 */
export function createLiveSheet({ view, sheet, base, live, onPlace = () => {}, onSize = () => {} }) {
  let page = null;    // what show() was given
  let frame = null;
  let proj = null;
  let px = 0;
  let top = 0;
  let painter = null;
  let drawn = new Set();

  const height = () => view.clientHeight / px;

  function place(snap) {
    top = followView({ top, height: height(), penY: NaN, pageHeight: proj.height }); // on the page
    sheet.classList.toggle('snap', !!snap);
    sheet.style.transform = `translateY(${-top * px}px)`;
    onPlace({ top, height: height(), pageHeight: proj.height });
  }

  function follow(point, writing) {
    const next = followView({ top, height: height(), penY: proj.project(point).y, pageHeight: proj.height, writing });
    if (next === top) return;
    const far = Math.abs(next - top) > height();
    top = next;
    place(far);
  }

  /** The stroke in progress, when it is on this page. */
  function writing() {
    const now = page.current ? page.current() : null;
    return now && now.pageKey === page.key ? now : null;
  }

  /** Where a page is opened: the pen a little above the middle. */
  function settle() {
    const last = page.own[page.own.length - 1];
    const now = writing();
    const dots = now ? now.points : last ? dotsOf(last) : [];
    if (dots.length) top = proj.project(dots[dots.length - 1]).y - height() * 0.45;
  }

  function layout() {
    frame = liveFrame({ paper: page.paper, width: page.savedWidth, height: page.savedHeight, ink: page.own.flatMap(dotsOf) });
    proj = liveProjection(page.rotation, frame);
    px = page.width / proj.width;
    const w = page.width, h = proj.height * px, dpr = page.dpr || 1;
    for (const c of [base, live]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    painter = createLivePainter({
      base: base.getContext('2d'), live: live.getContext('2d'), px, width: w, height: h,
      lineWidth: page.lineWidth(proj.width, px), project: proj.project
    });
    onSize({ width: w, height: h, frame, px });
    painter.page(page.context(), page.own.map(dotsOf));
    drawn = new Set(page.own.map(startOf));
    const now = writing(); // both canvases were wiped: the stroke in progress is drawn again
    if (now) painter.replay(now.points);
  }

  return {
    /**
     * Show a page, or the same page again after a resize, a turn or a fresh read of its saved ink.
     * @param {{ key: string, width: number, dpr?: number, rotation?: number, paper?: object|null,
     *   savedWidth?: number, savedHeight?: number, own: Array, context: () => Array,
     *   lineWidth: (frameWidth: number, px: number) => number, current?: () => object|null, top?: number|null }} next
     *   own: the sitting's canvas strokes there; context: its grey ink; current: the tracker's stroke in
     *   progress; top: where to look, else at the pen
     */
    show(next) {
      const opening = !page || page.key !== next.key;
      page = next;
      if (!(page.width > 0)) return;
      const was = px;
      layout();
      if (opening || !was) {
        if (Number.isFinite(next.top)) top = next.top;
        else settle();
      }
      place(true);
    },
    /**
     * One step from the tracker, drawn at once. A finished stroke counts as drawn, so update() has
     * nothing left to do for it, unless it runs past the frame: then update() widens the page.
     */
    step(s) {
      if (!page || !painter || s.pageKey !== page.key) return;
      painter.step(s);
      if (s.kind === 'start' || s.kind === 'move') follow(s.to, true);
      else if (s.kind === 'end' && !s.dropped) {
        const far = liveExtent(s.points);
        if (page.paper || (far.x <= frame.x1 && far.y <= frame.y1)) drawn.add(s.startTime);
        follow(s.points[s.points.length - 1], false);
      }
    },
    /** The sitting's strokes changed: draws the new ones, or everything when one went. */
    update(own) {
      if (!page || !painter) return;
      page = { ...page, own };
      const add = livePaintDiff(drawn, own);
      if (!add) { layout(); place(true); return; }
      if (!add.length) return;
      const next = liveFrame({ paper: page.paper, width: frame.x1, height: frame.y1, ink: add.flatMap(dotsOf) });
      if (!page.paper && (next.x1 > frame.x1 || next.y1 > frame.y1)) {
        layout();
        place(true);
      } else {
        for (const s of add) { painter.stroke(dotsOf(s)); drawn.add(startOf(s)); }
      }
      const dots = dotsOf(add[add.length - 1]);
      if (dots.length) follow(dots[dots.length - 1], false);
    },
    /** The window's own height changed (Whole page). */
    resized() { if (painter) place(true); }
  };
}
