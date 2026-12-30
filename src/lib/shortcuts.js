/**
 * shortcuts.js: the one list of keyboard shortcuts (v4.0.0, V4-24), and the two keys the app shell
 * owns itself: `?` (the Keyboard shortcuts sheet) and Ctrl 1 / 2 / 3 / 4 (Library / Timeline / Editor / Sheets).
 *
 * The sheet (layout/ShortcutsSheet.svelte) renders SHORTCUT_GROUPS and nothing else, so a key added
 * anywhere in the app is listed here or nowhere. The handlers live with their views (App, the reader,
 * StrokeCanvas, the dialogs); this file only describes them.
 *
 * Every window-level key stands down while typing, mid-IME, when another handler already took it
 * (`defaultPrevented`) and under a modal (lib/left-panel.js isTypingTarget / modalOpen).
 */
import { isTypingTarget } from './left-panel.js';

/**
 * Each item: `combos` (one or more key combinations, each an array of key names drawn as <kbd>s,
 * shown joined by " / "), and `label` (what it does, sentence case).
 * @type {Array<{ id: string, title: string, items: Array<{ combos: string[][], label: string }> }>}
 */
export const SHORTCUT_GROUPS = [
  {
    id: 'everywhere',
    title: 'Everywhere',
    items: [
      { combos: [['Ctrl', 'K']], label: 'Search (works from a filter box too)' },
      { combos: [['Ctrl', 'Shift', 'F']], label: 'Open the Search tab' },
      { combos: [['Ctrl', 'Enter']], label: 'In search: list every page in the Search tab' },
      { combos: [['Alt', '←'], ['Alt', '→']], label: 'Back / Forward' },
      { combos: [['Ctrl', '1'], ['Ctrl', '2'], ['Ctrl', '3'], ['Ctrl', '4']], label: 'Library / Timeline / Editor / Sheets' },
      { combos: [['Ctrl', 'L'], ['[']], label: 'Fold / unfold the left panel' },
      { combos: [['Ctrl', 'Z']], label: 'Undo, while a message offers Undo' },
      { combos: [['?']], label: 'This list' }
    ]
  },
  {
    id: 'reader',
    title: 'Library reader',
    items: [
      { combos: [['←'], ['→']], label: 'Turn the page' },
      { combos: [['G']], label: 'Go to page' },
      { combos: [['+'], ['−']], label: 'Zoom in / out' },
      { combos: [['0']], label: 'Fit the page' },
      { combos: [['E']], label: 'Edit the transcript' },
      { combos: [['F']], label: 'Focus mode: only the pages' },
      { combos: [['Esc']], label: 'Clear the marked line' }
    ]
  },
  {
    id: 'focus',
    title: 'Focus mode',
    items: [
      { combos: [['P'], ['[']], label: 'Show or hide the other pages' },
      { combos: [['T']], label: 'Show or hide the transcript' },
      { combos: [['I']], label: 'Show or hide details: dates, project, tags' },
      { combos: [['1']], label: 'One page or two' },
      { combos: [['Esc'], ['F']], label: 'Leave (Esc clears a marked line first)' }
    ]
  },
  {
    id: 'editor',
    title: 'Editor',
    items: [
      { combos: [['Ctrl', 'S']], label: 'Save…' },
      { combos: [['Ctrl', 'Z'], ['Ctrl', 'Y']], label: 'Undo / Redo' },
      { combos: [['Delete'], ['Backspace']], label: 'Delete the selection' },
      { combos: [['Esc']], label: 'Clear the selection (step out of point editing)' },
      { combos: [['Ctrl', 'A']], label: 'Select all' },
      { combos: [['Ctrl', 'D']], label: 'Duplicate the selection' },
      { combos: [['Ctrl', 'F']], label: 'Find a page on the canvas' }
    ]
  },
  {
    id: 'sheets',
    title: 'Sheets',
    items: [
      { combos: [['Ctrl', 'Z'], ['Ctrl', 'Y']], label: 'Undo / Redo on the sheet' },
      { combos: [['+'], ['−']], label: 'Zoom in / out (or Ctrl and the wheel)' },
      { combos: [['0']], label: 'Fit the sheet' },
      { combos: [['←'], ['→'], ['↑'], ['↓']], label: 'Move what is selected 1/8 inch (Shift: 1 inch)' },
      { combos: [['Shift']], label: 'With a click: select one more, or one less. In a drag: keep it straight' },
      { combos: [['Ctrl']], label: 'In a drag: snapping off (on, when every snap is off)' },
      { combos: [['Ctrl', 'A']], label: 'Select everything on the sheet' },
      { combos: [['Ctrl', ']'], ['Ctrl', '[']], label: 'Bring forward / send back (with Shift: to the front / back)' },
      { combos: [['Delete'], ['Backspace']], label: 'Remove what is selected from the sheet' },
      { combos: [['H']], label: 'Hide strokes on the selected item (or double-click it); then, the Hide tool' },
      { combos: [['B'], ['K']], label: 'While hiding strokes: Bring back / Keep only' },
      { combos: [['M']], label: 'Measure on the sheet: click two points (Shift: straight across or down; Ctrl: not on the ink). Again: done' },
      { combos: [['Space']], label: 'Hold it and drag to look around the sheet (or the middle button, or the wheel)' },
      { combos: [['Esc']], label: 'Drop the drag, loop, box or point under way, else done hiding or measuring, else select nothing' }
    ]
  },
  {
    id: 'dialogs',
    title: 'Dialogs',
    items: [
      { combos: [['Esc']], label: 'Close (asks first when something would be lost)' },
      { combos: [['Tab'], ['Shift', 'Tab']], label: 'Edit lines: indent / outdent' },
      { combos: [['Alt', '↑'], ['Alt', '↓']], label: 'Edit lines: move a line' },
      { combos: [['Ctrl', 'J']], label: 'Edit lines: merge' },
      { combos: [['Ctrl', 'Z'], ['Ctrl', 'Y']], label: 'Edit Transcription: undo / redo' },
      { combos: [['Page Up'], ['Page Down']], label: 'Print preview: previous / next sheet' }
    ]
  }
];

