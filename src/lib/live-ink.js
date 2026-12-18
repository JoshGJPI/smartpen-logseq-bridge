/**
 * live-ink — the Timeline's live pen window: the pure part.
 *
 * docs/TIMELINE-LIVE-PEN-SPEC.md says what it is for. The state is stores/live-ink.js, the canvases are
 * lib/viewer/live-sheet.js, the components viewer/LiveInk*.svelte.
 *
 * Everything here is display only. It never touches a stored stroke, never writes, and never decides
 * what is saved: pen-sdk.js `processDot()` still builds and stores every stroke exactly as it does now.
 *
 *   createLiveTracker()  pen dots → drawing steps, by processDot()'s own rules, so the window can't
 *                        show a stroke that isn't kept, or miss one that is
 *   createLivePainter()  draws those steps: one segment per dot, whatever is already on the page
 *   followView()         where the window looks on the page; never moves under a stroke being written
 *   liveInkRoute()       window, Editor, or neither, when ink arrives
 *   liveFrame(), liveProjection(), livePaintDiff(), liveContextInk()   the page under the window
 *   liveTranscribePlan()   what its Transcribe sends, and when it asks or refuses
 *   liveSitting(), isCoveredByLive(), livePhase(), livePill()   what the window and the feed say
 */
import {
  SESSION_GAP_MS, PAGE_MIN_WIDTH, PAGE_MIN_HEIGHT, BAND_PAD, continuesSitting, strokeSpan, isBogusPoint
} from './timeline-feed.js';
import { dayKey } from './timeline.js';
import { CONTEXT_INK } from './theme.js';
import { rotateFrame, rotationMatrix, rotateCanvasStrokes } from './page-orientation.js';
import { filterDecorativeStrokes } from './stroke-filter.js';

const DOWN = 0, MOVE = 1, UP = 2;

/** web_pen_sdk's pen-down placeholder: no position yet, and the page is the last one used. */
export function isPlaceholderDot(dot) {
  return !!dot && dot.x === -1 && dot.y === -1;
}

/** "388v2/12": the book key and NCode page a dot or stroke belongs to, or null. */
export function livePageKey(pageInfo) {
  if (!pageInfo || pageInfo.book == null || pageInfo.page == null) return null;
  return `${pageInfo.book}/${pageInfo.page}`;
}

/**
 * Turns the pen's dots into drawing steps. Same rules as processDot(): a placeholder dot is never
 * ink, the page comes from the first real dot and holds for the stroke, hover / info / error dots
 * are ignored, the pen-up dot's own position isn't part of the stroke, and a second pen-down (the
 * SDK's filter sends one, and a lost pen-up looks like one) starts again.
 *
 * `dot(dot, pageInfo)` → null, or
 *   { kind: 'start', pageKey, pageInfo, to }       first real dot; `startTime` too, as on 'end'
 *   { kind: 'move',  pageKey, from, to }           one segment
 *   { kind: 'end',   pageKey, points, dropped }    pen up; `dropped` when nothing was kept; `startTime` is
 *                                                  the stored stroke's
 *   { kind: 'reset', pageKey }                     the stroke in progress was abandoned
 * A 'start' right after an abandoned stroke carries `afterReset: true` (there was no step between).
 */
export function createLiveTracker() {
  let open = false;
  let pageInfo = null;
  let points = [];
  let startTime = null; // the pen-down dot's, as the stored stroke's

  const clear = () => { open = false; pageInfo = null; points = []; };

  function add(dot, info) {
    const to = { x: dot.x, y: dot.y };
    if (!pageInfo) {
      pageInfo = { ...info };
      points = [to];
      return { kind: 'start', pageKey: livePageKey(pageInfo), pageInfo, startTime, to };
    }
    const from = points[points.length - 1];
    points.push(to);
    return { kind: 'move', pageKey: livePageKey(pageInfo), from, to };
  }

  return {
    dot(dot, info = dot && dot.pageInfo) {
      if (!dot) return null;
      if (dot.dotType === DOWN) {
        const lost = open && points.length ? { kind: 'reset', pageKey: livePageKey(pageInfo) } : null;
        clear();
        open = true;
        startTime = Number(dot.timeStamp);
        if (isPlaceholderDot(dot)) return lost;
        return { ...add(dot, info), afterReset: !!lost };
      }
      if (!open) return null;
      if (dot.dotType === MOVE) return isPlaceholderDot(dot) ? null : add(dot, info);
      if (dot.dotType === UP) {
        const step = { kind: 'end', pageKey: livePageKey(pageInfo), startTime, points, dropped: points.length === 0 };
        clear();
        return step;
      }
      return null;
    },
    /** The stroke being written, for a window opened mid-stroke. Null between strokes. */
    current() {
      return open && points.length ? { pageKey: livePageKey(pageInfo), pageInfo, startTime, points } : null;
    },
    /** Pen disconnected: forget the stroke in progress (it was never stored). */
    abandon() {
      const had = open && points.length > 0;
      const key = livePageKey(pageInfo);
      clear();
      return had ? { kind: 'reset', pageKey: key } : null;
    }
  };
}

