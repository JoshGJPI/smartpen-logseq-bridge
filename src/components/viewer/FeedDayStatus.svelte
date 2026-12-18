<!--
  FeedDayStatus.svelte — what a Timeline day shows while its cards aren't there (moved out of
  FeedDay.svelte in v4.8.0): reading its pages (with progress), a read error with Retry, or the
  placeholder (its pages as chips, "Loads as you scroll closer").
-->
<script>
  import { bookAliases } from '$stores';
  import TextButton from '../ui/TextButton.svelte';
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
    <TextButton tone="link" on:click={onRetry}>Retry</TextButton></p>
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
  .fd-status { display: flex; align-items: center; gap: 12px; font-size: 13px; color: var(--text-soft); }
  .fd-bar { width: 140px; height: 3px; background: var(--rule-soft); overflow: hidden; }
  .fd-bar i { display: block; height: 100%; background: var(--link); transition: width 0.2s; }

  .fd-placeholder { display: flex; flex-direction: column; gap: 10px; padding: 4px 0 16px; font-size: 13px; color: var(--text-soft); }
  .fd-chips { display: flex; flex-wrap: wrap; gap: 4px 18px; }
  .fd-chip em { font-style: normal; font-family: var(--font-mono); font-size: 12.5px; }

  .fd-note { margin: 0; font-size: 13.5px; color: var(--text-soft); }
  @media (prefers-reduced-motion: reduce) { .fd-bar i { transition: none; } }
</style>
