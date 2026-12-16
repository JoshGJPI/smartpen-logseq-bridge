<!--
  FeedStatus.svelte — what the Timeline feed shows instead of days (v4.0.0, V4-25 / TL-09 / TL-15):
  no data folder, the index failing (Retry), the first read, and a data folder with no ink yet.
  The empty state offers the two real next steps, Connect pen and Import from pen (the same calls as
  the header's PenChip, lib/pen-sdk.js), rather than a blank pane that says "Pick a range".
-->
<script>
  import { penConnected, penAuthorized, transferProgress, log } from '$stores';
  import { connectPen, fetchOfflineData } from '$lib/pen-sdk.js';
  import { loadTimeline, timelineError } from '$stores/timeline.js';
  import { openSettings } from '$stores/ui.js';

  /** 'nofolder' | 'error' | 'loading' | 'noink' */
  export let kind = 'loading';

  let connecting = false;
  let importing = false;

  $: authorized = $penConnected && $penAuthorized;
  $: fetching = importing || $transferProgress.active;

  async function connect() {
    connecting = true;
    try {
      await connectPen();
    } catch (error) {
      log(`Connection failed: ${error.message}`, 'error');
    } finally {
      connecting = false;
    }
  }

  async function importFromPen() {
    importing = true;
    try {
      await fetchOfflineData();
    } catch (error) {
      log(`Import from pen failed: ${error.message}`, 'error');
    } finally {
      importing = false;
    }
  }
</script>

{#if kind === 'nofolder'}
  <p class="fs-msg">No data folder. Choose one to browse by date.
    <button type="button" class="fs-link" on:click={() => openSettings('data')}>Choose folder…</button></p>
{:else if kind === 'error'}
  <p class="fs-msg">{$timelineError}
    <button type="button" class="fs-link" on:click={() => loadTimeline({ force: true })}>Retry</button></p>
{:else if kind === 'loading'}
  <p class="fs-msg">Reading capture dates…</p>
{:else}
  <div class="fs-empty">
    <h2>No ink yet</h2>
    <p>Write with the pen, or bring in what is in its memory. Pages appear here by day.</p>
    <div class="fs-actions">
      {#if !authorized}
        <button type="button" class="fs-btn primary" on:click={connect} disabled={connecting}>
          {connecting ? 'Connecting…' : 'Connect pen'}</button>
      {/if}
      <button type="button" class="fs-btn" on:click={importFromPen} disabled={!authorized || fetching}
        title={authorized ? 'Import the pages stored in the pen' : 'Connect the pen first'}>
        {fetching ? 'Importing…' : 'Import from pen'}</button>
    </div>
  </div>
{/if}

<style>
  .fs-msg { margin: 40px 0; text-align: center; font-size: 14px; color: var(--text-soft); }
  .fs-link { background: none; border: none; color: var(--link); font-weight: 600; cursor: pointer; padding: 0 4px; }
  .fs-empty {
    margin: 48px auto;
    max-width: 440px;
    padding: 28px 24px;
    text-align: center;
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: 0;
  }
  .fs-empty h2 { margin: 0 0 6px; font-size: 17px; font-weight: 650; color: var(--text); }
  .fs-empty p { margin: 0 0 16px; font-size: 13px; line-height: 1.45; color: var(--text-soft); }
  .fs-actions { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
  .fs-btn {
    height: 32px;
    padding: 0 14px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text-soft);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }
  .fs-btn:hover:not(:disabled) { background: var(--hover); }
  .fs-btn:disabled { opacity: 0.55; cursor: default; }
  .fs-btn.primary { background: var(--link); border-color: var(--link); color: var(--paper); }
  .fs-btn.primary:hover:not(:disabled) { background: var(--link-hover); }
</style>
