/**
 * focus-mode: the rules of the Library reader's focus mode (docs/style-refresh/FIELD-BOOK-SPEC.md, slice 4). Pure:
 * no DOM, no stores. BookViewer runs them, stores/focus-mode.js holds the state.
 *
 * Focus mode is the reader with everything around its pages taken away: the same page components, the same spread and
 * page-turn rules (page-reader.js), in a window-filling layout. What can be added beside the pages ("parts"): Pages
 * (thumbnails), Transcript, Details. One page is an option. The choice is kept on this computer; being IN focus mode
 * is not, so the app never starts in it.
 *
 * Tested in `src/lib/__tests__/focus-mode.test.js`.
 */
import { isTypingTarget } from '../left-panel.js';
import { NOMINAL_FRAME } from '../page-orientation.js';
import { isSearchShortcut } from '../global-search.js';

export const FOCUS_PARTS_KEY = 'smartpen-focus-parts';
/** The parts, in the bar's order, with their keys. */
export const FOCUS_PARTS = Object.freeze([
  { id: 'pages', label: 'Pages', key: 'P', title: 'Show the other pages of the notebook' },
  { id: 'text', label: 'Transcript', key: 'T', title: 'Show the transcript beside the pages' },
  { id: 'details', label: 'Details', key: 'I', title: 'Show dates, project, people, tags and page actions' },
  { id: 'single', label: 'One page', key: '1', title: 'Show one page at a time' }
]);
export const DEFAULT_FOCUS_PARTS = Object.freeze({ pages: false, text: false, details: false, single: false });

/** A stored choice, whatever it is, as the four switches (anything but `true` is off). */
export function parseFocusParts(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return Object.fromEntries(Object.keys(DEFAULT_FOCUS_PARTS).map((k) => [k, src[k] === true]));
}

/** What the reader shows in focus mode: the ink always, the transcript when it is on. */
export function focusView(parts) {
  return { contentMode: parts && parts.text ? 'inktext' : 'strokes', spread: !(parts && parts.single) };
}

/**
 * Would going to this view unmount the transcript editor that is open (and so lose its draft)? The Ink view has no
 * transcript pane, and one page has no right-hand one; anything else keeps the pane, its draft and its hold.
 * @param {{ editingSide: 'left'|'right'|null, toMode: string, toSpread: boolean }} s
 */
export function viewChangeDropsEdit({ editingSide, toMode, toSpread }) {
  if (!editingSide) return false;
  return toMode === 'strokes' || (editingSide === 'right' && !toSpread);
}

/**
 * The focus-mode key pressed, or null. F opens focus mode from the reader and leaves it again; P, T, I and 1 work only
 * in it. Like the reader's other letters: never while typing, mid-IME, handled already, with Ctrl / Alt / Meta, under
 * an open menu, or while a transcript is edited. A held key counts once. The modal check is the caller's.
 * @param {KeyboardEvent} e
 * @param {{ focus?: boolean, editing?: boolean, menuOpen?: boolean }} [state]
 * @returns {'enter'|'leave'|'pages'|'text'|'details'|'single'|null}
 */
export function focusKey(e, { focus = false, editing = false, menuOpen = false } = {}) {
  if (!e || typeof e.key !== 'string' || editing || menuOpen) return null;
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return null;
  if (e.isComposing || e.defaultPrevented || isTypingTarget(e.target)) return null;
  const k = e.key.toUpperCase();
  if (k === 'F') return focus ? 'leave' : 'enter';
  if (!focus) return null;
  const part = FOCUS_PARTS.find((p) => p.key === k);
  return part ? part.id : null;
}

/**
 * What Escape does in focus mode, one thing a press: an open menu, dialog or box, and a field being typed in, keep it
 * (null); then the marked line is cleared; then focus mode closes.
 * @param {KeyboardEvent} e
 * @param {{ menuOpen?: boolean, marking?: boolean, marked?: boolean }} state  `marking`: Mark sketch is on;
 *        `marked`: a search hit's or task's line is marked on a page shown
 * @returns {'clear-mark'|'leave'|null}
 */
