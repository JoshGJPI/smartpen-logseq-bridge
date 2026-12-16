<!--
  FeedDayStatus.svelte — what a Timeline day shows while its cards aren't there (moved out of
  FeedDay.svelte in v4.8.0): reading its pages (with progress), a read error with Retry, or the
  placeholder (its pages as chips, "Loads as you scroll closer").
-->
<script>
  import { bookAliases } from '$stores';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';

  /** 'loading' | 'error' | 'idle' */
  export let status = 'idle';
  /** The day's index entries (`{ book, pageId, strokes }`). */
  export let entries = [];
  export let loadedCount = 0;
  export let error = null;
  export let onRetry = () => {};

  const fmt = (n) => (n || 0).toLocaleString();
</script>

{#if status === 'loading'}
  <div class="fd-status">
    <span>Reading {entries.length} page{entries.length === 1 ? '' : 's'}…</span>
    <span class="fd-bar"><i style:width={`${(loadedCount / Math.max(1, entries.length)) * 100}%`}></i></span>
    <span>{loadedCount} of {entries.length}</span>
  </div>
{:else if status === 'error'}
  <p class="fd-note">Couldn't read this day's pages: {error}
    <button type="button" class="fd-link" on:click={onRetry}>Retry</button></p>
{:else}
  <div class="fd-placeholder">
    <div class="fd-chips">
      {#each entries as e (e.book + '/' + e.pageId)}
        <span class="fd-chip" title={pageKeyLabel(e.book, e.pageId)}>{pageLabel(e.book, e.pageId, $bookAliases)} <em>{fmt(e.strokes)}</em></span>
      {/each}
    </div>
    <span>Loads as you scroll closer</span>
  </div>
{/if}

<style>
  .fd-status {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-left: 84px;
    font-size: 12px;
    color: var(--text-soft);
    font-variant-numeric: tabular-nums;
  }
  .fd-bar { width: 140px; height: 4px; border-radius: 2px; background: var(--hover); overflow: hidden; }
  .fd-bar i { display: block; height: 100%; background: var(--link); transition: width 0.2s; }

  .fd-placeholder {
    margin-left: 84px;
    min-height: 120px;
    box-sizing: border-box;
    border: 1.5px dashed var(--rule);
    border-radius: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 16px;
    font-size: 12px;
    color: var(--text-soft);
  }
  .fd-chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .fd-chip {
    display: inline-flex;
    gap: 6px;
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: 0;
    padding: 3px 10px;
    color: var(--text-soft);
  }
  .fd-chip em { font-style: normal; color: var(--text-soft); font-variant-numeric: tabular-nums; }

  .fd-note { margin: 0 0 0 84px; font-size: 12.5px; color: var(--text-soft); }

  .fd-link {
    background: none;
    border: none;
    color: var(--link);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    padding: 4px 2px;
  }
  .fd-link:hover { text-decoration: underline; }
</style>
