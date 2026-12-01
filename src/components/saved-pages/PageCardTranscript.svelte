<!--
  PageCardTranscript.svelte - PageCard's collapsible transcript section: a
  "Transcript" label over the read-only preview of the page's saved text.
-->
<script>
  import TranscriptionPreview from './TranscriptionPreview.svelte';

  export let text = '';
</script>

<div class="transcription-section">
  <div class="section-header">
    <span class="section-label">Transcript</span>
  </div>
  <TranscriptionPreview {text} />
</div>

<style>
  .transcription-section {
    margin-top: 8px;
  }

  .section-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
  }

  .section-label {
    font-size: 0.7rem;
    color: var(--text-tertiary);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-right: auto;
  }
</style>
