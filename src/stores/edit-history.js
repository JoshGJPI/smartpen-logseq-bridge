/**
 * edit-history — the Editor's one undo stack (v4.0.0, V4-19). The pure part,
 * and why entries find strokes by key rather than position, is
 * lib/edit-history.js.
 *
 * Every edit that waits for Save goes through `recordEdit()`: delete marks,
 * Pressure ink, Not text, Set time, Volume moves, point deletes and snaps.
 * Edits that write at once (tags, rotate, Make sketch, Relink selection) never
 * do: they are on disk, not in memory. Each recorded edit shows a toast with
 * Undo (Ctrl Z while it shows) and "Save…".
 *
 * A save that wrote any page clears the stack (`clearEditHistory`, from
 * canvas-save.js): the save spends the in-memory markers (retimedFrom, movedFrom,
 * pointsEdited, textlessFrom), so undoing past it would leave the canvas
 * disagreeing with the disk. Close all pages clears it too.
 */
import { writable, derived, get } from 'svelte/store';
import { strokes } from './strokes.js';
import { deletedIndices } from './pending-changes.js';
import { markUnsavedChanges } from './storage.js';
import { showToast } from './toast.js';
import { log } from './ui.js';
import { requestSaveDialog } from './editor-actions.js';
import { makeEntry, applyEntry, pushEntry, emptyHistory } from '$lib/edit-history.js';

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

function signal(kind, direction) {
  lastEdit.set({ kind, direction, tick: ++tick });
}

/**
 * Run a save-later edit and record what it changed.
 *
 * @param {{ kind: string, run: () => any,
 *           describe: (result: any) => ({ label: string, done: string }|null) }} op
 *   `describe` gets run's result and returns the undo label ("set time for 40
 *   strokes") and the toast's sentence ("Set the time of 40 strokes"), or null
 *   when nothing changed.
 * @returns {any} run's result
 */
export function recordEdit({ kind, run, describe }) {
  const strokesBefore = get(strokes);
  const marksBefore = get(deletedIndices);
  const result = run();
  const text = describe ? describe(result) : null;
  if (!text) return result;
  const entry = makeEntry({
    label: text.label,
    kind,
    strokesBefore,
    strokesAfter: get(strokes),
    marksBefore,
    marksAfter: get(deletedIndices)
  });
  if (!entry) return result;
  editHistory.update((h) => pushEntry(h, entry));
  signal(kind, 'do');
  log(`${text.done}. Not saved yet.`, 'info');
  showToast({
    text: `${text.done} · not saved`,
    kind: 'info',
    undo: () => undoEdit(),
    actions: [{ label: 'Save…', run: requestSaveDialog }]
  });
  return result;
}

function step(direction) {
  const h = get(editHistory);
  const from = direction === 'undo' ? h.undo : h.redo;
  const entry = from[from.length - 1];
  if (!entry) return false;
  const rest = from.slice(0, -1);
  const applied = applyEntry(entry, get(strokes), get(deletedIndices), direction);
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
  strokes.set(applied.strokes);
  deletedIndices.set(applied.marks);
  markUnsavedChanges();
  editHistory.set(direction === 'undo'
    ? { undo: rest, redo: [...h.redo, entry] }
    : { undo: [...h.undo, entry], redo: rest });
  signal(entry.kind, direction);
  const done = direction === 'undo' ? 'Undid' : 'Redid';
  log(`${done} ${entry.label}`, 'info');
  showToast({
    text: `${done} ${entry.label} · not saved`,
    kind: 'info',
    actions: [
      direction === 'undo'
        ? { label: 'Redo', run: () => redoEdit() }
        : { label: 'Undo', run: () => undoEdit() },
      { label: 'Save…', run: requestSaveDialog }
    ]
  });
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
}

/** Take back the last save-later edit. false when there was none or it no longer applies. */
export function undoEdit() {
  return step('undo');
}

/** Apply the last undone edit again. */
export function redoEdit() {
  return step('redo');
}

/** Forget every entry (a save wrote pages, or the canvas was emptied). */
export function clearEditHistory() {
  editHistory.set(emptyHistory());
}
