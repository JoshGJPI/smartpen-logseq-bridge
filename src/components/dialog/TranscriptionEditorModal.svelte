<!--
  TranscriptionEditorModal.svelte - The Edit Transcription dialog: one column
  of editable lines (TranscriptEditorLines), its header, toolbar and footer
  (TranscriptEditorHeader / Toolbar / Footer) and, beside it, the page's
  handwriting (TranscriptStrokePreview). Existing lines are edited in place by
  id; Confirm hands the lines back to the caller and writes nothing itself.
  Ticked lines (else the focused line) move up / down / to the top or bottom as
  a group (lib/move-lines.js; Alt+↑ / Alt+↓), and are deleted (v3.20.0,
  lib/delete-lines.js; Ctrl+Shift+K, or Backspace on an empty line): a line
  with children asks Delete line or Delete block, a task asks first. A line
  left empty is deleted the same way at Confirm (only itself). While a
  deleted line had ink, the footer asks what happens to it (lib/deleted-ink.js),
  and Confirm hands that choice and the deleted lines to the caller.
-->
<script>
  import { debug } from '$lib/debug.js';
  import {
    detectMergeSuggestions,
    deleteEditorLines, deletedLinesForSave, emptiedLines, startHistory, pushHistory, stepHistory
  } from '$lib/editor-lines.js';
  import { deletePrompt } from '$lib/delete-lines.js';
  import { INK_TEXTLESS } from '$lib/deleted-ink.js';
  import {
    mergeIndices, mergeAt, splitAt, shiftIndentAt, moveSelection, applyLineText,
    collectMergedBlockPairs, dialogKeyAction, editorStats, inkLineCount, loadPreviewPref, savePreviewPref
  } from '$lib/transcript-dialog-ops.js';
  import { isTypingTarget } from '$lib/left-panel.js';
  import { createEventDispatcher } from 'svelte';
  import { reassignStrokes } from '$stores/strokes.js';
  import TranscriptStrokePreview from './TranscriptStrokePreview.svelte';
  import TranscriptEditorLines from './TranscriptEditorLines.svelte';
  import TranscriptEditorToolbar from './TranscriptEditorToolbar.svelte';
  import TranscriptEditorHeader from './TranscriptEditorHeader.svelte';
  import { confirmDiscard } from '$stores/confirm.js';
  import TranscriptEditorFooter from './TranscriptEditorFooter.svelte';
  import DeleteLinesPrompt from './DeleteLinesPrompt.svelte';

  export let book;
  export let page;
  /**
   * Unique-within-book page id including any letter suffix (e.g. "151b").
   * Only the stroke preview needs it — it is the read key for the PageDoc when
   * the page isn't on the canvas. Defaults to `page` for callers that have no
   * suffix to give.
   */
  export let pageId = null;
  export let lines = []; // Array of line objects (merged: existing + new MyScript)
  /**
   * Ncode anchor for the incoming MyScript batch, when this modal is confirming
   * one. Passed straight to the preview; only lines flagged `fromBatch` use it.
   */
  export let batchOriginY = null;
  export let visible = false;
  /** The ink choice to start on (a reopened run keeps its earlier one). */
  export let deletedInk = INK_TEXTLESS;
  /** Lines with ink deleted when this run was confirmed before (the choice covers them too). */
  export let priorInkCount = 0;
  /** The commit button's label (v3.32.0): 'Save' when the caller writes to disk, 'Apply' when it only stages. */
  export let confirmLabel = 'Apply';
  /** false: the host closes the dialog itself once its save worked, and shows `error` when it didn't. */
  export let closeOnSave = true;
  export let error = '';
  /** The host's save is running (closeOnSave false): Save, Cancel, Escape and the backdrop wait for it. */
  export let busy = false;

  const dispatch = createEventDispatcher();

  // Local state for editing
  let editedLines = [];
  /** Lines removed by Delete, in the order deleted (part of the undo history). */
  let deleted = [];
  let selectedIndices = new Set();
  let history = startHistory({ lines: [], deleted: [] });
  /** What Delete is asking (DeleteLinesPrompt), or null. */
  let pendingDelete = null;
  let inkChoice = deletedInk;

  // Which line the stroke preview is showing. Set by clicking or focusing a row;
  // never by editing, so typing doesn't make the preview jump.
  let focusedIndex = -1;
  let showPreview = loadPreviewPref();
  let previewReloadKey = 0;

  $: previewPageId = pageId != null ? pageId : page;
  $: highlightLine = focusedIndex >= 0 && focusedIndex < editedLines.length
    ? editedLines[focusedIndex]
    : null;

  function togglePreview() {
    showPreview = !showPreview;
    savePreviewPref(showPreview);
  }

  // Initialize edited lines when modal opens
  $: if (visible && lines) {
    initializeEditor();
  }

  function initializeEditor() {
    editedLines = lines.map((line, index) => ({
      ...line,
      id: `line-${index}`,
      originalIndex: index,
      userModified: false
    }));
    deleted = [];
    pendingDelete = null;
    inkChoice = deletedInk;
    selectedIndices = new Set();
    focusedIndex = -1;
    previewReloadKey++;
    history = startHistory({ lines: editedLines, deleted });
  }

  /**
   * Record the current lines for undo / redo. A call that changed nothing
   * (leaving a line without typing) adds no step, so one Undo is one change.
   */
  function addToHistory() {
    history = pushHistory(history, { lines: editedLines, deleted });
  }

  // Merge the ticked lines (two or more), else `startIndex` with the next line.
  function mergeLines(startIndex) {
    const indices = mergeIndices(editedLines.length, selectedIndices, startIndex);
    const merged = indices && mergeAt(editedLines, indices);
    if (!merged) return;
    editedLines = merged;
    selectedIndices = new Set();
    focusedIndex = -1;   // indices shifted — a stale focus would point elsewhere
    addToHistory();
  }

  // Split a line at cursor position
  function splitLine(index, splitText1, splitText2) {
    const split = splitAt(editedLines, index, splitText1, splitText2);
    if (!split) return;
    editedLines = split;
    focusedIndex = -1;   // a line was inserted — later indices shifted
    addToHistory();
  }

  /**
   * Delete the ticked lines, else `index` (the focused line when not given).
   * Asks first when deletePrompt says so (a line with children, a task).
   */
  function requestDelete(index = null) {
    const ticked = index == null && selectedIndices.size > 0;
    const at = index ?? focusedIndex;
    const indices = ticked ? [...selectedIndices] : at >= 0 && at < editedLines.length ? [at] : [];
    if (indices.length === 0) return;
    const ask = deletePrompt(editedLines, indices, { ticked });
    if (ask) pendingDelete = ask;
    else applyDelete(indices, false);
  }

  function applyDelete(indices, block) {
    const r = deleteEditorLines(editedLines, indices, { block });
    editedLines = r.lines;
    deleted = [...deleted, ...r.removed];
    pendingDelete = null;
    selectedIndices = new Set();
    focusedIndex = -1;   // indices shifted
    addToHistory();
  }

  /** Change the indent of the lines at `indices` by `delta`, within 0..5. */
  function shiftIndent(indices, delta) {
    if (indices.size === 0) return;
    editedLines = shiftIndentAt(editedLines, indices, delta);
    addToHistory();
  }

  const indentLines = () => shiftIndent(selectedIndices, 1);
  const outdentLines = () => shiftIndent(selectedIndices, -1);

  // Move the ticked lines (else the focused one) a step (-1 / 1) or to an edge ('top' / 'bottom').
  function moveSelected(how) {
    const sel = selectedIndices.size ? [...selectedIndices] : focusedIndex >= 0 ? [focusedIndex] : [];
    const r = moveSelection(editedLines, sel, how);
    if (!r) return;
    editedLines = r.lines;
    if (selectedIndices.size) selectedIndices = new Set(r.selected);
    else focusedIndex = r.selected[0];
    addToHistory();
  }
  $: canMove = selectedIndices.size > 0 || focusedIndex >= 0;

  /** Step through the undo history (-1 undo, +1 redo). */
  function step(delta) {
    const r = stepHistory(history, delta);
    if (!r) return;
    history = r.history;
    editedLines = r.state.lines;
    deleted = r.state.deleted;
    selectedIndices = new Set();
    focusedIndex = -1;
  }
  const undo = () => step(-1);
  const redo = () => step(1);

  function toggleSelection(index) {
    if (selectedIndices.has(index)) selectedIndices.delete(index);
    else selectedIndices.add(index);
    selectedIndices = selectedIndices;
  }

  function selectAll() {
    selectedIndices = new Set(editedLines.map((_, i) => i));
  }

  // Merge the first suggested pair (detectMergeSuggestions).
  function applySmartMerge() {
    const [first] = mergeSuggestions;
    if (!first) return;
    selectedIndices = new Set(first.indices);
    mergeLines(first.indices[0]);
  }

  function handleLineInput(index, newText) {
    applyLineText(editedLines[index], newText);
    editedLines = editedLines;
  }

  // Confirm: an emptied line is a Delete (v3.20.0): a task asks first, and its
  // ink follows the footer's choice. A line with children loses only itself.
  function handleSave() {
    if (busy) return;
    const { indices, named } = emptiedLines(editedLines, lines);
    if (indices.length) {
      const ask = deletePrompt(named, indices, { ticked: true });
      if (ask) { pendingDelete = { ...ask, thenSave: true }; return; }
      applyDelete(indices, false);
    }
    finishSave();
  }

  // Hand the lines back and close (writes nothing to disk).
  function finishSave() {
    // A merge points the merged-away lines' strokes at the survivor.
    const mergedBlockPairs = collectMergedBlockPairs(editedLines, lines);

    // Reassign strokes from merged-away lines to the survivors (in memory only)
    for (const { deletedBlockUuid, survivingBlockUuid } of mergedBlockPairs) {
      const count = reassignStrokes(deletedBlockUuid, survivingBlockUuid);
      if (count > 0) debug(`Reassigned ${count} strokes from ${deletedBlockUuid} to ${survivingBlockUuid}`);
    }

    // Deleted lines and the ink choice; the caller's save settles their strokes.
    dispatch('save', {
      lines: editedLines, book, page, mergedBlockPairs,
      ...deletedLinesForSave(deleted), deletedInk: inkChoice
    });
    if (closeOnSave) handleClose();
  }

  // Close modal without saving
  function handleClose() {
    visible = false;
    dispatch('close');
  }

  // A stray backdrop click, Escape or the header ✕ asks first once there are edits to lose
  // (V4-02, the in-app confirm); Cancel is an explicit choice and closes at once.
  async function requestClose() {
    if (busy) return;
    if (history.at > 0 && !(await confirmDiscard('Your edits to this transcript aren’t saved.'))) return;
    handleClose();
  }

  // Handle keyboard shortcuts
  function handleKeydown(event) {
    if (!visible || busy || event.defaultPrevented || pendingDelete) return;
    // The page-tags field (footer) keeps its own Tab, Ctrl+A / Z and Escape.
    if (event.target?.closest?.('[data-own-keys]')) return;
    // In a line's text field, select-all and undo/redo are the field's own.
    if (isTypingTarget(event.target) && (event.ctrlKey || event.metaKey) && ['a', 'z', 'y'].includes(event.key.toLowerCase())) return;

    const action = dialogKeyAction(event);
    if (!action) return;
    event.preventDefault();
    if (action === 'undo') undo();
    else if (action === 'redo') redo();
    else if (action === 'delete') requestDelete();
    else if (action === 'selectAll') selectAll();
    else if (action === 'merge') { if (selectedIndices.size >= 2) mergeLines(Array.from(selectedIndices)[0]); }
    else if (action === 'indent') indentLines();
    else if (action === 'outdent') outdentLines();
    else if (action === 'moveUp') moveSelected(-1);
    else if (action === 'moveDown') moveSelected(1);
    else if (action === 'close') requestClose();
  }

  $: stats = editorStats(editedLines, selectedIndices.size);
  // Emptied lines are deleted at Confirm, so the choice covers them already.
  $: inkCount = inkLineCount(priorInkCount, deleted, editedLines);

  $: mergeSuggestions = detectMergeSuggestions(editedLines);
