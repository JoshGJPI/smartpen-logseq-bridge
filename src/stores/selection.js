/**
 * Selection Store - Manages selected stroke indices
 * Supports multi-select with Ctrl+click and range with Shift+click
 */
import { writable, derived, get } from 'svelte/store';
import { strokes } from './strokes.js';
import { remapByIdentity, positionMover } from '../lib/index-remap.js';

// Set of selected stroke indices
export const selectedIndices = writable(new Set());

// A page load re-sorts the strokes array by time: keep the selection on the
// same strokes (v4.0.0, lib/index-remap.js). Removals are re-pointed by
// adjustSelectionAfterDeletion, so only a longer or equal array is remapped.
// Last selected index (for shift+click range selection)
export const lastSelectedIndex = writable(null);

/** Hooks told about a re-order before the selection moves (point-edit keys, v4.0.0 review fix), so a
    subscriber of `selectedIndices` never sees the new selection beside stale point keys. */
const reorderHooks = [];
export function onStrokesReordered(fn) {
  reorderHooks.push(fn);
}

let prevStrokesForSelection = null;
strokes.subscribe((next) => {
  const prev = prevStrokesForSelection;
  prevStrokesForSelection = next;
  if (!prev) return;
  const move = positionMover(prev, next);
  if (!move) return;
  for (const fn of reorderHooks) fn(move);
  const last = get(lastSelectedIndex);
  if (Number.isInteger(last)) lastSelectedIndex.set(move(last));
  const moved = remapByIdentity(prev, next, get(selectedIndices));
  if (moved) selectedIndices.set(moved);
});

// Selected strokes (actual stroke objects)
export const selectedStrokes = derived(
  [strokes, selectedIndices],
  ([$strokes, $selectedIndices]) => {
    return Array.from($selectedIndices)
      .map(i => $strokes[i])
      .filter(Boolean);
  }
);

// Selection count
export const selectionCount = derived(
  selectedIndices, 
  $sel => $sel.size
);

// Whether any strokes are selected
export const hasSelection = derived(
  selectedIndices,
  $sel => $sel.size > 0
);

/**
 * Select or deselect a single stroke
 * @param {number} index - Stroke index
 * @param {boolean} multi - Whether to toggle (Ctrl+click behavior)
 */
export function selectStroke(index, multi = false) {
  selectedIndices.update(sel => {
    const newSel = multi ? new Set(sel) : new Set();
    if (newSel.has(index)) {
      newSel.delete(index);
    } else {
      newSel.add(index);
    }
    return newSel;
  });
  lastSelectedIndex.set(index);
}

/**
 * Select all strokes
 * @param {number} count - Total number of strokes
 */
export function selectAll(count) {
  selectedIndices.update(() => {
    const newSel = new Set();
    for (let i = 0; i < count; i++) {
      newSel.add(i);
    }
    return newSel;
  });
}

/**
 * Clear all selection
 */
export function clearSelection() {
  selectedIndices.set(new Set());
  lastSelectedIndex.set(null);
}

/**
 * Set selection from box selection
 * @param {number[]} indices - Array of stroke indices to select
 * @param {string} mode - Selection mode: 'replace', 'add', or 'toggle'
 */
export function selectFromBox(indices, mode = 'replace') {
  selectedIndices.update(sel => {
    let newSel;
    
    if (mode === 'replace') {
      // Replace selection with new indices
      newSel = new Set(indices);
    } else if (mode === 'add') {
      // Add to existing selection
      newSel = new Set(sel);
      indices.forEach(i => newSel.add(i));
    } else if (mode === 'toggle') {
      // Toggle each index (add if not present, remove if present)
      newSel = new Set(sel);
      indices.forEach(i => {
        if (newSel.has(i)) {
          newSel.delete(i);
        } else {
          newSel.add(i);
        }
      });
    } else {
      // Default to replace if invalid mode
      newSel = new Set(indices);
    }
    
    return newSel;
  });
  
  if (indices.length > 0) {
    lastSelectedIndex.set(indices[indices.length - 1]);
  }
}

/**
 * Handle stroke click with modifier keys
 * @param {number} index - Clicked stroke index
 * @param {boolean} ctrlKey - Whether Ctrl/Cmd was held
 * @param {boolean} shiftKey - Whether Shift was held
 */
export function handleStrokeClick(index, ctrlKey, shiftKey) {
  if (shiftKey || ctrlKey) {
    // Both Shift and Ctrl toggle individual stroke selection
    selectStroke(index, true);
  } else {
    // Plain click = single selection
    selectStroke(index, false);
  }
  
  lastSelectedIndex.set(index);
}

/**
 * Deselect specific indices
 * @param {number[]} indices - Array of stroke indices to deselect
 */
export function deselectIndices(indices) {
  selectedIndices.update(sel => {
    const newSel = new Set(sel);
    indices.forEach(i => newSel.delete(i));
    return newSel;
  });
}

/**
 * Adjust selection indices after strokes are deleted
 * When strokes are removed, all indices after them shift down
 * @param {number[]} removedIndices - Sorted array of removed indices
 */
export function adjustSelectionAfterDeletion(removedIndices) {
  if (!removedIndices || removedIndices.length === 0) return;
  
  // Sort removed indices to process in order
  const sorted = [...removedIndices].sort((a, b) => a - b);
  
  selectedIndices.update(sel => {
    const newSel = new Set();
    
    sel.forEach(index => {
      // Count how many removed indices are before this one
      let shift = 0;
      for (const removedIndex of sorted) {
        if (removedIndex < index) {
          shift++;
        } else {
          break;
        }
      }
      
      // Add the adjusted index (if not in removed list)
      if (!removedIndices.includes(index)) {
        newSel.add(index - shift);
      }
    });

    return newSel;
  });

  // The anchor shifts the same way the selection does — otherwise the next
  // Shift+click extends from a stale index (or one that no longer exists).
  lastSelectedIndex.update(lastIndex => {
    if (lastIndex === null) return null;
    if (removedIndices.includes(lastIndex)) return null;

    let shift = 0;
    for (const removedIndex of sorted) {
      if (removedIndex < lastIndex) {
        shift++;
      } else {
        break;
      }
    }
    return lastIndex - shift;
  });
}

