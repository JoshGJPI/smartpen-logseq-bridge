/**
 * Pure layout rules of the Library reader (BookViewer): which record and mode each spread slot
 * shows, which notebook pages are on screen, and what a key press asks for.
 */
import { pageIdOf, pageTurnKey, readerKey } from './page-reader.js';

/**
 * Physical slot resolution. While a transcript is edited in Strokes / Transcript mode both slots
 * focus that one page (the editor keeps its slot, the companion shows the same page's strokes);
 * Ink + text already shows the ink beside the text, so it is not re-laid out (`pinEdit`).
 * Slots are { record, mode } or null.
 */
export function resolveSlots({ leftRecord, rightRecord, editingSide, contentMode, twoPageMode }) {
  const editingRecord = editingSide === 'left' ? leftRecord : editingSide === 'right' ? rightRecord : null;
  const pinEdit = !!editingRecord && contentMode !== 'inktext';
  const slotA = pinEdit
    ? { record: editingRecord, mode: editingSide === 'left' ? 'transcript' : 'strokes' }
    : (leftRecord ? { record: leftRecord, mode: contentMode } : null);
  const slotB = pinEdit
    ? { record: editingRecord, mode: editingSide === 'right' ? 'transcript' : 'strokes' }
    : (twoPageMode && rightRecord ? { record: rightRecord, mode: contentMode } : null);
  return { editingRecord, pinEdit, slotA, slotB, showSlotB: pinEdit || twoPageMode, canTurn: !editingRecord };
}

/**
 * Which of the open notebook's pages are on screen, for the contents list's highlight. In Tag
 * order the right page can be another notebook's: left out.
 */
export function visiblePageIds({ slotA, slotB, showSlotB, pinEdit, editingRecord, selectedBook }) {
  if (slotA && !pinEdit) {
    const sameBook = showSlotB && slotB && String(slotB.record.book) === String(selectedBook);
    return [pageIdOf(slotA.record), ...(sameBook ? [pageIdOf(slotB.record)] : [])];
  }
  return editingRecord ? [pageIdOf(editingRecord)] : [];
}

/**
 * What a key press asks of the reader: { kind: 'key', act } for G / + − 0 / E, { kind: 'turn', dir }
 * for ←/→, or null. A ⋯ menu that is open owns the keys (`menuOpen`).
 */
export function readerKeyAction(e, { editing = false, menuOpen = false } = {}) {
  const act = menuOpen ? null : readerKey(e, { editing });
  if (act) return { kind: 'key', act };
  const dir = pageTurnKey(e, { editing });
  return dir ? { kind: 'turn', dir } : null;
}
