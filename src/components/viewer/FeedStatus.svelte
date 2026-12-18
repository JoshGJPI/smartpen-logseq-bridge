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
  import SolidButton from '../ui/SolidButton.svelte';
  import TextButton from '../ui/TextButton.svelte';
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
    <TextButton tone="link" on:click={() => openSettings('data')}>Choose folder…</TextButton></p>
{:else if kind === 'error'}
  <p class="fs-msg">{$timelineError}
    <TextButton tone="link" on:click={() => loadTimeline({ force: true })}>Retry</TextButton></p>
{:else if kind === 'loading'}
  <p class="fs-msg">Reading capture dates…</p>
{:else}
  <div class="fs-empty">
    <h2>No ink yet</h2>
    <p>Write with the pen, or bring in what is in its memory. Pages appear here by day.</p>
    <div class="fs-actions">
      {#if !authorized}
        <SolidButton on:click={connect} disabled={connecting}>{connecting ? 'Connecting…' : 'Connect pen'}</SolidButton>
      {/if}
      <SolidButton kind="outline" on:click={importFromPen} disabled={!authorized || fetching}
        title={authorized ? 'Import the pages stored in the pen' : 'Connect the pen first'}>
        {fetching ? 'Importing…' : 'Import from pen'}</SolidButton>
    </div>
  </div>
{/if}

<style>
  .fs-msg, .fs-empty { margin: 40px 24px 40px calc(var(--margin-col) + 24px); }
  .fs-msg { font-size: 14px; color: var(--text-soft); }
  .fs-empty { max-width: 460px; }
  .fs-empty h2 { margin: 0 0 6px; font-size: 23px; font-weight: 600; color: var(--text); }
  .fs-empty p { margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: var(--text-soft); }
  .fs-actions { display: flex; gap: 8px; flex-wrap: wrap; }
</style>
