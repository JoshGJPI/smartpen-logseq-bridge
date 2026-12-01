/**
 * editor-keys — what a key press means in the Editor (v4.0.0, V4-19). Pure:
 * StrokeCanvas reads the action and does it.
 *
 * Every key stands down under a modal, while typing, mid-IME and when the key
 * was already handled (a menu's Escape). Ctrl F is checked before the typing
 * test, as before: find is never what those keys mean in a field here.
 * Ctrl Z also stands down while a toast with Undo shows: AppToast's Ctrl Z
 * takes that toast's Undo, so one press never undoes twice.
 *
 * Actions: 'find', 'find-all', 'save', 'undo', 'redo', 'points-deselect',
 * 'points-exit', 'points-delete', 'escape', 'duplicate', 'delete', 'select-all'.
 */

/**
 * @param {KeyboardEvent} e
 * @param {{ modal?: boolean, typing?: boolean, pointEditMode?: boolean,
 *           selectedPointCount?: number, toastUndo?: boolean }} ctx
 * @returns {string|null}
 */
export function editorKeyAction(e, ctx = {}) {
  if (!e || ctx.modal) return null;
  const mod = !!(e.ctrlKey || e.metaKey);
  const key = typeof e.key === 'string' ? e.key : '';
  const lower = key.toLowerCase();

  if (mod && !e.altKey && lower === 'f') return e.shiftKey ? 'find-all' : 'find';
  if (e.defaultPrevented || e.isComposing || ctx.typing) return null;

  if (mod && !e.altKey) {
    if (lower === 's' && !e.shiftKey) return 'save';
    if (lower === 'z' && !e.shiftKey) return ctx.toastUndo ? null : 'undo';
    if (lower === 'y' || (lower === 'z' && e.shiftKey)) return 'redo';
    if (lower === 'd' && !e.shiftKey) return 'duplicate';
    if (lower === 'a' && !e.shiftKey) return 'select-all';
    return null;
  }
  if (e.altKey) return null;

  const del = key === 'Delete' || key === 'Backspace';
  if (ctx.pointEditMode) {
    if (key === 'Escape') return ctx.selectedPointCount > 0 ? 'points-deselect' : 'points-exit';
    if (del && ctx.selectedPointCount > 0) return 'points-delete';
    // Backspace in point-edit mode never reaches whole strokes (v4.0.0 review fix: with no points
    // selected it used to mark the selected strokes for deletion).
    if (key === 'Backspace') return null;
  }
  if (key === 'Escape') return 'escape';
  if (del) return 'delete';
  return null;
}

/** The hint strip's one line for the current mode (no "Ctrl+click adds": it toggles). */
export function editorHint({ pointEditMode = false, textView = false, copies = false } = {}) {
  if (pointEditMode) return 'Editing points · click a handle, Ctrl+click toggles, drag a box · Del deletes · Esc leaves';
  if (textView) return 'Showing transcribed text · Alt+drag pans · Ctrl+scroll zooms';
  if (copies) return 'Copies (green) move together · drag to move · Delete removes the selected copies';
  return 'Drag to select · Ctrl+click toggles · Shift+click removes · Esc deselects · Alt+drag pans · Ctrl+scroll zooms';
}
