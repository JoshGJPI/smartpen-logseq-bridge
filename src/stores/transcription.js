/**
 * Transcription Store - Manages transcription results from MyScript
 * Supports per-page transcriptions for multi-page/book scenarios
 */
import { writable, derived, get } from 'svelte/store';
import { batchOriginY } from '$lib/myscript-api.js';
import { isPageReset, resetPages } from './transcript-reset.js';
import { compareBookKeys } from '$lib/volumes.js';
import { markUnsavedChanges, clearUnsavedChanges } from './storage.js';
import { hasPendingChanges } from './pending-changes.js';

// Per-page transcription results: Map<pageKey, transcriptionResult>
export const pageTranscriptions = writable(new Map());

// Is transcription in progress?
export const isTranscribing = writable(false);

// Derived: List of page transcriptions as array for easier iteration
export const pageTranscriptionsArray = derived(
  pageTranscriptions,
  $pt => {
    const arr = [];
    $pt.forEach((transcription, pageKey) => {
      arr.push({ pageKey, ...transcription });
    });
    // Book key order (NCode book, then volume), then page. `a - b` on book
    // keys is NaN for a volume key ("388v2"), which left the order undefined.
    arr.sort((a, b) =>
      compareBookKeys(a.pageInfo.book, b.pageInfo.book) || (a.pageInfo.page - b.pageInfo.page));
    return arr;
  }
);

// Derived: Count of pages with transcriptions
export const pageTranscriptionCount = derived(
  pageTranscriptions,
  $pt => $pt.size
);

// Derived: Has any transcription data
export const hasPageTranscriptions = derived(
  pageTranscriptions,
  $pt => $pt.size > 0
);

/**
 * Set transcription for a specific page
 * @param {string} pageKey - Page identifier (e.g., "S0/O0/B1/P1")
 * @param {Object} transcription - Transcription result from MyScript
 * @param {Object} pageInfo - Page metadata { section, owner, book, page }
 * @param {number} strokeCount - Number of strokes in this page
 * @param {Array} transcribedStrokes - CRITICAL: The actual strokes that were sent to MyScript
 */
export function setPageTranscription(pageKey, transcription, pageInfo, strokeCount, transcribedStrokes = null) {
  // CRITICAL: Extract stroke IDs from the strokes that were actually transcribed
  // This enables us to assign blockUuid ONLY to these strokes, not all strokes on the page
  const transcribedStrokeIds = transcribedStrokes
    ? transcribedStrokes.map(s => String(s.startTime))
    : null;

  // Where this batch's millimetre coordinates are anchored in Ncode. Every
  // y-value MyScript returns is measured from it, and it is knowable exactly
  // only here, with the strokes that were sent still in hand — recovering it
  // afterwards means guessing from whichever of them still exist.
  const origin = transcribedStrokes ? batchOriginY(transcribedStrokes) : Infinity;
  const originNcodeY = Number.isFinite(origin) ? origin : null;

  pageTranscriptions.update(pt => {
    const newMap = new Map(pt);
    // A page reset for re-transcription (stores/transcript-reset.js): this run
    // replaces its saved transcript on save instead of being appended to it.
    const replace = (pageInfo && isPageReset(pageInfo.book, pageInfo.page)) || pt.get(pageKey)?.replace === true;
    newMap.set(pageKey, {
      ...transcription,
      ...(replace ? { replace: true } : {}),
      pageInfo,
      strokeCount,
      transcribedStrokeIds, // NEW: Track which strokes were actually transcribed
      originNcodeY,         // Ncode anchor for this batch's yBounds
      timestamp: Date.now()
    });
    return newMap;
  });
  // A MyScript run waiting for Save is unsaved work (v4.0.0 review fix: it never lit the dot, so an
  // undo could clear the dot over it and a close wouldn't ask).
  markUnsavedChanges();
}

/**
 * Clear every page's transcription
 */
export function clearTranscription() {
  pageTranscriptions.set(new Map());
}

/**
 * Clear transcription for a specific page
 * @param {string} pageKey - Page identifier
 */
export function clearPageTranscription(pageKey) {
  pageTranscriptions.update(pt => {
    const newMap = new Map(pt);
    newMap.delete(pageKey);
    return newMap;
  });
}

/**
 * Throw away a page's pending transcription (Review's ✕, unloading its page), then clear the amber dot
 * if nothing unsaved is left: no other pending transcription, no re-transcribe reset, and no stroke
 * change against the disk (`hasPendingChanges`, which counts a page whose disk state isn't read yet as
 * changed, so it errs towards keeping the dot). A save uses clearPageTranscription(), not this.
 * @param {string} pageKey
 */
export function discardPageTranscription(pageKey) {
  clearPageTranscription(pageKey);
  settleUnsavedAfterDiscard();
}

/** Clear the amber dot when nothing unsaved is left (see discardPageTranscription). @returns {boolean} cleared */
export function settleUnsavedAfterDiscard() {
  if (get(pageTranscriptions).size > 0 || get(resetPages).size > 0 || get(hasPendingChanges)) return false;
  clearUnsavedChanges();
  return true;
}

/**
 * Set transcribing state
 * @param {boolean} transcribing 
 */
export function setIsTranscribing(transcribing) {
  isTranscribing.set(transcribing);
}

/**
 * Update transcription lines for a specific page
 * Used when editing structure in TranscriptionEditorModal
 * @param {string} pageKey - Page identifier
 * @param {Array} updatedLines - New lines array
 * @param {{editorBaseIds: string[], mergedBlockPairs?: Array, deletedLineIds?: string[],
 *   deletedLines?: Array, deletedInk?: string}|null} [editor] - the
 *   saved line ids the dialog opened with, and its merges. Their presence makes
 *   the save apply these lines as the whole transcript (save-page.js
 *   applyEditorLines) rather than append them as new. The lines deleted in the
 *   dialog and the choice for their ink (v3.20.0) ride along for the save.
 */
export function updatePageTranscriptionLines(pageKey, updatedLines, editor = null) {
  let changed = false;
  pageTranscriptions.update(pt => {
    const newMap = new Map(pt);
    const pageData = newMap.get(pageKey);
    
    if (!pageData) {
      console.warn(`Cannot update lines for unknown page: ${pageKey}`);
      return pt;
    }
    
    // Update the lines array and regenerate text
    const updatedText = updatedLines.map(l => l.text).join('\n');
    
    changed = true;
    newMap.set(pageKey, {
      ...pageData,
      lines: updatedLines,
      text: updatedText,
      ...(editor ? {
        editorBaseIds: [...(editor.editorBaseIds || [])],
        mergedBlockPairs: [...(editor.mergedBlockPairs || [])],
        deletedLineIds: [...(editor.deletedLineIds || [])],
        deletedLines: [...(editor.deletedLines || [])],
        ...(editor.deletedInk ? { deletedInk: editor.deletedInk } : {})
      } : {}),
      timestamp: Date.now()
    });
    
    return newMap;
  });
  // Edited lines of a pending run are unsaved work too (review fix).
  if (changed) markUnsavedChanges();
}
