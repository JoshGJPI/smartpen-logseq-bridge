/**
 * Viewer Store — state for the right pane's four destinations
 *
 * The right pane shows the Library (`BookViewer`), the Timeline
 * (`TimelineFeed`) or the Editor (`StrokeCanvas`); every route between them
 * goes through `navigateTo()` / `openPageInLibrary()` here, the one place the
 * unsaved-transcript prompt is asked. This store owns the pane mode, the per-page "unsaved transcript edit"
 * dirty set (kept separate from the canvas's global `unsavedChanges` flag so
 * a transcript save never masks unsaved stroke changes), the
 * recently-viewed pages list (persisted to localStorage), and the Library's
 * session-only place: open page, reading order, grid filters.
 */
import { writable, derived, get } from 'svelte/store';
import {
  destinationOf, modesFor, planNavigation, isDestination, DISCARD_PROMPT, afterConfirm
} from '../lib/navigation.js';
import { liveInkRoute } from '../lib/live-ink.js';
import { confirmDiscard } from './confirm.js';
import { livePenWindow } from './settings.js';

/* ============================================================
 *  Pane mode
 * ============================================================ */

/**
 * 'editor' = live StrokeCanvas (capture/edit), 'book' = BookViewer.
 * The app opens on Book View's Timeline (see `bookViewMode`), not an empty canvas.
 */
export const viewerMode = writable('book');

export function setViewerMode(mode) {
  viewerMode.set(mode === 'book' || mode === 'sheets' ? mode : 'editor');
}

/* ============================================================
 *  Unsaved transcript-edit tracking (per page)
 * ============================================================ */

const dirtyPages = writable(new Set());

/** True when any open transcript pane has unsaved edits. */
export const viewerDirty = derived(dirtyPages, ($set) => $set.size > 0);

/**
 * The `${book}:${pageId}` keys with an unsaved transcript draft (read-only).
 * A task tick is refused on these pages (lib/viewer/task-state.js): the
 * draft's save would write the old state back.
 */
export const viewerDirtyPages = derived(dirtyPages, ($set) => $set);

/** True when that page has an unsaved transcript draft. */
export function isViewerPageDirty(book, pageId) {
  return get(dirtyPages).has(`${book}:${pageId}`);
}

/*
 * Pages with a transcript editor OPEN (Library Edit, the Pages tab's Edit
 * Transcription dialog), dirty or not (v3.18.0). Each holds the transcript it
 * opened with and would write it back over a change made meanwhile, so
 * Claude's edits (stores/mcp-edits.js) are refused on these pages. Counted, so
 * two editors on one page each release their own hold.
 */
const openEditors = new Map();

/** True while a transcript editor is open on that page. */
export function isTranscriptEditorOpen(book, pageId) {
  return (openEditors.get(`${book}:${pageId}`) || 0) > 0;
}

/**
 * A hold for one editor: `set(key, open)` as it opens, closes or changes page,
 * `release()` when it goes away. Keys are `${book}:${pageId}`.
 */
export function transcriptEditorHold() {
  let held = null;
  const drop = () => {
    if (held == null) return;
    const n = (openEditors.get(held) || 1) - 1;
    if (n > 0) openEditors.set(held, n);
    else openEditors.delete(held);
    held = null;
  };
  return {
    set(key, open) {
      const want = open && key ? String(key) : null;
      if (want === held) return;
      drop();
      if (want) {
        openEditors.set(want, (openEditors.get(want) || 0) + 1);
        held = want;
      }
    },
    release: drop,
  };
}

/** @param {string} key - `${book}:${page}` */
export function markViewerDirtyPage(key) {
  dirtyPages.update((s) => {
    const next = new Set(s);
    next.add(key);
    return next;
  });
}

/** @param {string} key - `${book}:${page}` */
export function clearViewerDirtyPage(key) {
  dirtyPages.update((s) => {
    if (!s.has(key)) return s;
    const next = new Set(s);
    next.delete(key);
    return next;
  });
}

export function clearAllViewerDirty() {
  dirtyPages.set(new Set());
}

