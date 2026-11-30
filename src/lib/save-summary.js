/**
 * save-summary — the words for what a save (or an unload) changes (v4.0.0,
 * V4-20). The save dialog's summary is one sentence of only the non-zero
 * kinds ("3 pages: 42 new strokes, 5 deleted, 3 marked Not text, 1 new
 * transcript"), and each page row uses the same words, so the two never use
 * different names or symbols for one kind.
 *
 * Input is a page preview (lib/storage/page-changes.js computePageChangesFolder)
 * or the dialog's totals (sumSelectedChanges).
 */
import { plural } from './plural.js';

const strokesN = (n) => `${n} ${plural(n, 'stroke')}`;

/**
 * The non-zero kinds as phrases, in a fixed order.
 * @param {object} c  a page preview or totals
 * @param {{ row?: boolean }} [opts]  a row says "new transcript" without a count
 * @returns {string[]}
 */
export function changeParts(c, { row = false } = {}) {
  if (!c) return [];
  const out = [];
  const add = (n, text) => { if (n > 0) out.push(text(n)); };
  add(c.strokeAdditions, (n) => `${n} new ${plural(n, 'stroke')}`);
  add(c.strokeDeletions, (n) => `${n} deleted`);
  add(c.strokeEdits, (n) => `${strokesN(n)} with points edited`);
  add(c.strokeRetimes, (n) => `${n} retimed`);
  add(c.strokeMoves, (n) => `${n} moved to another volume`);
  add(c.strokeNotTextOn, (n) => `${n} marked Not text`);
  add(c.strokeNotTextOff, (n) => `${n} Not text cleared`);
  add(c.strokePressureOn, (n) => `${n} marked Pressure ink`);
  add(c.strokePressureOff, (n) => `${n} Pressure ink cleared`);
  // A preview from an older shape (no per-flag counts): say the total plainly.
  const flagged = (c.strokeNotTextOn || 0) + (c.strokeNotTextOff || 0) + (c.strokePressureOn || 0) + (c.strokePressureOff || 0);
  if (!flagged) add(c.strokeModifications, (n) => `${strokesN(n)} with Pressure ink or Not text changed`);
  if (row) {
    if (c.hasNewTranscription) out.push('new transcript');
    if (c.transcriptionChanged) out.push('updated transcript');
  } else {
    add(c.newTranscriptions, (n) => `${n} new ${plural(n, 'transcript')}`);
    add(c.changedTranscriptions, (n) => `${n} updated ${plural(n, 'transcript')}`);
  }
  return out;
}

/**
 * The save dialog's summary sentence over the ticked pages.
 * @param {object} totals  sumSelectedChanges()
 */
export function saveSummarySentence(totals) {
  const pages = totals?.pages || 0;
  if (pages === 0) return 'No pages ticked.';
  const parts = changeParts(totals);
  const head = `${pages} ${plural(pages, 'page')}`;
  return parts.length ? `${head}: ${parts.join(', ')}.` : `${head}.`;
}

/** A page row's words: "42 new strokes · 3 marked Not text · new transcript". */
export function rowSummary(item) {
  return changeParts(item, { row: true }).join(' · ');
}

/** The save button: "Save 3 pages". */
export function saveButtonLabel(selectedCount) {
  return selectedCount > 0 ? `Save ${selectedCount} ${plural(selectedCount, 'page')}` : 'Tick pages to save';
}

/**
 * What unloading a page would lose (stores/canvas.js describePageUnload), as
 * phrases for the "Remove from canvas?" question.
 * @returns {string[]}
 */
export function unloadLossParts(state) {
  if (!state) return [];
  const out = [];
  const add = (n, text) => { if (n > 0) out.push(text(n)); };
  add(state.additions, (n) => `${n} new ${plural(n, 'stroke')}`);
  add(state.deletions, (n) => `${n} ${plural(n, 'stroke')} marked for deletion`);
  add(state.edits, (n) => `${strokesN(n)} with points edited`);
  add(state.retimes, (n) => `${strokesN(n)} with a new time`);
  add(state.moves, (n) => `${strokesN(n)} moved to another volume`);
  add(state.notText, (n) => `${strokesN(n)} with Not text changed`);
  add(state.pressure, (n) => `${strokesN(n)} with Pressure ink changed`);
  const flagged = (state.notText || 0) + (state.pressure || 0);
  if (!flagged) add(state.modifications, (n) => `${strokesN(n)} with Pressure ink or Not text changed`);
  if (state.transcription) out.push('a transcription not saved yet');
  return out;
}
