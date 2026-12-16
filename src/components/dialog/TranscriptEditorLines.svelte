<!--
  TranscriptEditorLines.svelte - the Edit Transcription dialog's scrolling column
  of rows (TranscriptEditorLine). Owns no state: each row's event is re-sent
  with its index as `{ index, ... }` for the dialog (TranscriptionEditorModal),
  which applies it and records its undo history.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import TranscriptEditorLine from './TranscriptEditorLine.svelte';

  export let book;
  /** The page id a sketch row's thumbnail reads. */
  export let pageId;
  export let lines = [];
  export let selectedIndices = new Set();
  export let focusedIndex = -1;

  const dispatch = createEventDispatcher();
  const send = (name, index, detail = {}) => dispatch(name, { index, ...detail });
</script>

<div class="lines-list">
  {#each lines as line, index}
    <TranscriptEditorLine
      {line}
      selected={selectedIndices.has(index)}
      focused={focusedIndex === index}
      isLast={index >= lines.length - 1}
      nextIsKind={!!lines[index + 1]?.kind}
      sketch={line.kind && line.blockUuid ? { book, pageId, lineId: line.blockUuid } : null}
      on:focus={() => send('focus', index)}
      on:toggle={() => send('toggle', index)}
      on:input={(e) => send('input', index, { text: e.detail })}
      on:commit={() => dispatch('commit')}
      on:merge={() => send('merge', index)}
      on:split={(e) => send('split', index, e.detail)}
      on:outdent={() => send('outdent', index)}
      on:indent={() => send('indent', index)}
      on:delete={() => send('delete', index)}
    />
  {/each}
</div>

<style>
  .lines-list {
    flex: 1 1 auto;
    min-width: 0;
    overflow-y: auto;
    padding: 12px 16px;
  }

  /* Scrollbar */
  .lines-list::-webkit-scrollbar {
    width: 8px;
  }

  .lines-list::-webkit-scrollbar-track {
    background: var(--bg-tertiary);
    border-radius: var(--radius);
  }

  .lines-list::-webkit-scrollbar-thumb {
    background: var(--border);
    border-radius: var(--radius);
  }

  .lines-list::-webkit-scrollbar-thumb:hover {
    background: var(--accent);
  }
</style>