</script>

<svelte:window on:keydown={handleKeydown} />

{#if visible}
<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
<div class="modal-backdrop" on:click={requestClose}>
  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
  <div class="modal-container" role="dialog" aria-modal="true" aria-label="Edit transcript" on:click|stopPropagation>
    <TranscriptEditorHeader {book} page={pageId ?? page} {stats} {showPreview} onTogglePreview={togglePreview} onClose={requestClose} />

    <TranscriptEditorToolbar
      canUndo={history.at > 0}
      canRedo={history.at < history.steps.length - 1}
      selectedCount={selectedIndices.size}
      {canMove}
      suggestionCount={mergeSuggestions.length}
      on:undo={undo}
      on:redo={redo}
      on:selectAll={selectAll}
      on:merge={() => mergeLines(Array.from(selectedIndices)[0])}
      on:delete={() => requestDelete()}
      on:outdent={outdentLines}
      on:indent={indentLines}
      on:move={(e) => moveSelected(e.detail)}
      on:smartMerge={applySmartMerge}
    />

    <div class="modal-body" class:with-preview={showPreview}>
      <TranscriptEditorLines
        {book}
        pageId={previewPageId}
        lines={editedLines}
        {selectedIndices}
        {focusedIndex}
        on:focus={(e) => (focusedIndex = e.detail.index)}
        on:toggle={(e) => toggleSelection(e.detail.index)}
        on:input={(e) => handleLineInput(e.detail.index, e.detail.text)}
        on:commit={addToHistory}
        on:merge={(e) => mergeLines(e.detail.index)}
        on:split={(e) => splitLine(e.detail.index, e.detail.text1, e.detail.text2)}
        on:outdent={(e) => shiftIndent(new Set([e.detail.index]), -1)}
        on:indent={(e) => shiftIndent(new Set([e.detail.index]), 1)}
        on:delete={(e) => requestDelete(e.detail.index)}
      />

      {#if showPreview}
        <TranscriptStrokePreview
          {book}
          pageId={previewPageId}
          {highlightLine}
          {batchOriginY}
          reloadKey={previewReloadKey}
        />
      {/if}
    </div>

    <TranscriptEditorFooter {book} pageId={previewPageId} lines={editedLines} {stats} {inkCount}
      bind:deletedInk={inkChoice} {confirmLabel} {error} {busy} onCancel={handleClose} onConfirm={handleSave} />
  </div>
</div>
{#if pendingDelete}
  <DeleteLinesPrompt prompt={pendingDelete}
    onChoose={(block) => { const then = pendingDelete.thenSave; applyDelete(pendingDelete.indices, block); if (then) finishSave(); }}
    onCancel={() => (pendingDelete = null)} />
{/if}
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
    backdrop-filter: blur(2px);
  }

  .modal-container {
    background: var(--bg-primary);
    border-radius: 12px;
    width: 92vw;
    max-width: 1440px;
    height: 88vh;
    display: flex;
    flex-direction: column;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
    border: 1px solid var(--border);
  }

  /* Body — transcript column, optionally beside the stroke preview */
  .modal-body {
    flex: 1;
    overflow: hidden;
    display: flex;
    flex-direction: row;
    min-height: 0;
  }

  .modal-body.with-preview :global(.preview) {
    flex: 0 0 42%;
    max-width: 620px;
  }
</style>
