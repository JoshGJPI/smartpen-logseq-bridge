/**
 * View history store — the header's Back / Forward (v3.13.0).
 *
 * It watches the navigation stores (destination, libraryNotebook, libraryView,
 * viewerSelection, openSheetId) instead of hooking every route, so whatever moves the pane
 * (a tab, a tile, a crumb, search, a task link, Escape) is recorded. Changes
 * made together in one handler (openLibraryView sets four stores) settle into
 * one entry: the record is taken in a microtask, after the handler is done.
 *
 * Back / Forward put the entry's stores back directly, with the same unsaved
 * transcript prompt as every other route (DISCARD_PROMPT): leaving a page with a
 * draft asks first, and a No leaves the history where it was. A page turn in
 * the reader calls `replaceNextView()` first, so it replaces the current entry.
 * Pure rules: lib/view-history.js. Session-only.
 *
 * The Timeline's place (v4.0.0, V4-25): a Timeline entry carries `place` (the range, the day in
 * view, the card opened; stores/timeline.js timelinePlace). The feed updates it as it scrolls and
 * just before Open page, and the current Timeline entry takes it at once (not in the microtask, which
 * would run after Open page has moved on), so Back returns to that day and outlines that card.
 */

import { writable, derived, get } from 'svelte/store';
import {
  destination, viewerMode, bookViewMode, libraryNotebook, libraryView, viewerSelection,
  readerSequence, readerOrder, viewerDirty, clearAllViewerDirty
} from './viewer.js';
import { DISCARD_PROMPT, modesFor, afterConfirm } from '$lib/navigation.js';
import { confirmDiscard } from './confirm.js';
import { openSheetId } from './sheets.js';
import { timelinePlace, restoreTimelinePlace } from './timeline.js';
import {
  emptyHistory, recordView, refreshCurrent, stepTarget, stepped, canStep, viewKey
} from '$lib/view-history.js';

export const viewHistory = writable(emptyHistory());
export const canGoBack = derived(viewHistory, (h) => canStep(h, 'back'));
export const canGoForward = derived(viewHistory, (h) => canStep(h, 'forward'));
/** The entries one step away (tooltips), or null. */
export const backTarget = derived(viewHistory, (h) => stepTarget(h, 'back'));
export const forwardTarget = derived(viewHistory, (h) => stepTarget(h, 'forward'));

let pending = false;
let applying = false;
let replaceNext = false;
let unsubscribers = [];

/** Where the pane is now. */
export function currentView() {
  const sel = get(viewerSelection);
  return {
    dest: get(destination),
    notebook: get(libraryNotebook),
    view: get(libraryView),
    selection: sel ? { book: String(sel.book), pageId: String(sel.pageId) } : null,
    sequence: get(readerSequence),
    order: get(readerOrder),
    ...(get(destination) === 'timeline' ? { place: get(timelinePlace) } : {}),
    ...(get(destination) === 'sheets' ? { sheet: get(openSheetId) } : {})
  };
}

/** The current entry takes the Timeline's place now, while it is the Timeline that is showing. */
function notePlace(place) {
  if (get(destination) !== 'timeline') return;
  viewHistory.update((h) => {
    const cur = h.entries[h.index];
    return cur && cur.dest === 'timeline' ? refreshCurrent(h, { ...cur, place }) : h;
  });
}

function flush() {
  if (!pending) return;
  pending = false;
  const now = currentView();
  if (applying) {
    applying = false;
    viewHistory.update((h) => refreshCurrent(h, now));
    return;
  }
  const replace = replaceNext;
  replaceNext = false;
  viewHistory.update((h) => recordView(h, now, { replace }));
}

function schedule() {
  if (pending) return;
  pending = true;
  queueMicrotask(flush);
}

/** The next recorded view replaces the current one (a page turn). */
export function replaceNextView() {
  replaceNext = true;
}

