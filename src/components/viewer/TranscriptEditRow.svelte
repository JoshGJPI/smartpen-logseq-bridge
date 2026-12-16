<!--
  TranscriptEditRow.svelte — one line of TranscriptPane's Edit mode: a select
  box (for Merge), the text, which wraps (a one-row textarea that grows,
  lib/autosize.js), and the reorder / indent buttons revealed on hover (not on
  the text's focus, so they never cover the caret).
  Keys and edits are the pane's (onKey, onEdit); this row only lays them out.

  A sketch line (v3.24.0, `sketch`) shows a small thumbnail of its ink and a
  SKETCH badge before its label; the label edits like text (a cleared one is
  saved as "Sketch"), and the row moves and indents like any line.

  A task line (v4.0.0, old T7) shows its glyph (TaskGlyph) before the text: the
  state is kept as it is; change it from the line's ⋯ after saving.
-->
<script>
  import { autosize, oneLine } from '$lib/autosize.js';
  import PageThumb from './PageThumb.svelte';
  import TaskGlyph from '../tasks/TaskGlyph.svelte';

  export let text = '';
  export let indentLevel = 0;
  export let selected = false;
  export let isFirst = false;
  export let isLast = false;
  /** () => void after the text changed */
  export let onEdit = () => {};
  /** (KeyboardEvent) => void */
  export let onKey = () => {};
  export let onFocus = () => {};
  export let onBlur = () => {};
  export let onToggleSelect = () => {};
  export let onMoveUp = () => {};
  export let onMoveDown = () => {};
  export let onIndent = () => {};
  export let onOutdent = () => {};
  /** A sketch row: `{ book, pageId, lineId }` for its thumbnail, else null. */
  export let sketch = null;
  /** A task line's state ('todo' | 'done' | 'waiting' | 'cancelled'), else null. */
  export let task = null;

  /** @type {HTMLTextAreaElement} */
  let field;
  export function focus() {
    field?.focus();
  }

  function onInput(e) {
    // A pasted line break would split nothing: the line stays one line.
    if (/[\r\n]/.test(e.target.value)) text = oneLine(e.target.value);
    onEdit();
  }
</script>

<div class="tp-edit-row" class:selected style="margin-left: {(indentLevel || 0) * 1.5}rem">
  <input
    type="checkbox"
    class="tp-select"
    checked={selected}
    on:change={onToggleSelect}
    title="Select for Merge"
    aria-label="Select line for Merge"
  />
  {#if sketch}
    <div class="tp-sk" title="A sketch: its label is searchable; its ink stays linked to it">
      <PageThumb book={sketch.book} pageId={sketch.pageId} lineId={sketch.lineId} height="40px" />
      <span class="tp-sk-badge">SKETCH</span>
    </div>
  {/if}
  {#if task}<span class="tp-task" title="A task: its state is kept (change it from the line's ⋯ after saving)"><TaskGlyph state={task} size={14} /></span>{/if}
  <textarea
    class="tp-input"
    rows="1"
    bind:value={text}
    bind:this={field}
    use:autosize={text}
    on:input={onInput}
    on:keydown={onKey}
    on:focus={onFocus}
    on:blur={onBlur}
    placeholder={sketch ? 'Sketch' : '(empty line)'}
    aria-label={sketch ? 'Sketch label' : null}
  ></textarea>
  <div class="tp-row-actions">
    <button class="tp-icon" on:click={onMoveUp} disabled={isFirst} title="Move up (Alt+↑)">↑</button>
    <button class="tp-icon" on:click={onMoveDown} disabled={isLast} title="Move down (Alt+↓)">↓</button>
    <button class="tp-icon" on:click={onOutdent} title="Outdent (Shift+Tab)">⇤</button>
    <button class="tp-icon" on:click={onIndent} title="Indent (Tab)">⇥</button>
  </div>
</div>

<style>
  .tp-edit-row {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 6px;
    margin-bottom: 4px;
  }
  .tp-select {
    flex-shrink: 0;
    margin-top: 9px;
    cursor: pointer;
    accent-color: var(--link);
    opacity: 0.35;
    transition: opacity 0.15s;
  }
  .tp-edit-row:hover .tp-select,
  .tp-edit-row:focus-within .tp-select,
  .tp-edit-row.selected .tp-select { opacity: 1; }
  .tp-input {
    flex: 1;
    min-width: 0;
    padding: 5px 8px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-size: 14px;
    line-height: 1.5;
    color: var(--text);
    font-family: inherit;
    resize: none;
    overflow: hidden;
    overflow-wrap: anywhere;
    box-sizing: border-box;
  }
  .tp-task { flex-shrink: 0; margin-top: 7px; display: inline-flex; }
  .tp-input:focus { outline: none; border-color: var(--link); }
  .tp-sk { flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; width: 50px; }
  .tp-sk :global(.thumb) { width: 50px; padding: 2px; border: 1px solid var(--rule-soft); border-radius: var(--radius); box-sizing: border-box; }
  .tp-sk-badge { padding: 0 4px; border-radius: 3px; background: var(--attention); color: var(--paper); font-size: 12px; font-weight: 700; letter-spacing: 0.04em; }
  .tp-edit-row.selected .tp-input { background: var(--select); border-color: var(--rule); }
  /* The action group floats over the top right of the (full-width) text,
     revealed on hover only (or while one of its own buttons has focus), never
     because the text field has focus: the caret at the end of the line must
     stay visible while typing. Its white background + feathered shadow
     covers the text underneath so the controls stay legible; at rest the row
     gives its whole width to the transcript text. */
  .tp-row-actions {
    position: absolute;
    right: 5px;
    top: 3px;
    display: flex;
    gap: 2px;
    padding: 2px 3px;
    border-radius: var(--radius);
    background: var(--paper);
    box-shadow: none;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s;
  }
  .tp-edit-row:hover .tp-row-actions,
  .tp-row-actions:focus-within {
    opacity: 1;
    pointer-events: auto;
  }
  .tp-icon {
    width: 24px;
    height: 26px;
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    cursor: pointer;
    color: var(--text-soft);
    font-size: 13px;
    line-height: 1;
  }
  .tp-icon:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  .tp-icon:disabled { opacity: 0.3; cursor: not-allowed; }
</style>
