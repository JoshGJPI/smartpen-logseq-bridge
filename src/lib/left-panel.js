/**
 * Pure helpers for the collapsible left panel (reading-first package B).
 *
 * The store (`stores/left-panel.js`) owns the state and the persistence; the
 * decisions that can be wrong without anyone noticing live here, where they can
 * be tested without a DOM: how a stored value is read, and whether a keypress is
 * the collapse shortcut.
 */

/** localStorage key for the collapsed flag. */
export const LEFT_PANEL_KEY = 'smartpen-left-panel-collapsed';

/**
 * Read the stored flag. Anything but an explicit collapsed marker means
 * expanded, so a missing, corrupt or hand-edited value can never leave the
 * panel hidden with no obvious way back.
 * @param {string|null|undefined} raw
 * @returns {boolean} true when the panel should start collapsed
 */
export function parseCollapsed(raw) {
  return raw === '1';
}

/** The Editor's own flag (Field Book): its panel opens and closes apart from the reading views'. */
export const EDITOR_PANEL_KEY = 'smartpen-left-panel-editor-collapsed';

/**
 * As parseCollapsed, for the Editor: closed unless it was opened, so the canvas starts with the room. Closed is safe as
 * the fallback there, since the Editor's rail of icons never goes away.
 * @param {string|null|undefined} raw
 */
export function parseEditorCollapsed(raw) {
  return raw !== '0';
}

/** @param {boolean} collapsed */
export function serializeCollapsed(collapsed) {
  return collapsed ? '1' : '0';
}

/**
 * True when the event target is somewhere the user is typing, so a bare
 * character key belongs to that field and not to a shortcut.
 * @param {EventTarget|null|undefined} el
 */
export function isTypingTarget(el) {
  if (!el || typeof el !== 'object') return false;
  const tag = typeof el.tagName === 'string' ? el.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (el.isContentEditable === true) return true;
  // isContentEditable is not implemented everywhere (and an ancestor can supply
  // it), so also read the attribute: "", "true" and "plaintext-only" all edit.
  const attr = typeof el.getAttribute === 'function' ? el.getAttribute('contenteditable') : null;
  return attr !== null && attr !== undefined && attr.toLowerCase() !== 'false';
}

/**
 * True while a modal dialog is on screen (any element with aria-modal="true").
 * Window-level shortcuts stand down then: the dialog owns the keyboard, and a
 * key acting on the page behind it would change what the dialog is about.
 * @param {Document} [doc]
 */
export function modalOpen(doc = typeof document !== 'undefined' ? document : null) {
  return !!(doc && doc.querySelector('[aria-modal="true"]'));
}

/**
 * Is this keydown the "toggle the left panel" shortcut? Two keys do it:
 * - a bare `[` (never with Ctrl/Alt/Meta: Ctrl+[ is outdent in the transcript editor, and Alt/Meta
 *   combos belong to the OS);
 * - Ctrl L (v4.11.0; Cmd L too, never with Shift or Alt). Nothing else in the app or the Electron menu
 *   uses it, and there is no address bar for it to focus. `code` is read too, so a layout whose L key
 *   types another letter still works.
 * Both: never while typing, never mid-IME, and never when something else already handled the key.
 * @param {KeyboardEvent} e
 */
export function isPanelToggleKey(e) {
  if (!e || e.isComposing || e.defaultPrevented) return false;
  const mod = !!(e.ctrlKey || e.metaKey);
  const bracket = e.key === '[' && !mod && !e.altKey;
  const ctrlL = mod && !e.altKey && !e.shiftKey
    && ((typeof e.key === 'string' && e.key.toLowerCase() === 'l') || e.code === 'KeyL');
  if (!bracket && !ctrlL) return false;
  return !isTypingTarget(e.target);
}

/**
 * Ctrl Shift F outside the Editor: open the Search tab (the Editor's canvas has its own handler,
 * lib/editor-keys.js 'find-all', for the same keys). Works while typing, as Ctrl K does.
 * @param {KeyboardEvent} e
 */