/** "Ctrl K / Ctrl Shift F": an item's combos as one line of text (aria labels, tests). */
export function combosText(combos) {
  return (combos || []).map((c) => c.join(' ')).join(' / ');
}

/** Shared stand-down rule for the shell's own keys. */
function standsDown(e) {
  return !e || e.defaultPrevented || e.isComposing || isTypingTarget(e.target);
}

/**
 * Is this keydown `?` (open the shortcuts sheet)? Shift is how `?` is typed, so it is allowed;
 * Ctrl / Alt / Meta are not. The caller also checks modalOpen().
 * @param {KeyboardEvent} e
 */
export function isShortcutsKey(e) {
  if (standsDown(e) || e.key !== '?') return false;
  return !(e.ctrlKey || e.altKey || e.metaKey);
}

const DESTINATION_KEYS = { 1: 'library', 2: 'timeline', 3: 'editor', 4: 'sheets' };

/**
 * Ctrl 1 / 2 / 3 / 4 → 'library' | 'timeline' | 'editor' | 'sheets', else null. Never with Shift / Alt (Ctrl Shift 1
 * types `!` on many layouts) and never while typing. Reads `code` too, so a layout whose digit row
 * needs Shift (AZERTY) still works.
 * @param {KeyboardEvent} e
 */
export function destinationKey(e) {
  if (standsDown(e)) return null;
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return null;
  const fromKey = DESTINATION_KEYS[e.key];
  if (fromKey) return fromKey;
  const m = /^Digit([1234])$/.exec(e.code || '');
  return m ? DESTINATION_KEYS[m[1]] : null;
}
