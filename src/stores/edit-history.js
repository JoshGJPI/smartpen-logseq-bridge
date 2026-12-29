/**
 * edit-history — the Editor's one undo stack (v4.0.0, V4-19). The pure part,
 * and why entries find strokes by key rather than position, is
 * lib/edit-history.js.
 *
 * Every edit that waits for Save goes through `recordEdit()`: delete marks,
 * Pressure ink, Not text, Set time, Volume moves, point deletes and snaps, and
 * the Editor's copies (Duplicate, deleting copies). Decorative, which only
 * changes the selection, is recorded too so its toast can take it back.
 * Edits that write at once (tags, rotate, Make sketch, Relink selection) never
 * are: they are on disk, not in memory. Each recorded edit shows a toast with
 * Undo (Ctrl Z while it shows) and, for a save-later edit, "Save…".
 *
 * A save drops the entries of the pages it wrote (`afterCanvasSave`, from
 * canvas-save.js): the save spends those pages' in-memory markers
 * (retimedFrom, movedFrom, pointsEdited, textlessFrom), so undoing past it
 * would leave the canvas disagreeing with the disk. Entries on pages it didn't
 * write stay. Close all pages clears the stack.
 *
 * **The amber dot.** When the unsaved flag is cleared, the stack notes where it
 * stood (`clean`). Its own steps mark the canvas unsaved like any edit, but if
 * anything else marks it (pen ink, a load that merges, Transcribe, …) between
 * steps, the clean point is forgotten. So when an undo or redo lands exactly on
 * the clean point, only stack steps happened since and they cancel out: the
 * canvas matches what was saved, and the flag is cleared again.
 */
import { writable, derived, get } from 'svelte/store';
import { strokes } from './strokes.js';
import { deletedIndices } from './pending-changes.js';
import { selectedIndices } from './selection.js';
import { pastedStrokes, pastedSelection } from './pasted-strokes.js';
import { markUnsavedChanges, clearUnsavedChanges, unsavedChanges, unsavedMarkCount } from './storage.js';
import { showToast, dismissToast } from './toast.js';
import { log } from './ui.js';
import { requestSaveDialog } from './editor-actions.js';
import { pageTranscriptions } from './transcription.js';
import { resetPages } from './transcript-reset.js';
import {
  makeEntry, applyEntry, pushEntry, emptyHistory, savesNothing, dropEntriesForPages, atCleanPoint, cleanPointOf
} from '$lib/edit-history.js';

export const editHistory = writable(emptyHistory());

/** The entry Undo would take back, or null. */
export const undoEntry = derived(editHistory, ($h) => $h.undo[$h.undo.length - 1] || null);
/** The entry Redo would apply again, or null. */
export const redoEntry = derived(editHistory, ($h) => $h.redo[$h.redo.length - 1] || null);

/**
 * The last change the stack made to the canvas: { kind, direction, tick }.
 * StrokeCanvas repaints with a layout pass on it (a volume move changes pages).
 */
export const lastEdit = writable(null);
let tick = 0;
/** The toast of the last edit or step, and the entry it is about: { id, entry }. */
let said = null;

function signal(kind, direction) {
  lastEdit.set({ kind, direction, tick: ++tick });
}

// ── The clean point (when undo may clear the amber dot) ────────────────────
/** lib cleanPointOf() when the flag was last cleared, or null when it can't be decided. */
let clean = null;
/** unsavedMarkCount() as the stack last left it. */
let marksSeen = 0;

function noteForeignMarks() {
  if (unsavedMarkCount() !== marksSeen) clean = null;
}

function settleMarks() {
  marksSeen = unsavedMarkCount();
}

unsavedChanges.subscribe((dirty) => {
  if (dirty) return;
  clean = cleanPointOf(get(editHistory));
  settleMarks();
});

/** For tests: the clean point now. */
export function _cleanPoint() {
  return clean;
}

/**
 * Run an edit and record what it changed.
 *
 * @param {{ kind: string, run: () => any, recordSelection?: boolean,
 *           describe: (result: any) => ({ label: string, done: string }|null) }} op
 *   `describe` gets run's result and returns the undo label ("set time for 40
 *   strokes") and the toast's sentence ("Set the time of 40 strokes"), or null
 *   when nothing changed. `recordSelection` keeps the stroke selection on the
 *   entry, so undo puts it back (Decorative, Duplicate).
 * @returns {any} run's result
 */
