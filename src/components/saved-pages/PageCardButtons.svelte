<!--
  PageCardButtons.svelte - PageCard's header buttons: expand arrow (only with a
  transcript), Open in Editor and Send to LogSeq. A fragment of flex children of
  PageCard's .page-header; the work (import, export) stays in PageCard and comes
  back as the `open` and `send` events.
-->
<script>
  import Icon from '../ui/Icon.svelte';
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
    <Icon name={expanded ? 'down' : 'forward'} size={15} />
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
    font-size: 12px;
    cursor: pointer;
    border-radius: 3px;
    transition: color 0.15s, background 0.15s;
    line-height: 1;
  }

  .expand-btn:hover {
    color: var(--text-primary);
    background: var(--hover);
  }

  .import-btn {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 4px 8px;
    background: none;
    border: 1px solid var(--link);
    border-radius: var(--radius);
    color: var(--link);
    cursor: pointer;
    font-size: 0.78rem;
    font-weight: 500;
    transition: opacity 0.2s, transform 0.2s;
    white-space: nowrap;
  }

  .import-btn:hover:not(:disabled) {
    background: var(--select);
  }

  .import-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  /* Page already on the canvas: drop the accent fill so it reads as unavailable
     rather than as a dimmed call to action. */
  .import-btn.loaded {
    background: var(--hover);
    border-color: var(--rule);
    color: var(--text-tertiary);
    opacity: 1;
  }

  /* Secondary to Open in Editor — sending is the occasional action. */
  .graph-btn {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 4px 8px;
    background: transparent;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    color: var(--text-secondary);
    cursor: pointer;
    font-size: 0.78rem;
    font-weight: 500;
    transition: color 0.2s, border-color 0.2s, transform 0.2s;
    white-space: nowrap;
  }

  .graph-btn:hover:not(:disabled) {
    color: var(--text-primary);
    border-color: var(--link);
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
