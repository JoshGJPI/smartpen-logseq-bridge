<!--
  TranscriptLineActions.svelte - the trailing cluster of a TranscriptEditorLine:
  its merge / split / outdent / indent buttons, then the fixed-width status
  badge. Owns no state; each button is an event (merge, split { text1, text2 },
  outdent, indent) the row forwards to the dialog. The row's hover / selected
  rules show it (they target `.line-actions`).
-->
<script>
  import { createEventDispatcher } from 'svelte';

  export let line;
  /** synced | modified | new (editorLineStatus) */
  export let status;
  export let indent = 0;
  /** The last row has nothing to merge with. */
  export let isLast = false;
  /** The next row is a sketch: nothing to merge with (v3.24.0). */
  export let nextIsKind = false;

  const dispatch = createEventDispatcher();

  const STATUS_TEXT = { synced: 'saved', modified: 'modified', new: 'new' };
  const STATUS_TITLE = {
    synced: 'Saved, unchanged',
    modified: 'Saved line, changed here',
    new: 'New line, not saved yet'
  };

  function split() {
    const text = line.text || '';
    const mid = Math.floor(text.length / 2);
    dispatch('split', { text1: text.slice(0, mid), text2: text.slice(mid) });
  }
</script>

<!-- Trailing cluster: actions then status. The status slot is a fixed
     width so a line changing from NEW to MODIFIED can't shift the buttons
     out from under the cursor mid-click. -->
<div class="line-trailing">
  <div class="line-actions">
    <button class="action-btn" on:click={() => dispatch('merge')} disabled={isLast || !!line.kind || nextIsKind}
      title="Merge with next line" aria-label="Merge with next line">&#8595;</button>
    <button class="action-btn" on:click={split} disabled={!!line.kind}
      title="Split line in half" aria-label="Split line in half">&#8596;</button>
    <button class="action-btn" on:click={() => dispatch('outdent')} disabled={indent <= 0}
      title="Outdent" aria-label="Outdent">&#8592;</button>
    <button class="action-btn" on:click={() => dispatch('indent')} disabled={indent >= 5}
      title="Indent" aria-label="Indent">&#8594;</button>
  </div>

  <span class="status-slot">
    <span class="status-badge {status}" title={STATUS_TITLE[status]}>{STATUS_TEXT[status]}</span>
  </span>
</div>

<style>
  /* Trailing cluster — actions sit at a fixed offset from the row's right edge
     because the status slot below never changes width. */
  .line-trailing {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  /* Per-line action buttons — compact icon row */
  .line-actions {
    display: flex;
    gap: 2px;
    opacity: 0;
    transition: opacity 0.15s;
    flex-shrink: 0;
  }

  .action-btn {
    width: 26px;
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-tertiary);
    color: var(--text-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    font-size: 0.8rem;
    cursor: pointer;
    transition: background-color 0.15s;
    padding: 0;
  }

  .action-btn:hover:not(:disabled) {
    background: var(--bg-primary);
    color: var(--text-primary);
    border-color: var(--accent);
  }

  .action-btn:disabled {
    opacity: 0.25;
    cursor: not-allowed;
  }

  /* Status badges. The slot is fixed-width and the badge fills it, so a line
     going from NEW to MODIFIED (e.g. after an indent) re-labels in place instead
     of pushing the action buttons sideways under the user's cursor — which made
     indenting a line several levels a game of chase. */
  .status-slot {
    display: inline-flex;
    justify-content: flex-end;
    width: 68px;
    flex-shrink: 0;
  }

  .status-badge {
    width: 100%;
    box-sizing: border-box;
    text-align: center;
    font-size: 12px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: var(--radius);
    flex-shrink: 0;
  }

  .status-badge.synced {
    background: var(--hover);
    color: var(--text-soft);
  }

  .status-badge.modified {
    background: color-mix(in srgb, var(--attention) 15%, transparent);
    color: var(--attention);
    opacity: 1;
  }

  .status-badge.new {
    background: color-mix(in srgb, var(--link) 15%, transparent);
    color: var(--link);
    opacity: 1;
  }
</style>