export function recordEdit({ kind, run, describe, recordSelection = false }) {
  noteForeignMarks();
  const strokesBefore = get(strokes);
  const marksBefore = get(deletedIndices);
  const pastedBefore = get(pastedStrokes);
  const selectionBefore = recordSelection ? new Set(get(selectedIndices)) : null;
  const result = run();
  const text = describe ? describe(result) : null;
  if (!text) { noteForeignMarks(); return result; }
  const entry = makeEntry({
    label: text.label,
    kind,
    strokesBefore,
    strokesAfter: get(strokes),
    marksBefore,
    marksAfter: get(deletedIndices),
    pastedBefore,
    pastedAfter: get(pastedStrokes),
    selectionBefore,
    selectionAfter: recordSelection ? get(selectedIndices) : null
  });
  // Review fix: a change that can't be recorded is unsaved state the stack can't take back, so no
  // later undo may clear the flag over it.
  if (!entry) { clean = null; settleMarks(); return result; }
  const before = get(editHistory);
  const next = pushEntry(before, entry);
  // The oldest entry fell off: undoing all the way down no longer reaches the clean point.
  if (next.undo.length <= before.undo.length) clean = null;
  editHistory.set(next);
  settleMarks();
  signal(kind, 'do');
  const saveLater = !savesNothing(entry);
  log(saveLater ? `${text.done}. Not saved yet.` : `${text.done}.`, 'info');
  const id = showToast({
    text: saveLater ? `${text.done} · not saved` : text.done,
    kind: 'info',
    undo: () => undoEdit(),
    actions: saveLater ? [{ label: 'Save…', run: requestSaveDialog }] : []
  });
  said = { id, entry };
  return result;
}

function step(direction) {
  noteForeignMarks();
  const h = get(editHistory);
  const from = direction === 'undo' ? h.undo : h.redo;
  const entry = from[from.length - 1];
  if (!entry) return false;
  const rest = from.slice(0, -1);
  const applied = applyEntry(entry, get(strokes), get(deletedIndices), direction, get(pastedStrokes));
  if (!applied) {
    // Stop here (v4.0.0 review fix): the entry stays on top, so the next Ctrl Z doesn't quietly take
    // back the edit below it. "Skip it" drops this one on purpose.
    const msg = `Can't ${direction} ${entry.label}: those strokes changed or left the canvas since`;
    log(msg, 'warning');
    showToast({
      text: msg,
      kind: 'warning',
      actions: [{ label: 'Skip it', run: () => skipTop(direction, entry) }]
    });
    return false;
  }
  const saveLater = !savesNothing(entry);
  if (saveLater) {
    strokes.set(applied.strokes);
    deletedIndices.set(applied.marks);
  }
  if (entry.pasted) {
    pastedStrokes.set(applied.pasted);
    pastedSelection.set(new Set(applied.pastedBack));
  }
  if (applied.selection) selectedIndices.set(applied.selection);
  const next = direction === 'undo'
    ? { undo: rest, redo: [...h.redo, entry] }
    : { undo: [...h.undo, entry], redo: rest };
  editHistory.set(next);
  if (saveLater) markUnsavedChanges();
  settleMarks();
  // Back where the last save (or a clean canvas) left it: nothing is unsaved any more.
  const pendingWork = get(pageTranscriptions).size > 0 || get(resetPages).size > 0;
  const backToSaved = atCleanPoint(next, clean, pendingWork);
  if (backToSaved) clearUnsavedChanges();
  signal(entry.kind, direction);
  const done = direction === 'undo' ? 'Undid' : 'Redid';
  log(`${done} ${entry.label}`, 'info');
  const status = !saveLater ? '' : backToSaved ? ' · nothing left unsaved' : ' · not saved';
  const id = showToast({
    text: `${done} ${entry.label}${status}`,
    kind: 'info',
    actions: [
      direction === 'undo'
        ? { label: 'Redo', run: () => redoEdit() }
        : { label: 'Undo', run: () => undoEdit() },
      ...(saveLater && !backToSaved ? [{ label: 'Save…', run: requestSaveDialog }] : [])
    ]
  });
  said = { id, entry };
  return true;
}

/** Drop a refused entry from the top of its stack (only if it is still the top one). */
export function skipTop(direction, entry) {
  editHistory.update((h) => {
    const from = direction === 'undo' ? h.undo : h.redo;
    if (from[from.length - 1] !== entry) return h;
    const rest = from.slice(0, -1);
    return direction === 'undo' ? { undo: rest, redo: h.redo } : { undo: h.undo, redo: rest };
  });
  clean = null;
}

/** Take back the last edit. false when there was none or it no longer applies. */
export function undoEdit() {
  return step('undo');
}

/** Apply the last undone edit again. */
export function redoEdit() {
  return step('redo');
}

/**
 * After a canvas save: drop the entries of the pages it wrote (lib dropEntriesForPages). The clean
 * point is forgotten, and a toast still offering to undo or save a dropped one goes; if the save left nothing unsaved, clearing the flag sets a new one.
 * @param {Set<string>} savedKeys  `savePageKey` keys of the pages written
 */
export function afterCanvasSave(savedKeys) {
  editHistory.update((h) => dropEntriesForPages(h, savedKeys));
  clean = null;
  const { undo, redo } = get(editHistory);
  if (said && !undo.includes(said.entry) && !redo.includes(said.entry)) {
    dismissToast(said.id);
    said = null;
  }
}

/** Forget every entry (the canvas was emptied). */
export function clearEditHistory() {
  editHistory.set(emptyHistory());
  clean = null;
  if (!get(unsavedChanges)) clean = cleanPointOf(emptyHistory());
  settleMarks();
}