export function isSearchTabKey(e) {
  if (!e || e.isComposing || e.defaultPrevented) return false;
  return !!(e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey
    && typeof e.key === 'string' && e.key.toLowerCase() === 'f';
}

/* ------------------------------------------------------------------
 * Contextual tabs (reading-first package C). The panel shows the tabs that
 * belong to the destination on the right: reading tools beside the Library,
 * capture tools beside the Editor. The Timeline has none since the Field Book
 * look: it uses the full width (`frameFor` below). Transcripts (review a
 * MyScript run, search saved transcripts) is the Editor's only since v3.14.0:
 * outside it Review had nothing to show, and the header search covers saved
 * transcripts with the same matching. Its openers (Ctrl+Shift+F on the canvas,
 * a finished transcription run) are all in the Editor, and the global search
 * offers "Browse every transcript" only there.
 *
 * Ids are the long-standing `setActiveTab` ids plus 'contents' (the Library's
 * table of contents), plus 'search' while the Search tab is open (v4.1.0,
 * every destination; Transcripts is review only since then). 'books' is in no set any more (its content moved to
 * Settings → Notebooks); a stored or requested id outside the current set
 * shows that set's first tab instead.
 * ------------------------------------------------------------------ */

export const CONTEXT_TABS = {
  // 'contents' follows the Library view (v3.14.0, LibraryNav): the notebook
  // contents, the Tasks view's groups, or every tag beside a tag's page.
  library: ['contents'],
  timeline: [],
  // Pages stays with the Editor: it loads onto the canvas (Import, Import all)
  // and its cards carry Export to graph, Edit structure and Reset transcript,
  // which have no other home yet. Dates left the Editor in v3.10.0: loading by
  // date (session, day, range) is the Timeline's, which then opens the Editor,
  // and the canvas order it set is on the bar below the canvas.
  editor: ['strokes', 'transcription', 'saved-pages'],
  // Beside an open sheet (docs/SHEETS-SPEC.md); the list of sheets has none.
  sheets: ['sheet-add', 'sheet-items']
};

/**
 * The panel's tabs for a destination. `search` (v4.1.0): the Search tab (every page the header search
 * matches, beside the page) is added at the end, in every destination, while it is open; it closes
 * from its own ✕, so a destination without a search keeps its heading.
 * @param {string} destination 'library' | 'timeline' | 'editor' | 'sheets'
 * @param {{search?: boolean}} [opts]
 */
export function tabsFor(destination, { search = false } = {}) {
  const tabs = CONTEXT_TABS[destination] || CONTEXT_TABS.editor;
  return search ? [...tabs, 'search'] : tabs;
}

/**
 * The tab the panel actually shows: the active one when it belongs here,
 * otherwise this destination's first tab.
 * @param {string} destination
 * @param {string} activeTab
 * @param {{search?: boolean}} [opts]  as tabsFor
 * @returns {string|undefined} undefined where there is no tab (the Timeline without a search)
 */
export function resolvePanelTab(destination, activeTab, opts) {
  const tabs = tabsFor(destination, opts);
  return tabs.includes(activeTab) ? activeTab : tabs[0];
}

/**
 * What the Library's left-panel tab shows (v3.14.0): 'tasks' beside the Tasks
 * view (its groups), 'tags' beside a tag's page, Untagged, the tag manager or
 * the suggestions queue (every tag), else 'contents' (the notebooks). An open
 * page is always read beside the contents, even when it was opened from a tag.
 * @param {{kind: string}|null|undefined} view  `libraryView`
 * @param {boolean} [pageOpen]  a page is open in the reader
 * @returns {'contents'|'tasks'|'tags'}
 */
export function libraryNavKind(view, pageOpen = false) {
  if (pageOpen || !view) return 'contents';
  if (view.kind === 'tasks') return 'tasks';
  if (['tag', 'untagged', 'tags', 'suggestions'].includes(view.kind)) return 'tags';
  return 'contents';
}

/** The tab's label for each libraryNavKind(). "Task groups" since v4.0.0 ("Groups" alone was vague). */
export const LIBRARY_NAV_LABELS = { contents: 'Contents', tasks: 'Task groups', tags: 'Tags' };

/**
 * Does the panel show a heading instead of a tab row (v4.0.0, V4-23)? A row of one tab can't be
 * switched and reads as a tab with its siblings missing, so a destination with one tab (the Library,
 * the Timeline) gets a heading; the Editor keeps its tabs.
 * @param {string[]} tabs
 */
export function panelUsesHeading(tabs) {
  return Array.isArray(tabs) && tabs.length === 1;
}

/**
 * The frame around the right pane (Field Book look). The Timeline and the Tasks view use the full
 * width: no left panel and no pane toolbar, except that the panel shows while the Search tab is open,
 * with that one tab, and goes when it closes. The Editor and the rest of the Library keep their panel,
 * and the toolbar is the Library's. The list of sheets has the full width; an open sheet has the panel. The one place this is decided: App.svelte and LeftPanel both read it.
 * @param {{destination: string, view?: {kind: string}|null, pageOpen?: boolean, search?: boolean, activeTab?: string, sheetOpen?: boolean}} s
 *   `view` is `libraryView`; `pageOpen`: a page is open in the reader (it can be opened from Tasks)
 * @returns {{fullWidth: boolean, panel: boolean, toolbar: boolean, tabs: string[], tab: string|undefined}}
 */
export function frameFor({ destination, view = null, pageOpen = false, search = false, activeTab = '', sheetOpen = false }) {
  const fullWidth = destination === 'timeline'
    || (destination === 'sheets' && !sheetOpen)
    || (destination === 'library' && !pageOpen && libraryNavKind(view) === 'tasks');
  const tabs = fullWidth ? (search ? ['search'] : []) : tabsFor(destination, { search });
  return {
    fullWidth,
    panel: tabs.length > 0,
    toolbar: destination === 'library' && !fullWidth,
    tabs,
    tab: tabs.includes(activeTab) ? activeTab : tabs[0]
  };
}
