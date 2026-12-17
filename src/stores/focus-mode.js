/**
 * Focus mode store (docs/style-refresh/FIELD-BOOK-SPEC.md, slice 4): is the reader in focus mode (session-only: each
 * launch starts out of it), and what it shows beside the pages (kept on this computer). The rules are
 * lib/viewer/focus-mode.js; FocusControl (in BookViewer) is the only one that opens or closes it, so its unsaved-transcript question is
 * always asked. Others ask through `readerActions`.
 */
import { writable } from 'svelte/store';
import { FOCUS_PARTS_KEY, parseFocusParts } from '../lib/viewer/focus-mode.js';
import { readJson, write } from '../lib/safe-storage.js';

/** True while focus mode fills the window. Set by FocusControl only. */
export const focusMode = writable(false);

/** `{ pages, text, details, single }` */
export const focusParts = writable(parseFocusParts(readJson(FOCUS_PARTS_KEY, null)));

export function setFocusPart(id, on) {
  focusParts.update((p) => {
    if (!(id in p) || p[id] === !!on) return p;
    const next = { ...p, [id]: !!on };
    write(FOCUS_PARTS_KEY, next);
    return next;
  });
}

/**
 * What the mounted reader (BookViewer) offers the toolbar and the pages panel, which are not its children:
 * `{ goToPage(text) => boolean, openFocus() }`, or null while the Library isn't showing.
 */
export const readerActions = writable(null);
