<!--
  ReviewPageCard.svelte - one page's transcription card in Review: header (copy,
  collapse, Re-transcribe…, remove), line / word counts, page tags and, when
  expanded, Edit… and the transcribed lines. Split out of TranscriptionView.svelte
  (v4.0.0, no behaviour change). The parent keeps the expanded state and opens
  the Edit transcript dialog (events `toggle` and `edit`).
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { log } from '$stores';
  import { discardPageTranscription } from '$stores/transcription.js';
  import { bookAliases } from '$stores';
  import { retranscribePage } from '$lib/viewer/retranscribe.js';
  import { notebookName, pageLabel as pageName, pageKeyLabel } from '$utils/formatting.js';
  import PageTagsInline from '$components/tags/PageTagsInline.svelte';
  import ReviewTranscriptLines from './ReviewTranscriptLines.svelte';
  import { copyMarkdown } from '$lib/clipboard.js';
  import { linesToLogseqMarkdown, reviewLinesForCopy } from '$lib/viewer/transcript-markdown.js';

  export let pageData;
  export let isExpanded = true;

  const dispatch = createEventDispatcher();

  // "JPI Dotted · P42" for text people read; the raw key only in tooltips (v3.32.0).
  $: pageLabel = (pi) => pageName(pi.book, pi.page, $bookAliases);
  const pageKey = (pi) => pageKeyLabel(pi.book, pi.page);

  // The whole run as LogSeq markdown, task boxes read as the save reads them.
  function copyPage() {
    copyMarkdown(linesToLogseqMarkdown(reviewLinesForCopy(pageData.lines)),
      `transcript ${pageLabel(pageData.pageInfo)}`, log);
  }

  // Summary stats for the page
  $: stats = {
    lines: pageData.lines?.length || 0,
    words: pageData.words?.length || 0
  };

  /**
   * Re-transcribe (v4.0.0: the one action, lib/viewer/retranscribe.js): drops this run and unlinks
   * the page's loaded strokes so it can be transcribed again, with Undo in its toast. The next run
   * replaces the saved transcript on Save (v3.17.0).
   */
  const handleResetTranscript = () => retranscribePage(pageData.pageInfo.book, pageData.pageInfo.page);
</script>

<div class="page-card">
  <!-- Page Header -->
  <div class="page-header">
    <span class="page-title" title={pageKey(pageData.pageInfo)}>
      <span class="book-name">{notebookName(pageData.pageInfo.book, $bookAliases)}</span>
      <span class="page-number">· P{pageData.pageInfo.page}</span>
    </span>

    <div class="page-header-actions">
      <span class="stroke-count">{pageData.strokeCount} strokes</span>
      <button
        class="btn-icon"
        on:click={() => copyPage()}
        title="Copy this transcription as LogSeq markdown"
        aria-label="Copy this transcription"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
      </button>
      <button
        class="btn-icon expand-btn"
        on:click={() => dispatch('toggle')}
        title={isExpanded ? 'Collapse' : 'Expand'}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          class:rotated={isExpanded}
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>
      <button
        class="btn-icon reset-btn"
        on:click={() => handleResetTranscript()}
        title="Re-transcribe… — unlinks this page's ink so it can be transcribed again; the next Transcribe + Save replaces the saved transcript"
        aria-label="Re-transcribe…"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
          <path d="M3 3v5h5"/>
        </svg>
      </button>
      <button
        class="btn-icon delete-btn"
        on:click={() => discardPageTranscription(pageData.pageKey)}
        title="Remove this transcription from the review (the saved transcript and ink links stay as they are)"
        aria-label="Remove this transcription"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 6L6 18M6 6l12 12"/>
        </svg>
      </button>
    </div>
  </div>

  <!-- Page Stats (always visible) -->
  <div class="page-stats">
    <div class="stat-item">
      <span class="stat-value">{stats.lines}</span>
      <span class="stat-label">lines</span>
    </div>
    <div class="stat-item">
      <span class="stat-value">{stats.words}</span>
      <span class="stat-label">words</span>
    </div>
  </div>

  <!-- Page tags: tag the page right after transcribing (saved at once, not by Save) -->
  <div class="page-tags">
    <PageTagsInline book={pageData.pageInfo.book} pageId={pageData.pageInfo.page} lines={pageData.lines || []} />
  </div>

  <!-- Expanded Details -->
  {#if isExpanded}
    <div class="page-details">
      <!-- Edit… opens the Edit transcript dialog -->
      <div class="detail-section">
        <button
          class="btn btn-edit"
          on:click={() => dispatch('edit')}
          title="Edit the lines: text, merge, split, indent"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
          Edit…
        </button>
      </div>

      <!-- Transcribed Text -->
      <div class="detail-section">
        <h4>Transcribed text</h4>
        <!-- Hover a top- or second-level line to copy it with its children. -->
        <ReviewTranscriptLines lines={pageData.lines || []} label={pageLabel(pageData.pageInfo)} />
      </div>
    </div>
  {/if}
</div>

<style>
  .btn {
    width: 100%;
    padding: 12px 20px;
    border: none;
    border-radius: var(--radius);
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .btn:hover:not(:disabled) {
    transform: translateY(-1px);
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-edit {
    width: 100%;
    background: var(--accent);
    color: var(--paper);
    border: 1px solid var(--accent);
  }

  .btn-edit:hover:not(:disabled) {
    background: var(--accent-hover);
    border-color: var(--accent-hover);
  }

  .page-card {
    background: var(--bg-tertiary);
    border-radius: var(--radius);
    padding: 12px;
    border: 2px solid transparent;
    transition: background-color 0.2s;
  }

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }

  .page-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    font-size: 0.9rem;
  }

  .book-name {
    color: var(--text-primary);
    font-weight: 600;
    font-size: 0.85rem;
  }

  .page-number {
    color: var(--text-secondary);
    font-weight: 500;
    font-size: 0.85rem;
  }

  .page-header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .stroke-count {
    font-size: 0.75rem;
    color: var(--text-secondary);
  }

  .btn-icon {
    background: transparent;
    border: none;
    padding: 4px;
    cursor: pointer;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius);
    transition: background-color 0.2s;
  }

  .btn-icon:hover {
    background: var(--bg-primary);
    color: var(--text-primary);
  }

  .expand-btn svg {
    transition: transform 0.2s;
  }

  .expand-btn svg.rotated {
    transform: rotate(180deg);
  }

  .reset-btn:hover {
    color: var(--warning);
  }

  .delete-btn:hover {
    color: var(--error);
  }

  /* Page Stats */
  .page-stats {
    display: flex;
    gap: 15px;
    padding: 8px 0;
    border-bottom: 1px solid var(--border);
  }

  .stat-item {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .stat-value {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--accent);
  }

  .stat-label {
    font-size: 12px;
    color: var(--text-secondary);
  }

  /* Page Details (expanded) */
  .page-details {
    margin-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .detail-section {
    background: var(--bg-primary);
    border-radius: var(--radius);
    padding: 10px;
  }

  .detail-section h4 {
    font-family: var(--font-head); font-size: 16px;
    margin-bottom: 8px;
    color: var(--text);
  }

  .page-tags {
    padding: 8px 0;
    border-bottom: 1px solid var(--border);
  }
</style>
