<!--
  TranscriptEditList.svelte — Library Edit's rows (TranscriptPane): the hint,
  the ink choice for deleted lines (v3.20.0, while a deleted saved line had
  ink), one TranscriptEditRow per draft line with its keys, and the delete
  prompt. Owns no draft: every edit is a callback the pane applies.
-->
<script>
  import { taskStateOf } from '$lib/tasks.js';
  import TranscriptEditRow from './TranscriptEditRow.svelte';
  import DeleteLinesPrompt from '../dialog/DeleteLinesPrompt.svelte';
  import DeletedInkChoice from '../dialog/DeletedInkChoice.svelte';

  /** @type {Array<{id: string, text: string, indentLevel: number}>} (bound: rows edit `text`) */
  export let draft = [];
  /** ids of the ticked lines */
  export let selectedIds = new Set();
  /** How many deleted saved lines had ink; 'textless' | 'retry' (bound). */
  export let inkCount = 0;
  export let deletedInk;
  /** deletePrompt()'s result while Delete is asking, else null */
  export let pendingDelete = null;
  export let onEdit = () => {};
  export let onFocus = (i) => {};
  export let onBlur = (i) => {};
  export let onToggle = (id) => {};
  /** (i, dir: -1 | 1) */
  export let onMove = () => {};
  export let onIndent = (i) => {};
  export let onOutdent = (i) => {};
  /** (i, cursor) Enter: split at the cursor, or a new line below at the end */
  export let onEnter = (i, cursor) => {};
  export let onDelete = (i) => {};
  export let onMerge = () => {};
  /** (indices, block) */
  export let onChooseDelete = () => {};
  export let onCancelDelete = () => {};
  /** The page, for sketch rows' thumbnails (v3.24.0). */
  export let book = null;
  export let pageId = null;

  /** @type {Array<TranscriptEditRow>} */
  let rows = [];
  export function focusRow(i) { rows[i]?.focus(); }
  export function scrollRow(i) { rows[i]?.scrollIntoView?.({ block: 'nearest' }); }

  // The Edit dialog's keys (v4.0.0, D3): Ctrl+J merge, Ctrl+] / Ctrl+[ indent / outdent,
  // Ctrl+Shift+K delete, Alt+↑ / ↓ move, Tab / Shift+Tab; plus Enter (split / new line).
  function onKey(e, i) {
    // Mid-IME, Enter / Backspace belong to the composition.
    if (e.isComposing) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && (e.key === 'j' || e.key === 'J')) {
      e.preventDefault();
      onMerge();
    } else if (ctrl && (e.key === ']' || e.key === '[')) {
      e.preventDefault();
      e.key === ']' ? onIndent(i) : onOutdent(i);
    } else if (ctrl && e.shiftKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (draft.length > 1) onDelete(i);
    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.altKey) {
      e.preventDefault();
      onMove(i, e.key === 'ArrowUp' ? -1 : 1);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      e.shiftKey ? onOutdent(i) : onIndent(i);
    } else if (e.key === 'Enter' && !e.shiftKey && !ctrl) {
      e.preventDefault();
      onEnter(i, e.target && Number.isInteger(e.target.selectionStart) && e.target.selectionStart === e.target.selectionEnd
        ? e.target.selectionStart : null);
    } else if (e.key === 'Backspace' && draft[i].text === '' && draft.length > 1) {
      e.preventDefault();
      onDelete(i);
    }
  }
</script>

<div class="tp-edit-hint">Tab / Shift+Tab (Ctrl+] / Ctrl+[) to indent · Alt+↑ / Alt+↓ to reorder (ticked lines move together) · Enter splits at the cursor (a new line at the end) · tick lines and Merge (Ctrl+J) to join them · Ctrl+Shift+K deletes</div>
{#if inkCount > 0}<div class="tp-ink"><DeletedInkChoice bind:value={deletedInk} count={inkCount} /></div>{/if}
{#each draft as line, i (line.id)}
  <TranscriptEditRow
    bind:text={line.text}
    bind:this={rows[i]}
    indentLevel={line.indentLevel}
    selected={selectedIds.has(line.id)}
    isFirst={i === 0}
    isLast={i === draft.length - 1}
    {onEdit}
    onKey={(e) => onKey(e, i)}
    onFocus={() => onFocus(i)}
    onBlur={() => onBlur(i)}
    onToggleSelect={() => onToggle(line.id)}
    onMoveUp={() => onMove(i, -1)}
    onMoveDown={() => onMove(i, 1)}
    onOutdent={() => onOutdent(i)}
    onIndent={() => onIndent(i)}
    sketch={line.kind && book != null ? { book, pageId, lineId: line.id } : null}
    task={line.kind ? null : taskStateOf(line)}
  />
{/each}
{#if pendingDelete}
  <DeleteLinesPrompt prompt={pendingDelete} onChoose={(block) => onChooseDelete(pendingDelete.indices, block)}
    onCancel={onCancelDelete} />
{/if}

<style>
  .tp-ink { margin-bottom: 10px; padding: 6px 8px; background: var(--attention-fill); border: 1px solid color-mix(in srgb, var(--attention) 35%, transparent); border-radius: var(--radius); color: var(--text-soft); }
  .tp-edit-hint {
    font-size: 12px;
    color: var(--text-soft);
    margin-bottom: 10px;
    padding-bottom: 8px;
    border-bottom: 1px dashed var(--rule-soft);
  }
</style>
