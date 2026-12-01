/**
 * Canvas session operations — things that act on what is currently loaded,
 * rather than on what is stored.
 *
 * Lives here rather than in strokes.js because it has to touch the stores that
 * import strokes.js (selection, pending-changes, point-edit); putting it there
 * would be an import cycle.
 */
import { get } from 'svelte/store';
import { strokes, removeStrokesForPage, strokeIndicesForPage, clearStrokes } from './strokes.js';
import { adjustSelectionAfterDeletion, clearSelection } from './selection.js';
import {
  adjustDeletionsAfterRemoval, pendingChanges, hasPendingChanges, clearDeletedIndices
} from './pending-changes.js';
import { pointEditMode, exitPointEditMode } from './point-edit.js';
import { pageTranscriptions, clearPageTranscription, clearTranscription, settleUnsavedAfterDiscard } from './transcription.js';
import { forgetReset, forgetAllResets } from './transcript-reset.js';
import { removeContextInkForPage, clearContextInk } from './context-ink.js';
import { unsavedChanges, clearUnsavedChanges } from './storage.js';
import { confirmAction, confirmWhileUnchanged } from './confirm.js';
import { clearEditHistory } from './edit-history.js';
import { unloadLossParts } from '../lib/save-summary.js';
import { log } from './ui.js';
import { pageNameNow } from './book-aliases.js';

/**
 * What unloading this page would cost — unsaved work that only exists on the
 * canvas and would be gone.
 *
 * Read from `pendingChanges`, the same diff the save dialog and the page
 * label's `*` use, so the warning cannot disagree with them. Strokes moved
 * here from another volume (v4.0.0) are counted as moves, not as new strokes:
 * unloading drops the move (the source page keeps its copy).
 *
 * @param {string|number} book - book KEY ("388" or "388v2")
 * @param {string|number} page - NCode page number
 * @returns {{strokes: number, additions: number, edits: number, modifications: number,
 *            pressure: number, notText: number, deletions: number, retimes: number,
 *            moves: number, transcription: boolean, hasUnsaved: boolean}}
 */
export function describePageUnload(book, page) {
  const bookKey = String(book);
  const pageNum = Number(page);
  const indices = strokeIndicesForPage(bookKey, pageNum);
  const all = get(strokes);

  const changes = get(pendingChanges)?.get(`B${bookKey}/P${pageNum}`);
  const added = changes?.additions || [];
  const moves = added.filter((i) => all[i]?.movedFrom).length;
  const additions = added.length - moves;
  const edits = changes?.edits?.length || 0;
  const modifications = changes?.modifications?.length || 0;
  const pressure = changes?.pressure?.length || 0;
  const notText = changes?.notText?.length || 0;
  const deletions = changes?.deletions?.length || 0;
  const retimes = changes?.retimes?.length || 0;

  const transcription = [...get(pageTranscriptions).values()].some(
    t => String(t?.pageInfo?.book) === bookKey && Number(t?.pageInfo?.page) === pageNum
  );

  return {
    strokes: indices.length,
    additions,
    edits,
    modifications,
    pressure,
    notText,
    deletions,
    retimes,
    moves,
    transcription,
    hasUnsaved: additions > 0 || moves > 0 || edits > 0 || modifications > 0 || deletions > 0 || retimes > 0 || transcription
  };
}

/**
 * Remove a page from the canvas, asking first (in the app's own dialog) when it
 * holds work the canvas is the only copy of. The page list's ✕ and the On
 * canvas tab's ✕ both call this.
 * @returns {Promise<number>} how many strokes left the canvas (0 when kept)
 */
export async function confirmAndUnloadPage(book, page) {
  const state = describePageUnload(book, page);
  if (state.hasUnsaved) {
    const name = pageNameNow(String(book), Number(page));
    const lost = unloadLossParts(state);
    const ok = await confirmWhileUnchanged(() => get(strokes), (again) => confirmAction({
      title: 'Remove the page from the canvas?',
      message: `${again ? 'The canvas changed while you were asking. ' : ''}${name} has changes that aren't saved: ${lost.join(', ')}. `
        + 'Removing it from the canvas drops them. What is already saved in the data folder is untouched.',
      confirmLabel: 'Remove from canvas',
      cancelLabel: 'Keep'
    }));
    if (!ok) return 0;
  }
  return unloadPageFromCanvas(book, page);
}

