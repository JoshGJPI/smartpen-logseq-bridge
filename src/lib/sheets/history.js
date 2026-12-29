/**
 * A sheet's own undo stack (pure). Not stores/edit-history.js: that one is for canvas strokes waiting for Save, and a
 * sheet is saved as it is changed. Sheets are never changed in place, so a step is just the sheet as it was.
 */
export const SHEET_UNDO_MAX = 100;

export const emptySheetHistory = () => ({ past: [], future: [], merge: null });

/**
 * Remember `before` as the state to come back to. `merge`: a run of changes with the same key (a slider being dragged,
 * a caption being typed) is one step.
 */
export function recordSheet(h, before, merge = null) {
  if (merge && merge === h.merge && h.past.length) return h.future.length ? { ...h, future: [] } : h;
  return { past: [...h.past, before].slice(-SHEET_UNDO_MAX), future: [], merge };
}

/** The next change starts a step of its own, whatever its key. */
export const endMerge = (h) => (h.merge ? { ...h, merge: null } : h);

/** @returns {{ history: object, sheet: object }|null} null when there is nothing to undo / redo */
export function stepSheet(h, now, dir) {
  const [from, to] = dir === 'redo' ? ['future', 'past'] : ['past', 'future'];
  if (!h[from].length) return null;
  return {
    sheet: h[from][h[from].length - 1],
    history: { [from]: h[from].slice(0, -1), [to]: [...h[to], now], merge: null }
  };
}
