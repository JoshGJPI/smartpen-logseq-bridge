<!--
  PageCardButtons.svelte - PageCard's header buttons: expand arrow (only with a
  transcript), Open in Editor and Send to LogSeq. A fragment of flex children of
  PageCard's .page-header; the work (import, export) stays in PageCard and comes
  back as the `open` and `send` events.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { graphFolderReady } from '$stores/settings.js';

  export let hasTranscription = false;
  export let expanded = false;
  export let inCanvas = false;
  export let importing = false;
  export let importProgress = { current: 0, total: 0 };
  export let exportingToGraph = false;

  const dispatch = createEventDispatcher();
</script>

{#if hasTranscription}
  <button
    class="expand-btn"
    on:click={() => expanded = !expanded}
    title={expanded ? 'Collapse transcript' : 'Expand transcript'}
    aria-expanded={expanded}
  >
    {expanded ? '▼' : '▶'}
  </button>
{/if}

<button
  class="import-btn"
  class:loaded={inCanvas}
  on:click={() => dispatch('open')}
  disabled={importing || inCanvas}
  title={inCanvas
    ? 'Already on the canvas: remove it from the canvas to open it again'
    : 'Open this page in the Editor'}
>
  {#if importing}
    <span class="spinner">⏳</span>
    {#if importProgress.total > 0}
      {importProgress.current}/{importProgress.total}
    {:else}
      Opening…
    {/if}
  {:else}
    Open in Editor
  {/if}
</button>

<button
  class="graph-btn"
  on:click={() => dispatch('send')}
  disabled={exportingToGraph || !$graphFolderReady}
  title={$graphFolderReady
    ? 'Send this whole page to LogSeq (adds to what\'s already there; no transcript)'
    : 'Set a LogSeq graph folder in Settings → LogSeq export first'}
>
  {#if exportingToGraph}
    <span class="spinner">⏳</span>
  {:else}
    Send to LogSeq
  {/if}
</button>

<style>
  .expand-btn {
    flex-shrink: 0;
    background: none;
    border: none;
    padding: 2px 5px;
    color: var(--text-tertiary);
    font-size: 0.65rem;
    cursor: pointer;
    border-radius: 3px;
    transition: color 0.15s, background 0.15s;
    line-height: 1;
  }

  .expand-btn:hover {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.08);
  }

  .import-btn {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 11px;
    background: var(--accent-color, #2196f3);
    border: none;
    border-radius: 5px;
    color: white;
    cursor: pointer;
    font-size: 0.78rem;
    font-weight: 500;
    transition: opacity 0.2s, transform 0.2s;
    white-space: nowrap;
  }

  .import-btn:hover:not(:disabled) {
    opacity: 0.88;
    transform: translateY(-1px);
  }

  .import-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  /* Page already on the canvas: drop the accent fill so it reads as unavailable
     rather than as a dimmed call to action. */
  .import-btn.loaded {
    background: rgba(255, 255, 255, 0.08);
    color: var(--text-tertiary, #808080);
    opacity: 1;
  }

  /* Secondary to Open in Editor — sending is the occasional action. */
  .graph-btn {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    background: transparent;
    border: 1px solid var(--border-color, rgba(255, 255, 255, 0.18));
    border-radius: 5px;
    color: var(--text-secondary, #a0a0a0);
    cursor: pointer;
    font-size: 0.78rem;
    font-weight: 500;
    transition: color 0.2s, border-color 0.2s, transform 0.2s;
    white-space: nowrap;
  }

  .graph-btn:hover:not(:disabled) {
    color: var(--text-primary, #fff);
    border-color: var(--accent-color, #2196f3);
    transform: translateY(-1px);
  }

  .graph-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .spinner {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to   { transform: rotate(360deg); }
  }
</style>
