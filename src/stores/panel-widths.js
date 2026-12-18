/**
 * The panel sizes you dragged (lib/panel-widths.js), remembered in localStorage. An id that isn't here keeps its own
 * default. Written by ui/Resizer.svelte.
 */
import { writable } from 'svelte/store';
import { readJson, write, isPlainObject } from '$lib/safe-storage.js';
import { clampPanel, readPanelWidths } from '$lib/panel-widths.js';

const KEY = 'smartpen-panel-widths';

export const panelWidths = writable(readPanelWidths(readJson(KEY, {}, isPlainObject)));

/** @param {number} [max] what there is room for now */
export function setPanelWidth(id, value, max) {
  const v = clampPanel(id, value, max);
  if (v == null) return;
  panelWidths.update((m) => {
    if (m[id] === v) return m;
    const next = { ...m, [id]: v };
    write(KEY, next);
    return next;
  });
}

/** Back to the panel's own size. */
export function resetPanelWidth(id) {
  panelWidths.update((m) => {
    const { [id]: gone, ...next } = m;
    write(KEY, next);
    return next;
  });
}