/**
 * Draws a page on two stacked 2D contexts the size of the whole page: `base` holds the saved ink
 * (grey) and the finished strokes, `live` only the stroke being written. A dot costs one segment on
 * `live`; pen-up puts the stroke on `base` as one path, so its weight matches a repaint, and wipes
 * `live`. Following the pen moves the canvases with a CSS transform and repaints nothing.
 *
 * @param {{ base: CanvasRenderingContext2D, live: CanvasRenderingContext2D, px: number,
 *   width: number, height: number, lineWidth?: number, ink?: string, context?: string,
 *   project?: (p: {x: number, y: number}) => {x: number, y: number} }} o
 *   px: screen px per Ncode unit; width / height: the canvas in px; project: the page's turn
 */
export function createLivePainter({
  base, live, px, width, height, lineWidth = 1.2, ink = '#1a1a2e', context = CONTEXT_INK, project = (p) => p
}) {
  const setUp = (ctx, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };
  const at = (p) => { const q = project(p); return [q.x * px, q.y * px]; };

  function path(ctx, points) {
    if (!points || points.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(...at(points[0]));
    // A lone dot (a full stop) still shows: a zero-length line with round caps.
    if (points.length === 1) ctx.lineTo(...at(points[0]));
    for (let i = 1; i < points.length; i++) ctx.lineTo(...at(points[i]));
    ctx.stroke();
  }

  return {
    /** The whole page: on opening, a page change, or a resize. Never while writing. */
    page(contextStrokes = [], ownStrokes = []) {
      base.clearRect(0, 0, width, height);
      setUp(base, context);
      for (const pts of contextStrokes) path(base, pts);
      setUp(base, ink);
      for (const pts of ownStrokes) path(base, pts);
    },
    /** One finished stroke of this sitting that no step drew. Leaves the live layer alone. */
    stroke(points) {
      setUp(base, ink);
      path(base, points);
    },
    /** The stroke in progress so far, after both canvases were wiped. */
    replay(points) {
      setUp(live, ink);
      path(live, points);
    },
    /** One step from createLiveTracker(). */
    step(s) {
      if (!s) return;
      if (s.afterReset || s.kind === 'reset' || s.kind === 'end') live.clearRect(0, 0, width, height);
      if (s.kind === 'start') { setUp(live, ink); path(live, [s.to]); }
      else if (s.kind === 'move') { setUp(live, ink); path(live, [s.from, s.to]); }
      else if (s.kind === 'end' && !s.dropped) { setUp(base, ink); path(base, s.points); }
    }
  };
}

/** The window's comfort zone: the pen may go this far down it before it moves, and lands here after. */
export const FOLLOW_LOW = 0.78;
export const FOLLOW_HIGH = 0.08;
export const FOLLOW_REST = 0.38;

/**
 * The top of the window on the page (Ncode units, the turned frame), after the pen has been at
 * `penY`. Moving one line at a time would shift the ink under your eye on every line, so the window
 * holds still until the pen nears its edge, then moves about half its height at once.
 *
 * `writing` (a stroke is in progress): it moves only if the pen has left the window altogether.
 *
 * @param {{ top: number, height: number, penY: number, pageHeight: number, writing?: boolean }} o
 * @returns {number} the new top; the same number when it stays
 */
export function followView({ top, height, penY, pageHeight, writing = false }) {
  const last = Math.max(0, pageHeight - height);
  const clamp = (t) => Math.min(last, Math.max(0, t));
  const now = clamp(Number.isFinite(top) ? top : 0);
  if (!Number.isFinite(penY)) return now;
  const at = (penY - now) / height;
  const outside = at < 0 || at > 1;
  const nearEdge = at < FOLLOW_HIGH || at > FOLLOW_LOW;
  if (writing ? !outside : !nearEdge) return now;
  return clamp(penY - height * FOLLOW_REST);
}

/** A frame with no printed page to size it grows this much at a time (Ncode units). */
export const FRAME_STEP = 12;

/**
 * The page's frame, as the feed's cards size it: the printed page when there is one, else at least a
 * common sheet, or as wide and tall as the saved ink. A page with no saved ink has an unknown width
 * (notebooks run to x 91 and more), so ink past the edge widens it by whole steps: every step
 * rescales the page, and growing with each stroke would shrink the ink under the pen all along a line.
 * @param {{ paper?: object|null, width?: number, height?: number, ink?: Iterable<{x: number, y: number}> }} o
 *   width / height: the saved ink's frame (indexPageStrokes)
 */
export function liveFrame({ paper = null, width = PAGE_MIN_WIDTH, height = PAGE_MIN_HEIGHT, ink = [] }) {
  if (paper) return paper;
  const far = liveExtent(ink);
  const grow = (size, reach) => (reach <= size ? size : size + Math.ceil((reach - size) / FRAME_STEP) * FRAME_STEP);
  return { x0: 0, y0: 0, x1: grow(width, far.x), y1: grow(height, far.y) };
}

/** How far right and down points reach, with the feed's margin; stray origin dots don't count. */
export function liveExtent(points) {
  let x = 0, y = 0;
  for (const p of points || []) {
    if (isBogusPoint([p.x, p.y])) continue;
    if (p.x + BAND_PAD > x) x = p.x + BAND_PAD;
    if (p.y + BAND_PAD > y) y = p.y + BAND_PAD;
  }
  return { x, y };
}

/**
 * Page coordinates to the upright page with its corner at 0,0, for a page shown turned
 * (page-orientation.js). Width and height are the turned page's, in Ncode units.
 */
export function liveProjection(rotation, frame) {
  const shown = rotateFrame(frame, rotation);
  const [a, b, c, d, e, f] = rotationMatrix(rotation, frame);
  return {
    width: shown.x1 - shown.x0,
    height: shown.y1 - shown.y0,
    project: (p) => ({ x: a * p.x + c * p.y + e - shown.x0, y: b * p.x + d * p.y + f - shown.y0 })
  };
}

/**
 * What to draw when the sitting's strokes change: only the new ones, or null for a full repaint (a
 * stroke went: deleted, undone, moved away, or an older sitting's now).
 * @param {Set<number>} drawn  start times on the canvas
 * @param {Array<Object>} own  the sitting's strokes on the page
 * @returns {Array<Object>|null}
 */
export function livePaintDiff(drawn, own) {
  const add = own.filter((s) => !drawn.has(Number(s.startTime)));
  return drawn.size + add.length === own.length ? add : null;
}

/**
 * The page's other ink, drawn grey: what is saved, and canvas ink that isn't this sitting's. A canvas
 * copy wins over the saved one; a stroke marked for deletion, or saved under an id it has left
 * (retimed, moved to another volume), shows nowhere.
 * @param {{ saved?: Array, canvas?: Array, own?: Set<number>, gone?: Set<string> }} o
 *   saved: PageDoc strokes; canvas: that page's canvas strokes not marked for deletion; own: the
 *   sitting's start times; gone: stored ids not to draw
 * @returns {Array<Array<{x: number, y: number}>>}
 */
export function liveContextInk({ saved = [], canvas = [], own = new Set(), gone = new Set() }) {
  const onCanvas = new Set(canvas.map((s) => `s${s.startTime}`));
  return [
    ...saved.filter((s) => !onCanvas.has(s.id) && !gone.has(s.id) && !own.has(Number(s.startTime)))
      .map((s) => (s.points || []).map(([x, y]) => ({ x, y }))),
    ...canvas.filter((s) => !own.has(Number(s.startTime))).map((s) => s.dotArray || [])
  ];
}

/**
 * Where ink goes when it arrives.
 *   'window'   the Timeline is showing, its live window is on and the stroke is dated today: stay put
 *   'editor'   bring the Editor up (today's rule everywhere else)
 *   'stay'     the Editor is already showing
 *   'blocked'  an unsaved Library transcript would be unmounted: stay, and say so
 * An import from the pen always wants the Editor: it can be thousands of strokes over many pages.
 * @param {{ source?: 'live'|'import', destination: string, windowOn?: boolean, viewerDirty?: boolean, isToday?: boolean }} o
 */
export function liveInkRoute({ source = 'live', destination, windowOn = true, viewerDirty = false, isToday = true }) {
  if (destination === 'editor') return 'stay';
  if (source === 'live' && destination === 'timeline' && windowOn && isToday) return 'window';
  return viewerDirty ? 'blocked' : 'editor';
}

/**
 * The sitting being written: the last chain of live strokes by the Timeline's own rule (no pause
 * over 20 minutes), with its pages in the order first written on. Only strokes dated `today`: the feed
 * cuts sittings at midnight too, so the two agree on one that runs past it.
 *
 * Reads the canvas's strokes rather than keeping copies, so a stroke deleted, undone or moved to
 * another volume in the Editor is right here too.
 *
 * @param {Array<Object>} strokes  the strokes store
 * @param {Set<number>} liveStarts  start times of the strokes the pen wrote in this run of the app
 * @param {string} today  local day key
 */
export function liveSitting(strokes, liveStarts, today, { gapMs = SESSION_GAP_MS } = {}) {
  const timed = [];
  for (const stroke of strokes || []) {
    const span = strokeSpan(stroke);
    if (span && liveStarts.has(span.st) && dayKey(span.st) === today) timed.push({ stroke, ...span });
  }
  if (!timed.length) return null;
  timed.sort((a, b) => a.st - b.st);
  let from = 0;
  let end = timed[0].et;
  for (let i = 1; i < timed.length; i++) {
    if (!continuesSitting(timed[i].st, end, gapMs)) { from = i; end = timed[i].et; }
    else end = Math.max(end, timed[i].et);
  }
  const own = timed.slice(from);
  const pages = new Map();
  for (const t of own) {
    const key = livePageKey(t.stroke.pageInfo);
    if (!key) continue;
    if (!pages.has(key)) pages.set(key, { key, pageInfo: t.stroke.pageInfo, strokes: [] });
    pages.get(key).strokes.push(t.stroke);
  }
  return {
    startTime: own[0].st,
    endTime: end,
    count: own.length,
    starts: new Set(own.map((t) => t.st)),
    pages: [...pages.values()],
    last: livePageKey(own[own.length - 1].stroke.pageInfo)
  };
}

const sentIds = (waiting) => new Set(((waiting && waiting.transcribedStrokeIds) || []).map(String));

const DECORATIVE_STAT = { box: 'boxes', underline: 'underlines', circle: 'circles' };

const isUnlinked = (s) => !s.blockUuid && s.textless !== true;

/**
 * What the window's Transcribe sends for one page: the sitting's ink there, plus whatever the run still
 * waiting for Save had sent (a page holds one waiting result, so a run without that ink would lose its
 * lines), minus linked ink, Not text and strokes marked for deletion, minus decorative ink.
 *
 * Decorative ink is looked for among ALL the page's canvas ink, turned upright: a short underline only
 * counts with writing on it, and that writing may be linked already. It is left out of the run and
 * nothing else: not flagged, not deleted.
 *
 * @param {{ strokes: Array, deleted?: Set<number>, pageKey: string, starts?: Set<number>,
 *   waiting?: object|null, reset?: boolean, rotation?: number }} o
 *   strokes / deleted: the canvas and its deletion marks (positions); starts: liveSitting().starts;
 *   waiting: the page's entry in pageTranscriptions; reset: it waits to be re-transcribed
 * @returns {{ send: Array, leftOut: Array, stats: {boxes: number, underlines: number, circles: number},
 *   refusal: null|'reset'|'nothing', confirm: boolean }}
 *   send: the canvas's own strokes; stats: of leftOut; confirm: the waiting result was edited by hand
 */
export function liveTranscribePlan({ strokes, deleted = new Set(), pageKey, starts = new Set(), waiting = null, reset = false, rotation = 0 }) {
  const plan = { send: [], leftOut: [], stats: { boxes: 0, underlines: 0, circles: 0 }, refusal: null, confirm: false };
  // That save replaces the page's whole transcript, and the window holds only part of the page.
  if (reset || (waiting && waiting.replace)) return { ...plan, refusal: 'reset' };

  const onPage = (strokes || []).filter((s, i) => !deleted.has(i) && livePageKey(s.pageInfo) === pageKey);
  const sent = sentIds(waiting);
  const wanted = new Set(onPage.filter((s) =>
    isUnlinked(s) && (starts.has(Number(s.startTime)) || sent.has(String(s.startTime)))));

  const decorative = new Set();
  for (const { index, type } of filterDecorativeStrokes(rotateCanvasStrokes(onPage, rotation)).decorativeStrokes) {
    const stroke = onPage[index]; // the copies keep their order
    if (!wanted.has(stroke)) continue;
    decorative.add(stroke);
    plan.leftOut.push(stroke);
    plan.stats[DECORATIVE_STAT[type]] += 1;
  }
  plan.send = [...wanted].filter((s) => !decorative.has(s));

  // Nothing but what the waiting run already sent: the same request would buy the same lines.
  const same = plan.send.length === sent.size && plan.send.every((s) => sent.has(String(s.startTime)));
  if (!plan.send.length || same) return { ...plan, refusal: 'nothing' };
  return { ...plan, confirm: !!waiting && Array.isArray(waiting.editorBaseIds) };
}

/**
 * How many of a page's strokes the waiting run didn't send and wasn't told to leave out.
 * @param {Array} own  the sitting's strokes on the page
 * @param {object} waiting  its entry in pageTranscriptions
 * @param {Set<number>} leftOut  start times that run left out as decorative
 */
export function liveNotSent(own, waiting, leftOut = new Set()) {
  const sent = sentIds(waiting);
  return own.filter((s) => isUnlinked(s) && !sent.has(String(s.startTime)) && !leftOut.has(Number(s.startTime))).length;
}

/**
 * After a save the sitting is on disk too, and the feed would draw it a second time under the
 * window. Its card is left out only when the window shows every stroke of it; a sitting begun
 * before the app started keeps its card. Ask only while the window shows: once it hides, the card is back.
 * @param {{ strokes: Iterable<Object> }} session  a daySessions() sitting
 * @param {Set<number>} starts  liveSitting().starts
 */
export function isCoveredByLive(session, starts) {
  if (!session || !starts || !starts.size) return false;
  let any = false;
  for (const s of session.strokes) {
    if (!starts.has(Number(s.startTime))) return false;
    any = true;
  }
  return any;
}

/** A pause shorter than this still reads as writing (95 % of gaps on Josh's pages are under 1.8 s). */
export const WRITING_LINGER_MS = 3000;

/**
 * Whether the window shows, and what it says. It shows only while a pen is connected and writing
 * strokes dated today (Josh, 2026-12-15): nothing before the first stroke, nothing once the pen is gone.
 *   'hidden'   no pen, no ink yet, ink dated another day, or the sitting is over (20 minutes idle)
 *   'writing'  pen down, or lifted a moment ago
 *   'paused'   the sitting is still open
 * Hiding never loses anything: unsaved ink stays on the canvas, behind the header's "Unsaved".
 * @param {{ connected: boolean, lastInkAt?: number|null, lastSeenAt?: number|null, penDown?: boolean, now: number }} o
 *   lastInkAt: the last dot's own time (ms), so a pen whose clock is on another day shows nothing
 *   lastSeenAt: when it arrived by this computer's clock, which is what idle time is measured from: a
 *   pen clock some minutes off must not read as paused, or end the sitting, while it writes
 */
export function livePhase({ connected, lastInkAt = null, lastSeenAt = lastInkAt, penDown = false, now }) {
  if (!connected || lastInkAt == null || dayKey(lastInkAt) !== dayKey(now)) return 'hidden';
  const idle = now - (lastSeenAt ?? lastInkAt);
  if (penDown || idle < WRITING_LINGER_MS) return 'writing';
  return idle <= SESSION_GAP_MS ? 'paused' : 'hidden';
}

/**
 * The pill at the foot of the feed, only while ink is arriving somewhere you can't see. The feed
 * never scrolls itself to the window: you may be reading last week while you write.
 * @param {{ phase: string, windowInView: boolean, todayInRange: boolean }} o
 * @returns {null | { action: 'scroll' | 'today' }}
 */
export function livePill({ phase, windowInView, todayInRange }) {
  if (phase !== 'writing' || (windowInView && todayInRange)) return null;
  return { action: todayInRange ? 'scroll' : 'today' };
}
