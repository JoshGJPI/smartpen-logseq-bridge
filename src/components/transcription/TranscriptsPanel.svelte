<!--
  TranscriptsPanel.svelte — the Transcripts tab: MyScript runs waiting to be
  reviewed and saved (TranscriptionView).

  Its Search half moved to the left panel's Search tab in v4.1.0
  (search/PanelSearch.svelte, in every destination, the header search's
  matching uncapped); the nudge below opens it.
-->
<script>
  import { pageTranscriptionCount, isTranscribing, openPanelSearch } from '$stores';
  import TranscriptionView from './TranscriptionView.svelte';
</script>

<div class="transcripts-panel">
  <TranscriptionView />

  {#if $pageTranscriptionCount === 0 && !$isTranscribing}
    <div class="nudge">
      Looking for something you already transcribed?
      <button class="link-btn" on:click={() => openPanelSearch()}>
        Search saved transcripts →
      </button>
    </div>
  {/if}
</div>

<style>
  .transcripts-panel {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    gap: 12px;
  }

  .nudge {
    flex-shrink: 0;
    padding: 10px 0 0;
    margin-top: 10px;
    border-top: 1px solid var(--border);
    font-size: 0.75rem;
    color: var(--text-secondary);
    text-align: center;
  }

  .link-btn {
    display: block;
    margin: 4px auto 0;
    padding: 0;
    background: none;
    border: none;
    color: var(--accent);
    font-size: 0.75rem;
    cursor: pointer;
  }

  .link-btn:hover {
    text-decoration: underline;
  }
</style>
