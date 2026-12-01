/**
 * transcript-dialog-ops.js - the pure steps of the Edit Transcription dialog
 * (components/dialog/TranscriptionEditorModal.svelte): which lines a merge
 * covers, the line lists after merge / split / indent / move / edit, the
 * merged-away block pairs a save reports, and the dialog's key map. No UI, no
 * stores; the dialog applies the results and records its undo history.
 */
import { mergeEditorLines, splitEditorLine, editorLineStatus } from './editor-lines.js';
import { lineHasInk } from './deleted-ink.js';
import { moveLines, moveLinesToEdge } from './move-lines.js';
import { debug } from './debug.js';

/** The indices a merge covers: the ticked lines (two or more), else `startIndex` and the next; null = nothing to merge. */
export function mergeIndices(lineCount, selected, startIndex) {
  if (lineCount < 2) return null;
  if (selected.size >= 2) return Array.from(selected).sort((a, b) => a - b);
  if (startIndex >= lineCount - 1) return null;
  return [startIndex, startIndex + 1];
}

/** The lines with `indices` merged into the first; null when a sketch row is among them (never merged with text). */
export function mergeAt(lines, indices) {
  if (indices.some((i) => lines[i]?.kind)) return null;
  const merged = mergeEditorLines(indices.map((i) => lines[i]));
  const drop = new Set(indices.slice(1));
  return lines.flatMap((line, index) =>
    index === indices[0] ? [merged] : drop.has(index) ? [] : [line]);
}

/** The lines with line `index` split in two; null for a sketch row (its label is not split). */
export function splitAt(lines, index, text1, text2) {
  if (lines[index]?.kind) return null;
  const [line1, line2] = splitEditorLine(lines[index], text1, text2);
  return [...lines.slice(0, index), line1, line2, ...lines.slice(index + 1)];
}

/** Change the indent of the lines at `indices` (a Set) by `delta`, within 0..5. */
export function shiftIndentAt(lines, indices, delta) {
  return lines.map((line, index) => indices.has(index)
    ? { ...line, indentLevel: Math.min(Math.max((line.indentLevel || 0) + delta, 0), 5), userModified: true }
    : line);
}

/** Move `sel` a step (number) or to an edge ('top' / 'bottom'): `{ lines, selected }` (moved lines flagged), or null. */
export function moveSelection(lines, sel, how) {
  const r = typeof how === 'number' ? moveLines(lines, sel, how) : moveLinesToEdge(lines, sel, how);
  if (!r) return null;
  const movedSet = new Set(r.selected);
  return { lines: r.lines.map((l, i) => (movedSet.has(i) ? { ...l, userModified: true } : l)), selected: r.selected };
}

/** A line with its text edited (an existing line becomes modified). Mutates and returns `line`. */
export function applyLineText(line, newText) {
  line.text = newText;
  line.canonical = newText.trim();
  line.userModified = true;
  if (line.blockUuid && line.syncStatus === 'synced') line.syncStatus = 'modified';
  return line;
}

/** `{ deletedBlockUuid, survivingBlockUuid }` for every line a merge folded into another; `original` is the lines the dialog opened with. */
export function collectMergedBlockPairs(edited, original) {
  const pairs = [];
  for (const line of edited) {
    if (line.blocksToDelete && line.blocksToDelete.length > 0 && line.blockUuid) {
      debug(`Processing merge: ${line.blocksToDelete.length} lines merged into ${line.blockUuid}`);
      for (const deletedBlockUuid of line.blocksToDelete) {
        if (deletedBlockUuid !== line.blockUuid) {
          pairs.push({ deletedBlockUuid, survivingBlockUuid: line.blockUuid });
        }
      }
    } else if (line.sourceLines && line.sourceLines.length > 1 && line.blockUuid) {
      for (let i = 1; i < line.sourceLines.length; i++) {
        const originalLine = original[line.sourceLines[i]];
        if (originalLine && originalLine.blockUuid && originalLine.blockUuid !== line.blockUuid) {
          pairs.push({ deletedBlockUuid: originalLine.blockUuid, survivingBlockUuid: line.blockUuid });
        }
      }
    }
  }
  return pairs;
}

/** The header / footer counts, from the same labels the rows show, so they can't disagree. */
export function editorStats(lines, selectedCount) {
  const labels = lines.map(editorLineStatus);
  return {
    totalLines: lines.length,
    selected: selectedCount,
    modified: labels.filter((l) => l === 'modified').length,
    synced: labels.filter((l) => l === 'synced').length,
    newLines: labels.filter((l) => l === 'new').length
  };
}

/** Lines whose ink the footer's choice covers: earlier runs', deleted lines' and lines left empty (deleted at Confirm). */
export function inkLineCount(priorInkCount, deleted, lines) {
  return priorInkCount + deleted.filter(lineHasInk).length
    + lines.filter((l) => (l.text || '').trim() === '' && lineHasInk(l)).length;
}

/** Whether the stroke preview is shown (default yes); a storage failure must not break the editor. */
const PREVIEW_PREF_KEY = 'transcriptEditor.showStrokePreview';
export function loadPreviewPref() {
  try {
    return localStorage.getItem(PREVIEW_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}
export function savePreviewPref(show) {
  try {
    localStorage.setItem(PREVIEW_PREF_KEY, String(show));
  } catch {
    /* preference only */
  }
}

/**
 * The dialog's key map: 'undo' | 'redo' | 'delete' | 'selectAll' | 'merge' | 'indent' | 'outdent' |
 * 'moveUp' | 'moveDown' | 'close', or null for a key it does not handle. The caller's guards
 * (visible, busy, typing targets, a pending delete) come first.
 */
export function dialogKeyAction(event) {
  if (event.ctrlKey || event.metaKey) {
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) return 'undo';
    if ((key === 'z' && event.shiftKey) || key === 'y') return 'redo';
    if (key === 'k' && event.shiftKey) return 'delete';
    if (key === 'a') return 'selectAll';
    if (key === 'j') return 'merge';
    if (event.key === ']') return 'indent';
    if (event.key === '[') return 'outdent';
    return null;
  }
  if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    return event.key === 'ArrowUp' ? 'moveUp' : 'moveDown';
  }
  if (event.key === 'Tab') return event.shiftKey ? 'outdent' : 'indent';
  if (event.key === 'Escape') return 'close';
  return null;
}
