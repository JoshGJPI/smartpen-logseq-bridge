/**
 * UI Store - UI state management
 */
import { writable, derived, get } from 'svelte/store';
import { tick } from 'svelte';
import { compareBookKeys } from '../lib/volumes.js';
import { expandLeftPanel } from './left-panel.js';
import { resolvePanelTab } from '../lib/left-panel.js';
import { destination } from './viewer.js';
import { appendLogEntry, unreadErrorCount, newestSeq } from '../lib/activity-log.js';
import { parseSettingsSection, SETTINGS_SECTION_KEY } from '../lib/settings-sections.js';
import { readString, write } from '../lib/safe-storage.js';

/**
 * The left panel's Search tab (v4.1.0): every page the header search matches, ranked by best match,
 * kept open beside the page in any destination. `open` adds the tab (lib/left-panel.js tabsFor), `text`
 * is its query (session only). Opened from the header's "See all" row / Ctrl Enter (with the header's
 * text), Ctrl+Shift+F in the Editor and the Transcripts tab's link; closed by its ✕.
 */
export const panelSearch = writable({ open: false, text: '' });

/** Bumped to ask the Search tab to focus its input (a counter, so a repeat request fires). */
export const panelSearchFocus = writable(0);

// Active tab in data explorer
// Opens on Dates, alongside the Timeline feed the right pane opens on.
// 'strokes' | 'transcription' | 'saved-pages' | 'books' | 'dates' | 'contents'
export const activeTab = writable('dates');

/**
 * The tab the left panel shows: `activeTab` when it belongs to the current
 * destination's set (lib/left-panel.js CONTEXT_TABS), else that set's first
 * tab. Derived, so a request made before a navigation lands (the ink click
 * sets 'dates' and opens the Timeline) still shows, and nothing is rewritten.
 */
export const panelTab = derived([destination, activeTab, panelSearch], ([$destination, $activeTab, $search]) =>
  resolvePanelTab($destination, $activeTab, { search: $search.open })
);

// Canvas zoom level
export const canvasZoom = writable(1);

// Log messages
export const logMessages = writable([]);

// Book selection dialog state
export const bookSelectionDialog = writable({
  isOpen: false,
  books: [],
  onConfirm: () => {},
  onCancel: () => {}
});

// Activity log dialog state. The log moved out of the left panel's tabs in
// v2.7 — it is a troubleshooting tool now, not something to keep on screen —
// and opens from Settings → Maintenance instead.
export const showActivityLogDialog = writable(false);

// SVG export dialog state
export const svgExportDialog = writable({
  isOpen: false,
  strokes: [],
  pageGroups: []
});

// Bluetooth device picker state
export const bluetoothPicker = writable({
  isOpen: false,
  devices: [],
  selectedDeviceId: null,
  status: 'scanning', // 'scanning' | 'connecting' | 'connected' | 'error'
  error: null
});

// The log keeps MAX_LOG_ENTRIES (lib/activity-log.js; 300 since v4.0.0, was 50). Each entry has a
// rising `seq`, so "errors since the log was last opened" (the red dot on ⚙) is a number compare.
let logIdCounter = 0;

/**
 * Add a log message
 * @param {string} message 
 * @param {'info' | 'success' | 'warning' | 'error'} level 
 */
export function log(message, level = 'info') {
  const time = new Date().toLocaleTimeString();
  const seq = ++logIdCounter;
  // Timestamp plus counter: Date.now() alone can repeat.
  const entry = { time, message, level, seq, id: `${Date.now()}-${seq}` };
  logMessages.update((logs) => appendLogEntry(logs, entry));
  // Also to the console (dev tools), unchanged.
  console.log(`[${level.toUpperCase()}] ${message}`);
}

/** The newest log seq the user has seen (the Activity log opened, in the dialog or in Settings). */
export const logSeenSeq = writable(0);

/** Errors logged since the Activity log was last opened: the red dot on ⚙ (V4-15). */
export const unreadLogErrors = derived([logMessages, logSeenSeq], ([$log, $seen]) => unreadErrorCount($log, $seen));

/** Mark everything in the log as seen. */
export function markLogSeen() {
  logSeenSeq.set(newestSeq(get(logMessages)));
}

/**
 * Switch to a specific tab
 * @param {string} tab 
 */
export function setActiveTab(tab) {
  activeTab.set(tab);
}

/**
 * Set canvas zoom
 * @param {number} level 
 */
export function setCanvasZoom(level) {
  canvasZoom.set(Math.max(0.25, Math.min(10, level)));
}

/**
 * Clear log messages
 */
export function clearLog() {
  logMessages.set([]);
}

/**
 * Open the activity log dialog
 */
export function openActivityLogDialog() {
  showActivityLogDialog.set(true);
}

// Whatever opens the dialog (Settings, a toast's "Activity log"), what it shows has been seen,
// including entries logged while it stays open.
showActivityLogDialog.subscribe((open) => {
  if (open) markLogSeen();
});

/* Settings (v4.0.0, V4-16: a sectioned modal) and the Keyboard shortcuts sheet (V4-24). */

/** The Settings modal is open. */
export const settingsOpen = writable(false);

/** The section Settings shows; remembered per viewer (lib/settings-sections.js). */
export const settingsSection = writable(parseSettingsSection(readString(SETTINGS_SECTION_KEY)));

