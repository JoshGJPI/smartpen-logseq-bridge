<!--
  TranscriptEditorFooter.svelte - The Edit Transcription dialog's footer
  (TranscriptionEditorModal): the page's tags, the selection and modified
  counts, the ink choice for deleted lines (v3.20.0, while any deleted line had
  ink) and Cancel / Apply or Save (v3.32.0: Save where the caller writes to disk,
  Apply where it only stages). Writes nothing itself except page tags.
-->
<script>
  import PageTagsInline from '../tags/PageTagsInline.svelte';
  import DeletedInkChoice from './DeletedInkChoice.svelte';

  export let book;
  export let pageId;
  export let lines = [];
  /** { selected, modified } */
  export let stats;
  /** How many deleted lines had ink; the choice shows while it is above 0. */
  export let inkCount = 0;
  /** 'textless' | 'retry' (bound) */
  export let deletedInk;
  export let onCancel = () => {};
  export let onConfirm = () => {};
  /** The commit button: 'Save' when the caller writes, 'Apply' when it only stages. */
  export let confirmLabel = 'Apply';
  /** A save that failed, shown above the buttons; the dialog stays open (v4.0.0, V4-15). */
  export let error = '';
  /** A save is running: both buttons wait. */
  export let busy = false;
</script>

{#if error}<p class="footer-error" role="alert">{error}</p>{/if}
<div class="modal-footer">
  <div class="footer-tags">
    <PageTagsInline {book} {pageId} {lines} dropUp />
  </div>
  {#if inkCount > 0}
    <div class="footer-ink"><DeletedInkChoice bind:value={deletedInk} count={inkCount} /></div>
  {/if}
  <div class="footer-info">
    {#if stats.selected > 0}
      <span class="selection-info">{stats.selected} selected</span>
    {/if}
    {#if stats.modified > 0}
      <span class="modified-warning">{stats.modified} line{stats.modified !== 1 ? 's' : ''} modified</span>
    {/if}
  </div>
  <div class="footer-actions">
    <button class="btn btn-cancel" disabled={busy} on:click={onCancel}>Cancel</button>
    <button class="btn btn-primary" disabled={busy} on:click={onConfirm}>{busy ? 'Saving…' : confirmLabel}</button>
  </div>
</div>

<style>
  .btn:disabled { opacity: 0.55; cursor: default; }
  .footer-error { margin: 0; padding: 8px 16px; background: var(--error-fill); color: var(--error); font-size: 12.5px; border-top: 1px solid color-mix(in srgb, var(--error) 35%, transparent); }
  .modal-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 24px;
    background: var(--bg-secondary);
    border-top: 1px solid var(--border);
  }

  .footer-tags {
    flex: 1;
    min-width: 0;
    margin-right: 4px;
  }

  .footer-ink {
    color: var(--text-primary);
    padding: 4px 10px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-tertiary);
  }

  .footer-info {
    display: flex;
    gap: 16px;
    font-size: 0.8rem;
  }

  .selection-info {
    color: var(--accent);
    font-weight: 500;
  }

  .modified-warning {
    color: var(--attention);
    font-weight: 500;
  }

  .footer-actions {
    display: flex;
    gap: 10px;
  }

  .btn {
    padding: 8px 20px;
    border: none;
    border-radius: var(--radius);
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.2s;
  }

  .btn-cancel {
    background: var(--bg-tertiary);
    color: var(--text-primary);
    border: 1px solid var(--border);
  }

  .btn-cancel:hover {
    background: var(--bg-primary);
  }

  .btn-primary {
    background: var(--accent);
    color: var(--paper);
  }

  .btn-primary:hover {
    opacity: 0.9;
  }
</style>
