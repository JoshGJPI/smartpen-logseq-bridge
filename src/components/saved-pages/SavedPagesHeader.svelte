<!--
  SavedPagesHeader.svelte - Header for the Editor's Pages tab (pages in the data folder)
-->
<script>
  import Icon from '../ui/Icon.svelte';
  import { createEventDispatcher } from 'svelte';
  
  export let connected;
  export let scanning;
  export let lastScan;
  
  const dispatch = createEventDispatcher();
  
  function handleRefresh() {
    dispatch('refresh');
  }
  
  function formatTime(timestamp) {
    if (!timestamp) return 'Never';
    return new Date(timestamp).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit'
    });
  }
</script>

<div class="db-header">
  <button
    class="refresh-btn"
    on:click={handleRefresh}
    disabled={scanning || !connected}
    title="Read the data folder again"
  >
    <span class="icon" class:spinning={scanning}><Icon name="refresh" size={15} /></span>
    Rescan data folder
  </button>

  <div class="status">
    {#if connected}
      <span class="connected">Data folder ready</span>
    {:else}
      <span class="disconnected">Data folder not ready</span>
    {/if}
  </div>
  
  {#if lastScan}
    <div class="last-scan">
      Last scanned: {formatTime(lastScan)}
    </div>
  {/if}
</div>

<style>
  .db-header {
    display: flex;
    align-items: center;
    gap: 6px 12px;
    padding: 0 0 8px;
    font-size: 13px;
    flex-wrap: wrap;
  }
  
  .refresh-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: -6px;
    padding: 3px 6px;
    background: none;
    border: none;
    border-radius: var(--radius);
    color: var(--link);
    cursor: pointer;
    font-size: 13px;
    transition: background-color 0.2s;
  }
  
  .refresh-btn:hover:not(:disabled) {
    background: var(--hover);
  }
  
  .refresh-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  
  .icon {
    font-size: 1rem;
    transition: transform 0.3s;
  }
  
  .icon.spinning {
    animation: spin 1s linear infinite;
  }
  
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  
  .status {
    white-space: nowrap;
  }
  
  .connected {
    color: var(--success);
  }
  
  .disconnected {
    color: var(--text-tertiary);
  }
  
  .last-scan {
    color: var(--text-soft);
  }
</style>