/**
 * Close all pages: take everything off the canvas (v4.0.0, the page list's
 * menu; it was the title row's Clear). Asks when anything is unsaved, again if
 * ink arrives while asking. Saved pages are untouched.
 * @returns {Promise<boolean>} true when the canvas was emptied
 */
export async function closeAllPages() {
  if ((get(unsavedChanges) || get(hasPendingChanges)) && !(await confirmWhileUnchanged(() => get(strokes), (again) => confirmAction({
    title: 'Close all pages?',
    message: again
      ? 'New ink arrived while you were asking. The canvas has unsaved changes; closing its pages drops them. Saved pages are untouched.'
      : 'The canvas has unsaved changes. Closing its pages drops them. Saved pages are untouched.',
    confirmLabel: 'Close all pages',
    cancelLabel: 'Keep'
  })))) return false;
  clearStrokes();
  // Every store that holds positions into the strokes array, now empty: a
  // stale index would select (or delete) whatever lands there next.
  clearSelection();
  clearDeletedIndices();
  clearEditHistory();
  if (get(pointEditMode)) exitPointEditMode();
  // Context ink is drawn for pages on the canvas; with the canvas empty it
  // would be the only thing left, which the user can do nothing with.
  clearContextInk();
  // Pending transcriptions and resets belong to pages no longer loaded.
  clearTranscription();
  forgetAllResets();
  // Nothing left on the canvas → nothing to save.
  clearUnsavedChanges();
  log('Closed all pages (saved pages are untouched)', 'info');
  return true;
}

/**
 * Take one page off the canvas, leaving its PageDoc untouched.
 *
 * The whole job is keeping the index-keyed stores honest. `strokes` is an
 * array, and several stores hold positions into it, so removing from the middle
 * shifts everything after it:
 *   - `selectedIndices` — a stale index selects the wrong stroke.
 *   - `deletedIndices`  — a stale index DELETES the wrong stroke at next save.
 *   - `selectedPoints`  — keyed "strokeIndex:pointIndex"; there is no sensible
 *     shift for a mode the user is actively pointing at, so the mode exits.
 *
 * `pagePositions` / `pageScales` are keyed by page, not index, and are left in
 * place deliberately: re-importing the page should bring back where you put it.
 *
 * @param {string|number} book - book KEY
 * @param {string|number} page - NCode page number
 * @param {{silent?: boolean}} [options]
 * @returns {number} how many strokes left the canvas
 */
export function unloadPageFromCanvas(book, page, options = {}) {
  const bookKey = String(book);
  const pageNum = Number(page);

  const before = get(strokes).length;
  const removed = removeStrokesForPage(bookKey, pageNum);
  if (removed.length === 0) {
    if (!options.silent) log(`${pageNameNow(bookKey, pageNum)} is not on the canvas`, 'warning');
    return 0;
  }

  // Point-edit selections cannot survive a reindex, and the mode is only ever
  // entered deliberately — leaving it is clearer than silently repointing it.
  if (get(pointEditMode)) exitPointEditMode();

  adjustSelectionAfterDeletion(removed);
  adjustDeletionsAfterRemoval(removed);

  // Context ink belongs to the page it came from, not to the canvas. Leaving it
  // behind would draw a page made entirely of ghosts — ink you can see, can't
  // touch, and didn't ask for.
  removeContextInkForPage(bookKey, pageNum);

  // A pending transcription for a page that is no longer loaded has no strokes
  // to attach to; leaving it would list a phantom page in Transcripts → Review.
  let droppedRun = false;
  for (const [pageKey, entry] of get(pageTranscriptions)) {
    if (String(entry?.pageInfo?.book) === bookKey && Number(entry?.pageInfo?.page) === pageNum) {
      clearPageTranscription(pageKey);
      droppedRun = true;
    }
  }
  forgetReset(bookKey, pageNum);
  // If that run was the only unsaved thing, the dot goes with it (review fix: runs now light it).
  if (droppedRun) settleUnsavedAfterDiscard();

  if (!options.silent) {
    log(
      `Removed ${pageNameNow(bookKey, pageNum)} from the canvas — ${removed.length} stroke(s). ` +
      `Saved data is untouched.`,
      'info'
    );
  }

  // Sanity: the store should be exactly `removed.length` shorter.
  const after = get(strokes).length;
  if (after !== before - removed.length) {
    console.warn(
      `[canvas] unloadPageFromCanvas: expected ${before - removed.length} strokes, got ${after}`
    );
  }

  return removed.length;
}