/**
 * Bring ink into view when the pen starts writing or an offline import starts (lib/live-ink.js
 * `liveInkRoute`). Written on the Timeline, today's live ink shows there in its window and the pane
 * stays; anywhere else, and for every import, the Editor comes up. Unsaved transcript edits win:
 * switching would unmount them, so the pane stays put (the strokes are still captured either way).
 * @param {{ source?: 'live'|'import', isToday?: boolean }} [ink]  isToday: the stroke's own date
 * @returns {'switched' | 'blocked' | 'already' | 'window'}
 */
export function showEditorForLiveInk({ source = 'live', isToday = true } = {}) {
  const route = liveInkRoute({
    source, isToday, destination: get(destination), windowOn: get(livePenWindow), viewerDirty: get(viewerDirty)
  });
  if (route === 'stay') return 'already';
  if (route !== 'editor') return route;
  viewerMode.set('editor');
  return 'switched';
}

/* ============================================================
 *  Recently-viewed pages (localStorage-backed)
 * ============================================================ */

const RECENT_KEY = 'smartpen-viewer-recent';
const MAX_RECENT = 8;

function loadRecent() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistRecent(list) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* ignore quota / unavailable storage */
  }
}

/** @type {import('svelte/store').Writable<Array<{book:number,pageId:string,viewedAt:number}>>} */
export const recentViews = writable(loadRecent());

export function recordRecentView(book, pageId) {
  recentViews.update((list) => {
    const next = [
      { book, pageId, viewedAt: Date.now() },
      ...list.filter((r) => !(r.book === book && r.pageId === pageId)),
    ].slice(0, MAX_RECENT);
    persistRecent(next);
    return next;
  });
}

/* ============================================================
 *  Open page
 *  Session-only: the Library reopens the page(s) you were viewing when you
 *  come back from the Timeline or the Editor, but each launch starts on the
 *  Library home (v3.2.0; it used to be restored from localStorage).
 * ============================================================ */

// The key earlier versions persisted the open page under. Dropped once, so a
// stale value never lingers in the profile.
try {
  localStorage.removeItem('smartpen-viewer-selection');
} catch {
  /* ignore */
}

/** @type {import('svelte/store').Writable<{book:string,pageId:string}|null>} */
export const viewerSelection = writable(null);

export function setViewerSelection(book, pageId) {
  viewerSelection.set({ book, pageId: String(pageId) });
}

export function clearViewerSelection() {
  viewerSelection.set(null);
}

/* ============================================================
 *  Reading order (v3.2.0)
 *  A page opened from a tag's pages, Untagged, or a grid with a tag filter
 *  brings that grid's pages along (lib/viewer/reading-order.js buildSequence),
 *  and the reader starts in Tag order: ←/→ walk those pages, notebook then
 *  page. Book order walks the open page's notebook. Session-only.
 * ============================================================ */

/** @type {import('svelte/store').Writable<import('../lib/viewer/reading-order.js').ReadingSequence|null>} */
export const readerSequence = writable(null);

/** 'book' | 'tag'. Only means anything while there is a sequence. */
export const readerOrder = writable('book');

/** A new sequence (or none) from the page grid a page was opened from. */
export function setReaderSequence(sequence) {
  readerSequence.set(sequence || null);
  readerOrder.set(sequence ? 'tag' : 'book');
}

export function setReaderOrder(order) {
  readerOrder.set(order === 'tag' && get(readerSequence) ? 'tag' : 'book');
}

/**
 * Each page grid's tag filter, keyed by grid ('nb:<book>', 'tag:<tag>',
 * 'untagged'), so going back from the reader finds the grid as you left it.
 * Session-only, like the grids' select mode is not.
 * @type {import('svelte/store').Writable<Record<string, {chosen: string[], mode: 'any'|'all'}>>}
 */
export const gridFilters = writable({});

export function setGridFilter(key, { chosen = [], mode = 'any' } = {}) {
  gridFilters.update((m) => {
    const next = { ...m };
    if (chosen.length) next[key] = { chosen: [...chosen], mode };
    else delete next[key];
    return next;
  });
}

