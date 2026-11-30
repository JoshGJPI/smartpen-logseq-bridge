/**
 * dialog-shell.js: the rules of the one dialog shell (v4.0.0, V4-14; components/dialog/Dialog.svelte).
 *
 * Every dialog built on the shell closes the same way:
 * - **Escape** closes only the topmost open dialog, never when another handler already took the key
 *   (`defaultPrevented`, e.g. a menu inside it), never mid-IME, and never while the dialog is busy.
 *   A dialog with something to lose still gets the close request: it asks (confirmDiscard) itself.
 * - **The backdrop** closes only a dialog with nothing to lose (`dirty` false) that is not busy.
 * - **✕** behaves like Escape.
 *
 * The stack is module state so nested shells (a confirm over an editor) agree on who is on top.
 */

const stack = [];
let nextId = 1;

/** A new dialog opened: returns its id. */
export function pushDialog() {
  const id = nextId++;
  stack.push(id);
  return id;
}

/** A dialog closed (or was destroyed). Safe to call twice. */
export function popDialog(id) {
  const i = stack.lastIndexOf(id);
  if (i >= 0) stack.splice(i, 1);
}

/** Is this dialog the topmost one open? */
export function isTopDialog(id) {
  return stack.length > 0 && stack[stack.length - 1] === id;
}

/** For tests. */
export function resetDialogStack() {
  stack.length = 0;
}

/**
 * Should this Escape close the dialog?
 * @param {{ key: string, defaultPrevented?: boolean, isComposing?: boolean }} e
 * @param {{ top?: boolean, busy?: boolean }} state
 */
export function escapeCloses(e, { top = true, busy = false } = {}) {
  if (!e || e.key !== 'Escape') return false;
  if (e.defaultPrevented || e.isComposing) return false;
  return !!top && !busy;
}

/** Should a click on the backdrop close the dialog? */
export function backdropCloses({ dirty = false, busy = false } = {}) {
  return !dirty && !busy;
}

/**
 * The Select all · Select none line's state (SelectAllBar): how many of the selectable items are picked.
 * @param {number} selected
 * @param {number} total
 * @returns {{ all: boolean, none: boolean, label: string }}
 */
export function selectionSummary(selected, total) {
  const s = Math.max(0, Number(selected) || 0);
  const t = Math.max(0, Number(total) || 0);
  return { all: t > 0 && s >= t, none: s === 0, label: `${s} selected` };
}
