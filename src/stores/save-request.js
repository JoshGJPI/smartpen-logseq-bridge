/**
 * save-request.js: ask the header's Save to open its dialog from elsewhere (v4.0.0, V4-07).
 *
 * The Save dialog lives in ActionBar (local state), so a toast's "Save…" can't open it directly.
 * `requestCanvasSave()` bumps a counter; ActionBar subscribes and runs its own handleShowSaveDialog()
 * (data folder and stroke checks included) on every change after mount.
 */
import { writable } from 'svelte/store';

/** Bumped once per request; 0 = none yet. */
export const canvasSaveRequest = writable(0);

/** Open the header's Save dialog (ActionBar answers). */
export function requestCanvasSave() {
  canvasSaveRequest.update((n) => n + 1);
}
