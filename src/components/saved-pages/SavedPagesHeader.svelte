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
    border-radius: var(--radius);
    margin-bottom: 16px;
    flex-wrap: wrap;
  }
  
  .refresh-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    background: none;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    color: var(--text-primary);
    cursor: pointer;
    font-size: 0.875rem;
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
    font-size: 0.875rem;
  }
  
  .connected {
    color: var(--success);
  }
  
  .disconnected {
    color: var(--text-tertiary);
  }
  
  .last-scan {
    font-size: 0.75rem;
    color: var(--text-tertiary);
  }
</style>
