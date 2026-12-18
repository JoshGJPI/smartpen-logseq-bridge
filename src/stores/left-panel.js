/**
 * Left Panel Store — whether the data explorer is collapsed to its rail
 * (reading-first package B), remembered for the Editor apart from the other views (Field Book).
 *
 * A per-viewer convenience, so localStorage and never the data folder. Every
 * storage access is guarded: a blocked or corrupt store must leave the panel
 * at its default and working, not throw during module load.
 *
 * Revealing the panel for a caller that wants the user to see it
 * (`revealLeftPanel`) lives in `ui.js` next to `activeTab`, since it also
 * selects a tab; it builds on `expandLeftPanel` here.
 */
import { writable, derived, get } from 'svelte/store';
import { LEFT_PANEL_KEY, EDITOR_PANEL_KEY, parseCollapsed, parseEditorCollapsed, serializeCollapsed } from '../lib/left-panel.js';
import { viewerMode } from './viewer.js';

function load(key, parse) {
  try {
    return parse(localStorage.getItem(key));
  } catch {
    return parse(null);
  }
}

function persist(key, collapsed) {
  try {
    localStorage.setItem(key, serializeCollapsed(collapsed));
  } catch {
    /* per-viewer convenience: not being able to remember is fine */
  }
}

/**
 * Notebooks open in the Library's contents list. Session-only (tab content is
 * unmounted when collapsed or switched away, so it cannot live in the component).
 */
export const contentsOpenBooks = writable(new Set());

/** @param {string} book @param {boolean} [open] - toggles when omitted */
export function setContentsBookOpen(book, open) {
  contentsOpenBooks.update((set) => {
    const key = String(book);
    const next = new Set(set);
    if (open ?? !set.has(key)) next.add(key); else next.delete(key);
    return next;
  });
}

// Two flags: beside the reading views (open until closed) and beside the Editor's canvas (closed until opened).
const readingCollapsed = writable(load(LEFT_PANEL_KEY, parseCollapsed));
const editorCollapsed = writable(load(EDITOR_PANEL_KEY, parseEditorCollapsed));

/** True when the panel of the view on screen is only its ~48 px rail. */
export const leftPanelCollapsed = derived(
  [viewerMode, readingCollapsed, editorCollapsed],
  ([mode, reading, editor]) => (mode === 'editor' ? editor : reading)
);

/** Of the view on screen. @param {boolean} collapsed */
export function setLeftPanelCollapsed(collapsed) {
  const next = !!collapsed;
  const inEditor = get(viewerMode) === 'editor';
  persist(inEditor ? EDITOR_PANEL_KEY : LEFT_PANEL_KEY, next);
  (inEditor ? editorCollapsed : readingCollapsed).set(next);
}

export function toggleLeftPanel() {
  setLeftPanelCollapsed(!get(leftPanelCollapsed));
}

export function expandLeftPanel() {
  setLeftPanelCollapsed(false);
}

export function collapseLeftPanel() {
  setLeftPanelCollapsed(true);
}
