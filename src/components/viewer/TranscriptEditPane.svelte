<!--
  TranscriptEditPane.svelte — Library Edit (the reader's Edit lines…), split out
  of TranscriptPane (v4.0.0) so the pane stays its size.

  Inline structured editor: edit text, Tab / Shift+Tab (or Ctrl+] / Ctrl+[) to
  indent / outdent, Enter splits the line at the cursor (at the end of a line,
  a new line below), Delete (or Backspace on an empty line, or Ctrl+Shift+K)
  deletes the line: a line with children asks Delete line / Delete block, a
  task asks first, and while a deleted saved line had ink an ink choice shows
  (v3.20.0, lib/delete-lines.js, lib/deleted-ink.js). Merge (Ctrl+J) joins the
  ticked lines (or the focused line and the next) into the first
  (lib/editor-lines.js mergeTranscriptLines). Ticked lines move together
  (v3.17.0, lib/move-lines.js): Alt+↑ / Alt+↓, Top / Bottom.

  D3 (v4.0.0): the Edit dialog's keys, Undo / Redo (the dialog's history,
  lib/editor-lines.js startHistory / pushHistory / stepHistory; Ctrl+Z / Ctrl+Y
  outside a text field, where they are the field's own, as in the dialog) and
  Split (lib/viewer/transcript-draft.js splitAt). The button says Save: it
  writes. A failed save keeps the editor open with the error under the toolbar
  (V4-15). Task state isn't edited here (each task line shows its glyph);
  typing `TODO` / `[ ]` / ☐ in front of a plain line makes it a task on save.

  Edits persist through saveTranscriptLines(); dirty state is per page in the
  viewer store. `onClose(savedLines|null)` ends the edit.
-->
<script>
  import { tick, onMount } from 'svelte';
  import { log, markViewerDirtyPage, clearViewerDirtyPage, syncCanvasAfterPageWrite } from '$stores';
  import { confirmDiscard } from '$stores/confirm.js';
  import { pageNameNow } from '$stores/book-aliases.js';
  import { linesToLogseqMarkdown } from '$lib/viewer/transcript-markdown.js';
  import { copyMarkdown } from '$lib/clipboard.js';
  import { deleteLines, deletePrompt } from '$lib/delete-lines.js';
  import { INK_TEXTLESS, linkedLineIds } from '$lib/deleted-ink.js';
  import { getCachedPage } from '$lib/viewer/page-cache.js';
  import { saveTranscriptLines } from '$lib/viewer/save-transcript.js';
  import { mergeTranscriptLines, startHistory, pushHistory, stepHistory } from '$lib/editor-lines.js';
  import { moveLines, moveLinesToEdge } from '$lib/move-lines.js';
  import { isTypingTarget } from '$lib/left-panel.js';
  import {
    blankLine, cloneLines, indentAt, outdentAt, swapAt, siblingSlot, insertAt, mergeIndices, tickedIndices, deletedBaseIds,
    splitPoint, splitAt
  } from '$lib/viewer/transcript-draft.js';
  import TranscriptEditList from './TranscriptEditList.svelte';
  import TranscriptEditToolbar from './TranscriptEditToolbar.svelte';

  /** The saved lines Edit opens on. */
  export let lines = [];
  export let book;
  export let page;
  export let pageKey;
  /** (savedLines|null) => void: null when cancelled */
  export let onClose = () => {};

  let saving = false;
  let dirty = false;
  let saveError = '';
  /** @type {TranscriptEditList} */
  let list;
  let selectedIds = new Set();
  let draft = cloneLines(lines);
  if (!draft.length) draft = [blankLine()];
  /** the lines Edit opened on (task state on save: keepDiskTaskState) */
  const base = cloneLines(lines);
  let history = startHistory({ lines: draft, deleted: [] });
  let activeIndex = -1;
  let pendingDelete = null;
  let deletedInk = INK_TEXTLESS;
  /** Lines with linked ink when Edit opened (the reader's cached doc); null until read. */
  let inkedLines = null;
  $: inkCount = deletedBaseIds(draft, base).filter((id) => !inkedLines || inkedLines.has(id)).length;

  onMount(() => {
    const opened = pageKey;
    getCachedPage(book, page).then((doc) => { if (pageKey === opened) inkedLines = linkedLineIds(doc?.strokes); })
      .catch(() => {});   // unknown: every deleted saved line counts
  });

  function setDirty(v) {
    dirty = v;
    if (v) markViewerDirtyPage(pageKey);
    else clearViewerDirtyPage(pageKey);
  }

  /** Record the draft as one undo step (a text edit is recorded when its line loses focus). */
  function record() {
    history = pushHistory(history, { lines: draft, deleted: [] });
  }

  function step(delta) {
    record();
    const r = stepHistory(history, delta);
    if (!r) return;
    history = r.history;
    draft = r.state.lines;
    const ids = new Set(draft.map((l) => l.id));
    selectedIds = new Set([...selectedIds].filter((id) => ids.has(id)));
    activeIndex = -1;
    pendingDelete = null;
    setDirty(history.at > 0);
  }

  export async function cancel() {
    if (dirty && !(await confirmDiscard('Your edits to this transcript aren’t saved.'))) return;
    setDirty(false);
    onClose(null);
  }

  async function save() {
    saving = true;
    saveError = '';
    try {
      const result = await saveTranscriptLines(book, page, draft, { base, deletedInk });
      if (!result || result.success === false) throw new Error((result && result.error) || 'save failed');
      // The same page loaded in the Editor follows the deleted lines' ink.
      syncCanvasAfterPageWrite(book, page, result);
      // As written: a task change made since Edit opened is kept, not the draft's copy.
      const saved = cloneLines(result.lines || draft);
      setDirty(false);
      const count = saved.filter((l) => l.text.trim() !== '').length;
      log(`Saved transcript of ${pageNameNow(book, page)} (${count} line${count === 1 ? '' : 's'})`, 'success');
      onClose(saved);
    } catch (e) {
      // V4-15: the editor stays open, the draft kept, the reason where the Save was clicked.
      saveError = `Not saved: ${e.message}. Your edits are still here; try Save again.`;
      log(`Transcript save failed for ${pageNameNow(book, page)}: ${e.message}`, 'error');
    } finally {
      saving = false;
    }
  }

  const copy = () => copyMarkdown(linesToLogseqMarkdown(draft), `transcript of ${pageNameNow(book, page)}`, log);

  /** Take a new draft (null = no change), record it, mark dirty, then focus line `focusAt`. */
  async function apply(next, focusAt = null) {
    if (!next) return false;
    record();
    draft = next;
    record();
    setDirty(true);
    await tick();
    if (focusAt != null) list?.focusRow(focusAt);
    return true;
  }
  const indentLine = (i) => apply(indentAt(draft, i));
  const outdentLine = (i) => apply(outdentAt(draft, i));
  async function moveTicked(how) {
    const sel = tickedIndices(draft, selectedIds);
    const r = typeof how === 'number' ? moveLines(draft, sel, how) : moveLinesToEdge(draft, sel, how);
    if (!r) return;
    const focusId = activeIndex >= 0 ? draft[activeIndex]?.id : null;
    await apply(r.lines);
    const at = focusId ? draft.findIndex((l) => l.id === focusId) : -1;
    if (at >= 0) list?.focusRow(at);
    list?.scrollRow(r.selected[0]);
  }
  const movesGroup = (i) => selectedIds.size > 1 && selectedIds.has(draft[i]?.id);
  function moveLine(i, dir) {
    if (movesGroup(i)) return moveTicked(dir);
    return apply(swapAt(draft, i, dir), i + dir);
  }
  /** Enter: split at the cursor inside the text; at its end (or an empty line) a new line below. */
  function enterAt(i, cursor) {
    const t = draft[i]?.text || '';
    if (Number.isInteger(cursor) && cursor > 0 && cursor < t.length) {
      const r = splitAt(draft, i, cursor);
      if (r) return apply(r.lines, r.at);
    }
    return apply(insertAt(draft, i + 1, blankLine(draft[i]?.indentLevel || 0)), i + 1);
  }
  /** The toolbar's Split: at the cursor, else near the middle (as the dialog's split). */
  function splitLine(i = activeIndex, cursor = null) {
    if (i < 0) return;
    const r = splitAt(draft, i, splitPoint(draft[i]?.text, cursor));
    if (r) apply(r.lines, r.at);
  }
  function addBlock() {
    const slot = siblingSlot(draft, activeIndex);
    return apply(insertAt(draft, slot.at, blankLine(slot.indentLevel)), slot.at);
  }
  function deleteLine(i) {
    if (!draft[i]) return;
    const ask = deletePrompt(draft, [i]);
    if (ask) pendingDelete = ask;
    else applyDelete([i], false);
  }
  function applyDelete(indices, block) {
    pendingDelete = null;
    const r = deleteLines(draft, indices, { block });
    const gone = new Set(r.removed.map((l) => l.id));
    selectedIds = new Set([...selectedIds].filter((id) => !gone.has(id)));
    return apply(r.lines.length ? r.lines : [blankLine()], Math.max(0, indices[0] - 1));
  }
  function toggleSelect(id) {
    const next = new Set(selectedIds);
    next.has(id) ? next.delete(id) : next.add(id);
    selectedIds = next;
  }
  function merge() {
    const indices = mergeIndices(draft, selectedIds, activeIndex);
    if (indices.length < 2) return;
    selectedIds = new Set();
    return apply(mergeTranscriptLines(draft, indices), indices[0]);
  }
  $: canMerge = mergeIndices(draft, selectedIds, activeIndex).length >= 2;
  $: canSplit = activeIndex >= 0 && !draft[activeIndex]?.kind && splitPoint(draft[activeIndex]?.text) > 0;
  $: canUndo = history.at > 0 || dirty;
  $: canRedo = history.at < history.steps.length - 1;

  // The dialog's Ctrl+Z / Ctrl+Y: outside a text field (inside, they are the field's own).
  function onKey(e) {
    if (e.defaultPrevented || e.isComposing || !(e.ctrlKey || e.metaKey) || isTypingTarget(e.target)) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); step(-1); }
    else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); step(1); }
  }
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="tep" on:keydown={onKey}>
  <div class="tp-toolbar">
    <span class="tp-title">Transcript</span>
    <div class="tp-actions">
      <TranscriptEditToolbar {activeIndex} lineCount={draft.length} ticked={selectedIds.size} {canMerge} {canSplit}
        {canUndo} {canRedo} {saving}
        onAdd={addBlock} onDelete={() => deleteLine(activeIndex)} onMerge={merge} onSplit={() => splitLine()} onMove={moveTicked}
        onUndo={() => step(-1)} onRedo={() => step(1)} onCopy={copy} onSave={save} onCancel={cancel} />
    </div>
  </div>
  {#if saveError}<p class="tep-error" role="alert">{saveError}</p>{/if}
  <div class="tp-body">
    <TranscriptEditList bind:this={list} bind:draft bind:deletedInk {selectedIds} {inkCount} {pendingDelete} {book} pageId={page}
      onEdit={() => setDirty(true)} onFocus={(i) => (activeIndex = i)}
      onBlur={(i) => { record(); if (activeIndex === i) activeIndex = -1; }} onToggle={toggleSelect}
      onMove={moveLine} onIndent={indentLine} onOutdent={outdentLine} onEnter={enterAt}
      onDelete={deleteLine} onMerge={merge} onChooseDelete={applyDelete} onCancelDelete={() => (pendingDelete = null)} />
  </div>
</div>

<style>
  .tep { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .tep-error {
    margin: 0;
    padding: 6px 14px;
    background: var(--error-fill);
    border-bottom: 1px solid color-mix(in srgb, var(--error) 35%, transparent);
    color: var(--error);
    font-size: 12.5px;
  }
</style>