/**
 * A copy of the current view as a new entry, made just BEFORE a jump that stays on the same view
 * (v4.5.0: a date mark's day opened from the Timeline). The jump then writes its place into the
 * copy (notePlace), and Back returns to the entry left behind, with the range and day it had.
 */
export function pushCurrentView() {
  viewHistory.update((h) => recordView(h, currentView(), { push: true }));
}

/** Start recording (App onMount). Idempotent; returns a stop function. */
export function startViewHistory() {
  if (unsubscribers.length) return stopViewHistory;
  // Each subscribe calls back at once; the microtask records the start view.
  unsubscribers = [destination, libraryNotebook, libraryView, viewerSelection, openSheetId].map((s) => s.subscribe(schedule));
  unsubscribers.push(timelinePlace.subscribe(notePlace));
  return stopViewHistory;
}

export function stopViewHistory() {
  unsubscribers.forEach((u) => u());
  unsubscribers = [];
}

/** Forget the history (tests, a data-folder change). */
export function clearViewHistory() {
  viewHistory.set(emptyHistory());
  replaceNext = false;
}

/** The in-app Keep editing / Discard edits confirm (V4-02); tests inject a synchronous one. */
const windowConfirm = (message) => confirmDiscard(message);

/** True when restoring `entry` would drop an unsaved Library draft. */
function dropsDraft(entry) {
  const sel = get(viewerSelection);
  const staysOnPage = entry.dest === 'library' && entry.selection && sel
    && String(sel.book) === entry.selection.book && String(sel.pageId) === entry.selection.pageId;
  return get(viewerDirty) && !staysOnPage;
}

/** Put an entry's stores back (the draft question is settled by the caller). */
function restore(entry) {
  applying = true;
  if (entry.dest === 'library') {
    libraryNotebook.set(entry.notebook ?? null);
    libraryView.set(entry.view ?? null);
    viewerSelection.set(entry.selection ? { ...entry.selection } : null);
    readerSequence.set(entry.sequence ?? null);
    readerOrder.set(entry.sequence && entry.order === 'tag' ? 'tag' : 'book');
  }
  if (entry.dest === 'timeline' && entry.place) restoreTimelinePlace(entry.place);
  if (entry.dest === 'sheets') openSheetId.set(entry.sheet ?? null);
  const modes = modesFor(entry.dest);
  if (modes.bookViewMode) bookViewMode.set(modes.bookViewMode);
  viewerMode.set(modes.viewerMode);
  schedule();
}

/** Step the history and restore its entry; 'none' when there is nowhere to go. */
function stepNow(dir) {
  const h = get(viewHistory);
  if (!stepTarget(h, dir)) return 'none';
  // Settle a change still waiting for its microtask, so it isn't lost.
  if (pending && viewKey(currentView()) !== viewKey(h.entries[h.index])) flush();
  const h2 = get(viewHistory);
  const t2 = stepTarget(h2, dir);
  if (!t2) return 'none';
  viewHistory.set(stepped(h2, dir));
  restore(t2);
  return 'moved';
}

/**
 * One step 'back' or 'forward'.
 * @returns {R|Promise<R>} R = 'moved'|'none'|'cancelled' (a Promise while the in-app confirm is asked)
 */
export function stepView(dir, { confirm = windowConfirm } = {}) {
  const h = get(viewHistory);
  if (pending && stepTarget(h, dir) && viewKey(currentView()) !== viewKey(h.entries[h.index])) flush();
  const target = stepTarget(get(viewHistory), dir);
  if (!target) return 'none';
  if (dropsDraft(target)) {
    // History is only stepped once the answer is yes, so Keep editing leaves it as it was.
    return afterConfirm(confirm(DISCARD_PROMPT), () => {
      clearAllViewerDirty();
      return stepNow(dir);
    });
  }
  return stepNow(dir);
}

export const goBack = (opts) => stepView('back', opts);
export const goForward = (opts) => stepView('forward', opts);
