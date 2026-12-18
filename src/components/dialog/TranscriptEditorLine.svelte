<!--
  TranscriptEditorLine.svelte - One row of the Edit Transcription dialog
  (TranscriptionEditorModal): tick box, indent guides, the editable text and the
  row's merge / split / indent buttons (TranscriptLineActions) (Backspace on an empty line asks to
  delete it). Owns no state; every change is an event
  the dialog applies (and records for its undo).

  A sketch row (v3.24.0, `sketch`): a small thumbnail of its ink and a SKETCH
  badge instead of the bullet; its label edits (a cleared label is saved as
  "Sketch"), it moves and indents, and merge / split are off.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { autosize, oneLine } from '$lib/autosize.js';
  import TranscriptLineActions from './TranscriptLineActions.svelte';
  import { editorLineStatus } from '$lib/editor-lines.js';
  import PageThumb from '../viewer/PageThumb.svelte';
  import TaskGlyph from '../tasks/TaskGlyph.svelte';
  import { taskStateOf } from '$lib/tasks.js';

  export let line;
  export let selected = false;
  export let focused = false;
  /** The last row has nothing to merge with. */
  export let isLast = false;
  /** The next row is a sketch: nothing to merge with (v3.24.0). */
  export let nextIsKind = false;
  /** A sketch row: `{ book, pageId, lineId }` for its thumbnail, else null. */
  export let sketch = null;

  const dispatch = createEventDispatcher();

  $: status = editorLineStatus(line);
  $: indent = line.indentLevel || 0;

  // Enter is not a newline; Backspace on an empty line deletes it (v3.20.0).
  function onKey(e) {
    if (e.key === 'Enter') e.preventDefault();
    else if (e.key === 'Backspace' && !e.isComposing && (line.text || '') === '') {
      e.preventDefault();
      dispatch('delete');
    }
  }
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
  class="line-item"
  class:selected
  class:focused
  class:merged={line.mergedLineCount > 1}
  class:status-synced={status === 'synced'}
  class:status-modified={status === 'modified'}
  class:status-new={status === 'new'}
  on:mousedown={() => dispatch('focus')}
  on:focusin={() => dispatch('focus')}
>
  <div class="line-row" style="padding-left: {indent * 24}px">
    <input
      type="checkbox"
      class="line-checkbox"
      checked={selected}
      aria-label="Select line"
      on:change={() => dispatch('toggle')}
    />

    {#if indent > 0}
      <span class="indent-guide">
        {#each Array(indent) as _, i}
          <span class="indent-bar" style="left: {-(indent - i) * 24 + 8}px"></span>
        {/each}
      </span>
    {/if}

    {#if line.kind}
      <span class="sk" title="A sketch: its label is searchable; its ink stays linked to it">
        {#if sketch}<PageThumb book={sketch.book} pageId={sketch.pageId} lineId={sketch.lineId} height="34px" />{/if}
        <span class="sk-badge">SKETCH</span>
      </span>
    {:else if taskStateOf(line)}<span class="bullet task" title="A task: its state is kept (change it from the line's ⋯ in the Library)"><TaskGlyph state={taskStateOf(line)} size={14} /></span>
    {:else}<span class="bullet">&#8226;</span>{/if}

    <!-- Wraps instead of scrolling: a one-row textarea that grows
         (lib/autosize.js). The line stays one line: Enter is not a
         newline, and pasted breaks become spaces. -->
    <textarea
      class="line-text"
      rows="1"
      value={line.text}
      use:autosize={line.text}
      aria-label="Line text"
      on:input={(e) => dispatch('input', oneLine(e.target.value))}
      on:keydown={onKey}
      on:blur={() => dispatch('commit')}
      placeholder={line.kind ? 'Sketch' : 'Empty line…'}
    ></textarea>

    <TranscriptLineActions {line} {status} {indent} {isLast} {nextIsKind}
      on:merge on:split on:outdent on:indent />
  </div>

  {#if line.mergedLineCount > 1}
    <div class="merge-info" style="padding-left: {indent * 24 + 28}px">
      merged from {line.mergedLineCount} lines
    </div>
  {/if}
</div>

<style>
  .sk { flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px; }
  .sk :global(.thumb) { width: 44px; padding: 1px; border-radius: 3px; }
  .sk-badge { padding: 0 4px; border-radius: 3px; background: var(--attention); color: var(--paper); font-size: 12px; font-weight: 700; letter-spacing: 0.04em; }

  /* Rendered like text, not like a form */
  .line-item {
    border-radius: var(--radius);
    margin-bottom: 2px;
    transition: background 0.15s;
  }

  .line-item:hover {
    background: var(--bg-secondary);
  }

  .line-item.selected {
    background: color-mix(in srgb, var(--link) 8%, transparent);
  }

  /* The row the stroke preview is showing. Distinct from selection, which
     drives the bulk indent/merge actions. */
  .line-item.focused {
    background: color-mix(in srgb, var(--attention) 10%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--attention) 35%, transparent);
  }

  .line-item.focused.selected {
    background: color-mix(in srgb, var(--attention) 14%, transparent);
  }

  .line-item.merged {
    border-left: 3px solid var(--success);
  }

  /* Status-based left border */
  .line-item.status-synced {
    border-left: 3px solid transparent;
  }

  .line-item.status-modified {
    border-left: 3px solid var(--attention);
  }

  .line-item.status-new {
    border-left: 3px solid var(--accent);
  }

  /* Top-aligned: a long line wraps, and the box, bullet and buttons stay on
     its first row. */
  .line-row {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding: 6px 8px;
    position: relative;
  }
  /* centred on the text's first row (about 32px tall) */
  .line-row > .line-checkbox,
  .line-row > .bullet { margin-top: 8px; }
  .line-row > .bullet.task { margin-top: 6px; }
  .line-row > :global(.line-trailing) { margin-top: 3px; }

  .line-checkbox {
    width: 16px;
    height: 16px;
    cursor: pointer;
    accent-color: var(--accent);
    flex-shrink: 0;
  }

  /* Indent guides */
  .indent-guide {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    pointer-events: none;
  }

  .indent-bar {
    position: absolute;
    top: 4px;
    bottom: 4px;
    width: 1px;
    background: var(--border);
  }

  .bullet {
    color: var(--text-tertiary);
    font-size: 1rem;
    flex-shrink: 0;
    line-height: 1;
  }

  /* Editable text — styled like rendered text, not code */
  .line-text {
    flex: 1;
    min-width: 0;
    padding: 4px 6px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 3px;
    color: var(--text-primary);
    font-family: inherit;
    font-size: 0.9rem;
    line-height: 1.5;
    resize: none;
    overflow: hidden;
    overflow-wrap: anywhere;
    box-sizing: border-box;
    transition: border-color 0.15s, background 0.15s;
  }

  .line-text:hover {
    border-color: var(--border);
  }

  .line-text:focus {
    outline: none;
    border-color: var(--accent);
    background: var(--bg-primary);
  }

  .line-text::placeholder {
    color: var(--text-tertiary);
    font-style: italic;
  }

  .line-item:hover :global(.line-actions),
  .line-item.selected :global(.line-actions) {
    opacity: 1;
  }

  .merge-info {
    font-size: 12px;
    color: var(--success);
    font-weight: 500;
    padding-bottom: 4px;
  }
</style>