/** Show a Settings section (and remember it). */
export function setSettingsSection(id) {
  const next = parseSettingsSection(id);
  write(SETTINGS_SECTION_KEY, next);
  settingsSection.set(next);
}

/** Open Settings, optionally on a section. */
export function openSettings(section = null) {
  if (section) setSettingsSection(section);
  settingsOpen.set(true);
}

export function closeSettings() {
  settingsOpen.set(false);
}

/** The Keyboard shortcuts sheet (press ?, or from Settings). */
export const shortcutsOpen = writable(false);

export function openShortcuts() {
  shortcutsOpen.set(true);
}

/**
 * Close the activity log dialog
 */
export function closeActivityLogDialog() {
  showActivityLogDialog.set(false);
}

/**
 * Make the left panel visible, optionally on a given tab.
 *
 * For callers where the user asked to see the panel (search, Review, "Change
 * range"). A collapsed panel would otherwise change state nobody can see. Passive
 * callers, such as the Book View ink click (and a Transcribe that ends away from the Editor),
 * use `setActiveTab` instead so a panel the user collapsed stays collapsed.
 * @param {string} [tabId]
 */
export function revealLeftPanel(tabId) {
  expandLeftPanel();
  if (tabId) activeTab.set(tabId);
}

/**
 * Open the panel's Search tab (v4.1.0) and focus its input. `text` (the header's query) replaces the
 * tab's; without it the tab keeps what it had. A collapsed panel is expanded first and the tab is not
 * mounted until Svelte flushes, so the focus request waits a tick (PanelSearch reads the token at mount
 * as its baseline, and focuses on mount too).
 * @param {string} [text]
 */
export async function openPanelSearch(text) {
  panelSearch.update((s) => ({ open: true, text: typeof text === 'string' ? text : s.text }));
  revealLeftPanel('search');
  await tick();
  panelSearchFocus.update((n) => n + 1);
}

/** Close the Search tab: its query goes, and the panel shows its destination's first tab. */
export function closePanelSearch() {
  panelSearch.set({ open: false, text: '' });
}

/**
 * Show the Transcripts panel (review only since v4.1.0).
 */
export function openTranscriptReview() {
  revealLeftPanel('transcription');
}

/**
 * Open book selection dialog
 * @param {Array} books - Array of book objects from pen
 * @returns {Promise<Array>} Promise that resolves with selected books or rejects if cancelled
 */
export function openBookSelectionDialog(books) {
  return new Promise((resolve, reject) => {
    bookSelectionDialog.set({
      isOpen: true,
      books,
      onConfirm: (selectedBooks) => {
        bookSelectionDialog.set({
          isOpen: false,
          books: [],
          onConfirm: () => {},
          onCancel: () => {}
        });
        resolve(selectedBooks);
      },
      onCancel: () => {
        bookSelectionDialog.set({
          isOpen: false,
          books: [],
          onConfirm: () => {},
          onCancel: () => {}
        });
        reject(new Error('User cancelled'));
      }
    });
  });
}

/**
 * Open Bluetooth device picker dialog
 */
export function openBluetoothPicker() {
  bluetoothPicker.set({
    isOpen: true,
    devices: [],
    selectedDeviceId: null,
    status: 'scanning',
    error: null
  });
}

/**
 * Update Bluetooth picker devices
 * @param {Array} devices - Array of discovered devices
 */
export function updateBluetoothDevices(devices) {
  bluetoothPicker.update(state => ({
    ...state,
    devices
  }));
}

/**
 * Set Bluetooth picker status
 * @param {'scanning' | 'connecting' | 'connected' | 'error'} status
 * @param {string|null} error - Error message if status is 'error'
 */
export function setBluetoothStatus(status, error = null) {
  bluetoothPicker.update(state => ({
    ...state,
    status,
    error
  }));
}

/**
 * Close Bluetooth device picker
 */
export function closeBluetoothPicker() {
  bluetoothPicker.set({
    isOpen: false,
    devices: [],
    selectedDeviceId: null,
    status: 'scanning',
    error: null
  });
}

/**
 * Open SVG export dialog with strokes grouped by page
 * @param {Array} strokeList - Strokes to export
 */
export function openSvgExportDialog(strokeList) {
  // Group strokes by book-page
  const groupMap = new Map();
  strokeList.forEach(stroke => {
    const pi = stroke.pageInfo;
    if (!pi || pi.book === undefined || pi.page === undefined) return;
    const key = `${pi.book}-${pi.page}`;
    if (!groupMap.has(key)) {
      groupMap.set(key, { book: pi.book, page: pi.page, key, strokes: [] });
    }
    groupMap.get(key).strokes.push(stroke);
  });

  // Book key order (NCode book, then volume) — `a.book - b.book` is NaN for a
  // volume key like "388v2".
  const pageGroups = Array.from(groupMap.values()).sort(
    (a, b) => compareBookKeys(a.book, b.book) || (a.page - b.page)
  );

  svgExportDialog.set({ isOpen: true, strokes: strokeList, pageGroups });
}

/**
 * Close SVG export dialog
 */
export function closeSvgExportDialog() {
  svgExportDialog.set({ isOpen: false, strokes: [], pageGroups: [] });
}