/* ============================================================
 *  Timeline feed (v2.9)
 *  Book View's second mode: the Dates tab's range as one scrolling column of
 *  ink, card per sitting. The app always opens on the Timeline; feed order is a
 *  per-viewer convenience, so it persists to localStorage. The in-view day and
 *  jump requests are session-only.
 * ============================================================ */

const FEED_ORDER_KEY = 'smartpen-feed-order';

function loadChoice(key, allowed, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return allowed.includes(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

function persistChoice(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/** 'books' = the page grid / spread, 'timeline' = the date feed. */
export const bookViewMode = writable('timeline');

export function setBookViewMode(mode) {
  bookViewMode.set(mode === 'books' ? 'books' : 'timeline');
}

/** Feed order. Newest first by default — the day you just wrote is on top. */
export const feedOrder = writable(loadChoice(FEED_ORDER_KEY, ['newest', 'oldest'], 'newest'));

export function setFeedOrder(order) {
  const next = order === 'oldest' ? 'oldest' : 'newest';
  persistChoice(FEED_ORDER_KEY, next);
  feedOrder.set(next);
}

/**
 * Book View's hover highlight: hovering ink shows its sitting in ink, the rest
 * of the page grey, with the sitting's date and time. On unless switched off.
 */
const SITTING_HOVER_KEY = 'smartpen-sitting-hover';

export const sittingHoverEnabled = writable(loadChoice(SITTING_HOVER_KEY, ['on', 'off'], 'on') === 'on');

export function toggleSittingHover() {
  sittingHoverEnabled.update((on) => {
    persistChoice(SITTING_HOVER_KEY, on ? 'off' : 'on');
    return !on;
  });
}

/* ============================================================
 *  Navigation spine (reading-first package C)
 *  Library | Timeline | Editor | Sheets, mapped onto viewerMode + bookViewMode
 *  (lib/navigation.js). Every route between them goes through navigateTo, so
 *  the unsaved-transcript prompt is asked in one place.
 * ============================================================ */

/** 'library' | 'timeline' | 'editor' */
export const destination = derived(
  [viewerMode, bookViewMode],
  ([$viewerMode, $bookViewMode]) => destinationOf($viewerMode, $bookViewMode)
);

/** The in-app Keep editing / Discard edits confirm (V4-02); tests inject a synchronous one. */
const windowConfirm = (message) => confirmDiscard(message);

/**
 * Go to a destination, asking first when that would drop transcript edits.
 * @param {'library'|'timeline'|'editor'} dest
 * @param {{confirm?: (message: string) => boolean|Promise<boolean>}} [opts] - injectable for tests
 * @returns {R|Promise<R>} R = 'same'|'cancelled'|'navigated'|'invalid'; a Promise while the in-app
 *   confirm is asked (afterConfirm), so callers that read it `await` it
 */
export function navigateTo(dest, { confirm = windowConfirm } = {}) {
  if (!isDestination(dest)) return 'invalid';
  const plan = planNavigation({ from: get(destination), to: dest, viewerDirty: get(viewerDirty) });
  if (plan === 'same') return 'same';
  if (plan === 'confirm') {
    return afterConfirm(confirm(DISCARD_PROMPT), () => {
      clearAllViewerDirty();
      return applyDestination(dest);
    });
  }
  return applyDestination(dest);
}

function applyDestination(dest) {
  const modes = modesFor(dest);
  if (modes.bookViewMode) bookViewMode.set(modes.bookViewMode);
  viewerMode.set(modes.viewerMode);
  return 'navigated';
}

/**
 * Open one page in the Library (feed card, search result, contents list).
 * Changing the open page unmounts its transcript editor even when the Library
 * is already showing, so the same prompt applies; re-opening the page that is
 * already open does not ask.
 * @returns {'cancelled'|'opened'}
 */
export function openPageInLibrary(book, pageId, { confirm = windowConfirm } = {}) {
  const sel = get(viewerSelection);
  const samePage = sel && String(sel.book) === String(book) && sel.pageId === String(pageId);
  if (!samePage && get(viewerDirty)) {
    return afterConfirm(confirm(DISCARD_PROMPT), () => {
      clearAllViewerDirty();
      return openPageNow(book, pageId, confirm);
    });
  }
  return openPageNow(book, pageId, confirm);
}

function openPageNow(book, pageId, confirm) {
  // Opened from outside a page grid (search, contents, a feed card), so it
  // reads in its notebook's order.
  setReaderSequence(null);
  setViewerSelection(book, pageId);
  recordRecentView(book, String(pageId));
  // Dirty was settled above, so this never asks again.
  navigateTo('library', { confirm });
  return 'opened';
}

/** True when the right pane is actually showing the feed. */
export const feedVisible = derived(
  [viewerMode, bookViewMode],
  ([$viewerMode, $bookViewMode]) => $viewerMode === 'book' && $bookViewMode === 'timeline'
);

/** The day key at the top of the feed's viewport (scroll-spy), or null. */
export const feedDayInView = writable(null);

/**
 * Ask the feed to scroll to a day. A counter rather than the bare day key, so
 * asking for the day that is already requested scrolls again (the same pattern
 * as `panelSearchFocus`).
 */
export const feedJumpRequest = writable({ day: null, n: 0 });

export function requestFeedJump(day) {
  feedJumpRequest.update((r) => ({ day, n: r.n + 1 }));
}

/* ============================================================
 *  Library home + global search (reading-first package E)
 *  Session-only: none of these is persisted.
 * ============================================================ */

/**
 * The notebook whose page grid the Library shows when no page is open, or
 * null for the home (notebook cards). A book key: a volume is its own notebook.
 */
export const libraryNotebook = writable(null);

/**
 * A Library page list that is not one notebook (v3.1.0 page tags), shown when
 * no page is open and `libraryNotebook` is null:
 *   { kind: 'tag', tag }      that tag's pages, across notebooks
 *   { kind: 'untagged' }      pages with no tag
 *   { kind: 'suggestions' }   the suggested-project-number queue
 *   { kind: 'tags' }          the tag manager (v3.2.0; was a Settings dialog)
 *   { kind: 'tasks' }         every task line (v3.4.0)
 * null = the home. Session-only.
 */
export const libraryView = writable(null);

/** A notebook's page grid, or the home for null. Leaves any tag view. */
export function showLibraryGrid(book) {
  libraryView.set(null);
  libraryNotebook.set(book == null ? null : String(book));
}

/**
 * Show one notebook's page grid in the Library (a card, a Notebook search
 * result). Leaving an open page with unsaved transcript edits asks first.
 * @returns {'cancelled'|'opened'}
 */
export function openNotebookInLibrary(book, { confirm = windowConfirm } = {}) {
  const go = () => {
    clearViewerSelection();
    showLibraryGrid(book);
    navigateTo('library', { confirm });
    return 'opened';
  };
  if (get(viewerSelection) && get(viewerDirty)) {
    return afterConfirm(confirm(DISCARD_PROMPT), () => {
      clearAllViewerDirty();
      return go();
    });
  }
  return go();
}

/**
 * Show a tag's pages, the Untagged pages, the suggestions queue or the tag
 * manager in the Library (a tag card, a Tags search result, the home's
 * buttons). Asks first like a notebook.
 * @param {{kind: 'tag', tag: string}|{kind: 'untagged'}|{kind: 'suggestions'}|{kind: 'tags'}} view
 * @returns {'cancelled'|'opened'}
 */
export function openLibraryView(view, { confirm = windowConfirm } = {}) {
  const go = () => {
    clearViewerSelection();
    libraryNotebook.set(null);
    libraryView.set(view || null);
    navigateTo('library', { confirm });
    return 'opened';
  };
  if (get(viewerSelection) && get(viewerDirty)) {
    return afterConfirm(confirm(DISCARD_PROMPT), () => {
      clearAllViewerDirty();
      return go();
    });
  }
  return go();
}

/** True while a Library transcript is in edit mode (Ctrl K stays out of it). */
export const transcriptEditing = writable(false);

/**
 * Page ids the reader is showing in the open book: one, or both pages of a
 * spread. The contents list highlights them all.
 */
export const readerPages = writable([]);

/**
 * The reader's keys (v4.0.0, V4-24), from BookViewer to the parts that act:
 * `goToPageFocus` counts G presses (SpreadToolbar focuses its Go to page box);
 * `readerEditRequest` is `{ book, pageId }` for E or the Transcript ⋯ menu's
 * Edit lines…, taken (set back to null) by that page's TranscriptPane, which
 * may mount after the request (Ink mode switches to Ink + text first). A request
 * is good for READER_EDIT_TTL_MS and only while its page is shown (v4.0.0 review
 * fix: a page that failed to load left it armed for the next time it opened).
 */
export const READER_EDIT_TTL_MS = 3000;
export const goToPageFocus = writable(0);
export const readerEditRequest = writable(null);

export function requestReaderEdit(book, pageId) {
  readerEditRequest.set({ book: String(book), pageId: String(pageId), at: Date.now() });
}

/** Is this edit request for that page and still fresh? */
export function readerEditFor(req, book, pageId, now = Date.now()) {
  return !!req && req.book === String(book) && req.pageId === String(pageId)
    && !(Number.isFinite(req.at) && now - req.at > READER_EDIT_TTL_MS);
}

/** Drop a request whose page is no longer shown (the reader turned or closed the page). */
export function dropStaleReaderEdit(shown) {
  const req = get(readerEditRequest);
  if (!req) return;
  const keys = (shown || []).filter(Boolean).map((p) => `${p.book}/${p.pageId}`);
  if (!keys.includes(`${req.book}/${req.pageId}`)) readerEditRequest.set(null);
}

/**
 * A search hit the reader should point at: { book, pageId, tokens, n }. The
 * open page lights the matching line only where its links are trustworthy
 * (ink-text.js); `n` changes on every request, so re-opening the same hit
 * shows it again.
 */
export const readerFocus = writable(null);

export function focusReaderLine(book, pageId, tokens) {
  readerFocus.update((f) => ({ book: String(book), pageId: String(pageId), tokens: [...(tokens || [])], n: (f ? f.n : 0) + 1 }));
}

/**
 * Point the reader at one transcript line by id (a task's page link, v3.4.0).
 * Unlike a search hit the line is known, so it is marked on any page; its ink
 * lights only where the page's links are trusted. `showText` asks the reader
 * to show the transcript when it is on Strokes.
 */
export function focusReaderLineId(book, pageId, lineId) {
  readerFocus.update((f) => ({
    book: String(book), pageId: String(pageId), tokens: [], lineId: String(lineId), showText: true, n: (f ? f.n : 0) + 1
  }));
}

/**
 * The last task state written outside the reader's own save path (a tick in
 * the Tasks view or the reader, v3.4.0): `{ book, pageId, lineId, state, n }`.
 * A reader showing that page patches its doc from it, so the open transcript
 * follows without a reload.
 */
export const lastTaskWrite = writable(null);

export function noteTaskWritten(book, pageId, lineId, state) {
  lastTaskWrite.update((w) => ({
    book: String(book), pageId: String(pageId), lineId: String(lineId), state, n: (w ? w.n : 0) + 1
  }));
}

/**
 * Pages written from outside the reader (an Editor save, Claude's edits):
 * `{ keys: Set<'${book}:${pageId}'>, n }`, set by refreshAfterSave() after it
 * drops their cached copies. A reader showing one of them reads it again, so
 * its transcript and ink follow without a Rescan or a page turn (v3.18.0).
 */
export const lastPageWrite = writable(null);

export function notePagesWritten(pages) {
  const keys = new Set((pages || []).filter(Boolean).map((p) => `${p.book}:${p.pageId ?? p.page}`));
  if (!keys.size) return;
  lastPageWrite.update((w) => ({ keys, n: (w ? w.n : 0) + 1 }));
}

export function clearReaderFocus() {
  readerFocus.set(null);
}
