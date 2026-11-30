/**
 * editor-edits — the Editor's save-later actions on the selected strokes
 * (v4.0.0, V4-18 / V4-19), each recorded on the one undo stack
 * (stores/edit-history.js) with its toast. The toolbar, the selection menu
 * (More ▾ and right-click) and the keys all call these, so they do the same
 * thing wherever they are clicked.
 *
 * Point deletes and snaps are recorded in stores/point-edit.js, Set time in
 * RetimeDialog (it computes the shift), through the same recordEdit().
 */
import { get } from 'svelte/store';
import { setStrokesSketch, reassignVolume } from './strokes.js';
import { selectedIndices, clearSelection } from './selection.js';
import { markStrokesDeleted } from './pending-changes.js';
import { setStrokesTextless } from './textless.js';
import { recordEdit } from './edit-history.js';
import { log } from './ui.js';
import { plural } from '$lib/plural.js';

const n = (k) => `${k} ${plural(k, 'stroke')}`;

/** Mark the selected strokes for deletion (Delete, Backspace, the menu). @returns {number} */
export function deleteSelection() {
  const indices = Array.from(get(selectedIndices));
  if (indices.length === 0) return 0;
  recordEdit({
    kind: 'delete',
    run: () => { markStrokesDeleted(indices); clearSelection(); return indices.length; },
    describe: (k) => (k ? { label: `delete ${n(k)}`, done: `Marked ${n(k)} for deletion` } : null)
  });
  return indices.length;
}

/** Pressure ink on (true) or off for the selection. @returns {number} how many changed */
export function setSelectionPressure(on) {
  const indices = get(selectedIndices);
  if (!indices || indices.size === 0) return 0;
  return recordEdit({
    kind: 'pressure',
    run: () => setStrokesSketch(indices, !!on),
    describe: (k) => (k
      ? on
        ? { label: `Pressure ink on ${n(k)}`, done: `Marked ${n(k)} as Pressure ink` }
        : { label: `clear Pressure ink on ${n(k)}`, done: `Cleared Pressure ink on ${n(k)}` }
      : null)
  });
}

/** Not text on (true) or off for the selection. @returns {number} how many changed */
export function setSelectionNotText(on) {
  const indices = get(selectedIndices);
  if (!indices || indices.size === 0) return 0;
  return recordEdit({
    kind: 'not-text',
    run: () => setStrokesTextless(indices, !!on),
    describe: (k) => (k
      ? on
        ? { label: `Not text on ${n(k)}`, done: `Marked ${n(k)} as Not text: Transcribe won't send ${k === 1 ? 'it' : 'them'}` }
        : { label: `clear Not text on ${n(k)}`, done: `Cleared Not text on ${n(k)}: the next Transcribe sends ${k === 1 ? 'it' : 'them'}` }
      : null)
  });
}

/**
 * Move the selection to another volume of its notebook.
 * @returns {{moved:number, skipped:number, targets:string[]}}
 */
export function moveSelectionToVolume(volume) {
  const indices = get(selectedIndices);
  if (!indices || indices.size === 0) return { moved: 0, skipped: 0, targets: [] };
  const result = recordEdit({
    kind: 'volume',
    run: () => reassignVolume(indices, volume),
    describe: (r) => (r.moved
      ? { label: `move ${n(r.moved)} to Vol ${volume}`, done: `Moved ${n(r.moved)} to Vol ${volume} (the page they came from is saved too)` }
      : null)
  });
  if (result.moved === 0) log(`No change: the selection is already in Vol ${volume}`, 'info');
  if (result.skipped > 0) log(`${n(result.skipped)} skipped (no readable notebook)`, 'warning');
  return result;
}