export function focusEscape(e, { menuOpen = false, marking = false, marked = false } = {}) {
  if (!e || e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return null;
  if (menuOpen || marking || isTypingTarget(e.target)) return null;
  return marked ? 'clear-mark' : 'leave';
}

/**
 * Keys whose field or panel is hidden in focus mode: Ctrl K (the header's search) and Ctrl Shift F (the Search tab).
 * Focus mode closes first, then the key goes on to its owner.
 * @param {KeyboardEvent} e
 */
export function focusGivesWay(e, { editing = false } = {}) {
  if (isSearchShortcut(e, { editing })) return true;
  return !!e && !editing && !e.defaultPrevented && !e.isComposing && !!(e.ctrlKey || e.metaKey) && !!e.shiftKey && !e.altKey
    && typeof e.key === 'string' && e.key.toLowerCase() === 'f' && !isTypingTarget(e.target);
}

/**
 * The thumbnails by twos, as the page turns would pair them: the open page starts a pair (the spread is the open page
 * plus the next record, not odd / even), so a notebook read from its second page begins with a lone first page.
 * @param {number} total  pages in the reading order
 * @param {number} index  the open (left) page's index
 * @param {boolean} spread  false = one page each
 * @returns {Array<number[]>} groups of one or two indices
 */
export function focusGroups(total, index, spread) {
  const out = [];
  if (!(total > 0)) return out;
  if (!spread) return Array.from({ length: total }, (_, i) => [i]);
  let i = 0;
  if (index > 0 && index % 2 === 1) { out.push([0]); i = 1; }
  for (; i < total; i += 2) out.push(i + 1 < total ? [i, i + 1] : [i]);
  return out;
}

/** Ink this close to the sheet's edge still gets some paper around it. Ncode units. */
const SHEET_PAD = 2;

/**
 * The sheet a page without a printed background is drawn on: the standard page, grown where the ink runs past it
 * (the Timeline's rule). Never the ink's own box: two pages side by side would be drawn at different sizes.
 * @param {{minX:number,minY:number,maxX:number,maxY:number}|null} ink  null for a page with no strokes
 */
export function sheetBounds(ink) {
  const f = NOMINAL_FRAME;
  const b = { minX: f.x0, minY: f.y0, maxX: f.x1, maxY: f.y1 };
  if (!ink || ![ink.minX, ink.minY, ink.maxX, ink.maxY].every(Number.isFinite)) return b;
  return {
    minX: Math.min(b.minX, ink.minX - (ink.minX < b.minX ? SHEET_PAD : 0)),
    minY: Math.min(b.minY, ink.minY - (ink.minY < b.minY ? SHEET_PAD : 0)),
    maxX: Math.max(b.maxX, ink.maxX + SHEET_PAD),
    maxY: Math.max(b.maxY, ink.maxY + SHEET_PAD)
  };
}

const NOMINAL_SIZE = { w: NOMINAL_FRAME.x1 - NOMINAL_FRAME.x0, h: NOMINAL_FRAME.y1 - NOMINAL_FRAME.y0 };
const sized = (s) => !!s && s.w > 0 && s.h > 0;

/**
 * The pages' sizes in pixels: one scale for both, as large as fits the room with nothing to scroll.
 * @param {{ width: number, height: number }} room
 * @param {{w:number,h:number}|null} a  the left (or only) page's size in its own units, turned; null = not read yet
 * @param {{w:number,h:number}|null} b  the right page's; null = not read yet, or blank past the end
 * @param {boolean} spread
 * @returns {{ a: {w:number,h:number}, b: {w:number,h:number}|null }|null}  null until there is room to measure
 */
export function focusSheets(room, a, b, spread) {
  if (!room || !(room.width > 0) || !(room.height > 0)) return null;
  const left = sized(a) ? a : sized(b) ? b : NOMINAL_SIZE;
  const right = spread ? (sized(b) ? b : left) : null;
  const scale = Math.min((room.width - (right ? 1 : 0)) / (left.w + (right ? right.w : 0)), room.height / Math.max(left.h, right ? right.h : 0));
  const px = (s) => ({ w: Math.max(1, Math.floor(s.w * scale)), h: Math.max(1, Math.floor(s.h * scale)) });
  return { a: px(left), b: right ? px(right) : null };
}
