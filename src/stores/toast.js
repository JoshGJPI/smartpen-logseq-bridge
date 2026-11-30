/**
 * toast.js: one shared status toast (v3.31.0). AppToast, mounted once in App, shows the latest one.
 *
 * Used for results that only reached the Activity Log before: an import from the pen (V4-07), a
 * page-tag change with its Undo (V4-09), a Timeline load under a tag filter (V4-08) and a stopped
 * MyScript batch (V4-10). Since v4.0.0 (V4-15) also a task change with its Undo (stores/tasks.js, was
 * TaskToast), a failed task write with Retry, and Claude's transcript edits with Open (stores/mcp-edits.js,
 * was McpEditToast): one toast, one timing, pages named by notebook ("JPI Dotted · P142").
 *
 * A toast: { id, text, kind: 'info'|'success'|'warning'|'error', actions: [{ label, run }],
 *   undo: (() => any)|null, ms }. `undo` adds an Undo button and Ctrl Z while the toast shows.
 */
import { writable, get } from 'svelte/store';

export const DEFAULT_TOAST_MS = 7000;

/** The toast on screen, or null. */
export const toast = writable(null);

let nextId = 1;

/**
 * Show a toast (replacing the one on screen).
 * @param {{ text: string, kind?: string, actions?: Array<{label: string, run: () => any}>, undo?: (() => any)|null, ms?: number }} t
 * @returns {number} its id, for dismissToast
 */
export function showToast(t) {
  const id = nextId++;
  toast.set({
    id,
    text: String(t?.text || ''),
    kind: t?.kind || 'info',
    actions: Array.isArray(t?.actions) ? t.actions.filter((a) => a && a.label && typeof a.run === 'function') : [],
    undo: typeof t?.undo === 'function' ? t.undo : null,
    ms: Number.isFinite(t?.ms) ? t.ms : DEFAULT_TOAST_MS
  });
  return id;
}

/** Hide the toast; with an id, only if it is still that one. */
export function dismissToast(id = null) {
  const cur = get(toast);
  if (!cur) return;
  if (id != null && cur.id !== id) return;
  toast.set(null);
}

/** Run the toast's Undo (once) and hide it. false when there is none. */
export async function undoToast() {
  const cur = get(toast);
  if (!cur || !cur.undo) return false;
  toast.set(null);
  await cur.undo();
  return true;
}
