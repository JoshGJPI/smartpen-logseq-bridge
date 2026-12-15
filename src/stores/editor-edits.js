/**
 * editor-edits — the Editor's save-later actions on the selected strokes
 * (v4.0.0, V4-18 / V4-19), each recorded on the one undo stack
 * (stores/edit-history.js) with its toast. The toolbar, the selection menu
 * (More ▾ and right-click) and the keys all call these, so they do the same
 * thing wherever they are clicked.
 *
 * Point deletes and snaps are recorded in stores/point-edit.js, Set time in
 * RetimeDialog (it computes the shift), through the same recordEdit().
 * Copies (Duplicate, deleting copies) and Decorative are recorded too, though a
 * canvas save writes neither: their toast says what happened and offers Undo.
 */
import { get } from 'svelte/store';
import { setStrokesSketch, reassignVolume } from './strokes.js';
import { selectedIndices, selectedStrokes, clearSelection, deselectIndices } from './selection.js';
import { pastedStrokes, pastedSelection, duplicateStrokes, deleteSelectedPasted } from './pasted-strokes.js';
import { markStrokesDeleted } from './pending-changes.js';
import { setStrokesTextless } from './textless.js';
import { recordEdit } from './edit-history.js';
import { log } from './ui.js';
import { plural } from '$lib/plural.js';
import { detectDecorativeIndices } from '$lib/stroke-filter.js';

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

const copies = (k) => `${k} ${k === 1 ? 'copy' : 'copies'}`;

/**
 * Duplicate: copy the selection into the green copies, select the copies and
 * clear the stroke selection. Undo takes the copies away and selects the
 * originals again. @param {{x:number, y:number}} offset  in Ncode units
 * @returns {number} how many copies
 */
export function duplicateSelection(offset) {
  const picked = get(selectedStrokes);
  if (!picked || picked.length === 0) return 0;
  return recordEdit({
    kind: 'copies',
    recordSelection: true,
    run: () => {
      const count = duplicateStrokes(picked, offset);
      const total = get(pastedStrokes).length;
      const sel = new Set();
      for (let i = total - count; i < total; i++) sel.add(i);
      pastedSelection.set(sel);
      clearSelection();
      return count;
    },
    describe: (k) => (k
      ? { label: `make ${copies(k)}`, done: `Made ${copies(k)} (green): move them, then Save copies as page…` }
      : null)
  });
}

/** Delete the selected copies (they were never saved). @returns {number} */
export function deleteSelectedCopies() {
  if (get(pastedSelection).size === 0) return 0;
  return recordEdit({
    kind: 'copies',
    run: () => deleteSelectedPasted(),
    describe: (k) => (k ? { label: `delete ${copies(k)}`, done: `Deleted ${copies(k)}` } : null)
  });
}

/**
 * The words for a Decorative result: "14 decorative strokes (9 boxes, 5 underlines)", naming only the
 * kinds found (ED-12). @param {{indices: number[], stats?: {boxes?:number, underlines?:number, circles?:number}}} result
 */
export function describeDecorative(result) {
  const k = result?.indices?.length || 0;
  const kinds = decorativeKinds(result?.stats);
  return `${k} decorative ${plural(k, 'stroke')}${kinds ? ` (${kinds})` : ''}`;
}

/** "9 boxes, 5 underlines": only the kinds found, '' for none. */
export function decorativeKinds(st = {}) {
  return [
    [st.boxes, 'box', 'boxes'],
    [st.underlines, 'underline', 'underlines'],
    [st.circles, 'circle', 'circles']
  ].filter(([c]) => c > 0).map(([c, one, many]) => `${c} ${c === 1 ? one : many}`).join(', ');
}

/**
 * Decorative: take boxes, underlines and circles out of the selection (with nothing selected, select
 * the visible pages first). Recorded as a selection change, so its toast's Undo puts them back.
 * @param {Array} visibleStrokes  the strokes on the shown pages
 * @param {number[]} visibleToFull  visible position -> position in `strokes`
 * @returns {{found:number, result:Object}}
 */
export function deselectDecorative(visibleStrokes, visibleToFull) {
  const result = detectDecorativeIndices(visibleStrokes || []);
  const found = result.indices.length;
  if (found === 0) return { found: 0, result };
  recordEdit({
    kind: 'decorative',
    recordSelection: true,
    run: () => {
      if (get(selectedIndices).size === 0) selectedIndices.set(new Set(visibleToFull));
      deselectIndices(result.indices.map((i) => visibleToFull[i]));
      return found;
    },
    describe: () => {
      const words = describeDecorative(result);
      return { label: `deselect ${words}`, done: `Deselected ${words}` };
    }
  });
  return { found, result };
}
