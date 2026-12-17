<!--
  TranscriptionView.svelte - Per-page transcription display (Review). The header's Save writes
  every run with its ink; the Save dialog picks the pages (v3.31.0 dropped the dead per-card ticks).
  v4.0.0: a page's card is ReviewPageCard, the Edit transcript dialog flow is ReviewEditorHost.
-->
<script>
  import {
    isTranscribing,
    pageTranscriptionsArray,
    hasPageTranscriptions,
    pageTranscriptionCount
  } from '$stores';
  import { viewerMode } from '$stores';

  import ReviewPageCard from './ReviewPageCard.svelte';
  import ReviewEditorHost from './ReviewEditorHost.svelte';
  import RetranscribePages from './RetranscribePages.svelte';
  import MyScriptBanner from './MyScriptBanner.svelte';

  let editorHost;
  // Track which pages are expanded - using object for better reactivity
  let expandedPages = {};

  // Toggle page expansion. Cards start open (v3.10.0) so the lines and their
  // copy buttons are there right after a run.
  function togglePageExpansion(pageKey) {
    expandedPages[pageKey] = !(expandedPages[pageKey] ?? true);
    expandedPages = { ...expandedPages }; // Trigger reactivity
  }
</script>

<div class="transcription-view">
  <MyScriptBanner />
  {#if $isTranscribing}
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Transcribing handwriting…</p>
    </div>
  {:else if !$hasPageTranscriptions}
    <div class="empty-state">
      {#if $viewerMode === 'book'}
        <p>No new transcripts to review. Saved transcripts are read in the Library.</p>
      {:else}
        <p>Click <strong>Transcribe</strong> to turn the ink on the canvas into text, or select strokes first to transcribe only those.</p>
      {/if}
      <p class="hint">
        <a href="https://developer.myscript.com/" target="_blank" rel="noopener">
          Get MyScript API keys (free: 2,000 requests/month)
        </a>
      </p>
    </div>
    {#if $viewerMode !== 'book'}<RetranscribePages />{/if}
  {:else}
    <!-- Action Bar -->
    <div class="action-section">
      <div class="action-header">
        <h3>{$pageTranscriptionCount} {$pageTranscriptionCount === 1 ? 'transcript' : 'transcripts'} to review</h3>
      </div>

      <p class="hint">
        <strong>Save</strong> (header) writes them with the ink; its dialog lists the pages.
      </p>
    </div>

    <!-- Page List -->
    <div class="page-list">
      {#each $pageTranscriptionsArray as pageData (pageData.pageKey)}
        <ReviewPageCard
          {pageData}
          isExpanded={expandedPages[pageData.pageKey] ?? true}
          on:toggle={() => togglePageExpansion(pageData.pageKey)}
          on:edit={() => editorHost.open(pageData)}
        />
      {/each}
    </div>
    <RetranscribePages />
  {/if}
</div>

<ReviewEditorHost bind:this={editorHost} />

<style>
  .transcription-view {
    display: flex;
    flex-direction: column;
    gap: 15px;
    height: 100%;
    overflow-y: auto;
    padding-right: 5px;
  }

  .empty-state, .loading-state {
    text-align: center;
    padding: 24px 12px;
    font-size: 13.5px;
    color: var(--text-soft);
  }

  .empty-state .hint {
    margin-top: 15px;
  }

  .empty-state a {
    color: var(--accent);
    text-decoration: none;
  }

  .empty-state a:hover {
    text-decoration: underline;
  }

  .loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 15px;
  }

  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid var(--border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  /* Action Section */
  .action-section {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .action-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .action-header h3 {
    font-size: 16px;
    margin: 0;
    color: var(--text);
  }

  .hint {
    font-size: 13px;
    color: var(--text-soft);
    margin: 0;
  }

  /* Page List */
  .page-list {
    display: flex;
    flex-direction: column;
    gap: 0;
  }
</style>
