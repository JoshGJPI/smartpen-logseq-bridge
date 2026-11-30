<!--
  ActivityLogDialog.svelte — the Activity log, on demand (Settings → Maintenance, or a toast's link).

  It is a troubleshooting tool, so it gets a whole dialog: a filter by level (an error is usually
  what you opened it for), with counts, and Copy, so the log can be pasted somewhere useful. On the
  dialog shell since v4.0.0 (V4-14); the filter and copy rules are lib/activity-log-view.js, the
  log's size lib/activity-log.js.
-->
<script>
  import { logMessages, clearLog, showActivityLogDialog, closeActivityLogDialog } from '$stores';
  import { LOG_FILTERS, levelCounts, filterLog, logCopyText } from '$lib/activity-log-view.js';
  import { MAX_LOG_ENTRIES } from '$lib/activity-log.js';
  import { debug } from '$lib/debug.js';
  import Dialog from './Dialog.svelte';

  /** 'all' | 'error' | 'warning' | 'success' | 'info' */
  let filter = 'all';
  let copied = false;
  let copyTimer;

  $: entries = filterLog($logMessages, filter);
  // Counts drive the filter badges, so an error is visible without switching to it.
  $: counts = levelCounts($logMessages);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(logCopyText(entries));
      copied = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => (copied = false), 1600);
    } catch (err) {
      debug('Copy failed:', err);
    }
  }

  function handleClear() {
    clearLog();
    filter = 'all';
  }
</script>

{#if $showActivityLogDialog}
  <Dialog title="Activity log" width="720px" maxHeight="80vh" class="activity-log" on:close={closeActivityLogDialog}>
    <div class="toolbar">
      <div class="filters" role="group" aria-label="Filter by level">
        {#each LOG_FILTERS as f (f.id)}
          {@const n = counts[f.id] || 0}
          <button class="filter level-{f.id}" class:active={filter === f.id}
            disabled={n === 0 && f.id !== 'all'} on:click={() => (filter = f.id)}>
            {f.label}<span class="count">{n}</span>
          </button>
        {/each}
      </div>
      <button class="dlg-btn small" on:click={handleCopy} disabled={entries.length === 0}
        title={filter === 'all' ? 'Copy the whole log to the clipboard'
          : `Copy the ${entries.length} shown ${entries.length === 1 ? 'entry' : 'entries'}`}>
        {copied ? '✓ Copied' : 'Copy'}
      </button>
      <button class="dlg-btn small" on:click={handleClear} disabled={$logMessages.length === 0}
        title="Clear all log entries">Clear</button>
    </div>

    {#if entries.length === 0}
      <p class="empty">
        {$logMessages.length === 0 ? 'No activity yet.' : `No ${filter} entries · ${$logMessages.length} in all.`}
      </p>
    {:else}
      <div class="entries">
        {#each entries as entry (entry.id)}
          <div class="entry log-{entry.level}">
            <span class="time">{entry.time}</span>
            <span class="msg">{entry.message}</span>
          </div>
        {/each}
      </div>
    {/if}

    <svelte:fragment slot="footer">
      <span class="dlg-foot-note">Newest first. The log keeps the last {MAX_LOG_ENTRIES} entries.</span>
      <button class="dlg-btn" on:click={closeActivityLogDialog}>Close</button>
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .toolbar { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }
  .filters { display: flex; gap: 4px; flex-wrap: wrap; margin-right: auto; }
  .filter {
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 99px;
    border: 1px solid var(--border); background: var(--bg-tertiary); color: var(--text-secondary);
    font: inherit; font-size: 12px; cursor: pointer;
  }
  .filter.active { border-color: var(--accent); color: var(--text-primary); }
  .filter:disabled { opacity: 0.45; cursor: default; }
  .filter.level-error:not(:disabled) { color: var(--error); }
  .filter.level-warning:not(:disabled) { color: var(--warning); }
  .filter.level-success:not(:disabled) { color: var(--success); }
  .count { font-size: 11px; opacity: 0.8; }
  :global(.dlg .dlg-btn.small) { padding: 4px 10px; font-size: 12px; }
  .empty { margin: 20px 0; text-align: center; color: var(--text-secondary); }
  .entries { font-family: ui-monospace, Consolas, monospace; font-size: 12px; }
  .entry { display: flex; gap: 10px; padding: 4px 0; border-bottom: 1px solid var(--border); }
  .entry:last-child { border-bottom: none; }
  .time { color: var(--text-secondary); flex-shrink: 0; }
  .msg { word-break: break-word; }
  .log-info { color: var(--text-primary); }
  .log-success { color: var(--success); }
  .log-warning { color: var(--warning); }
  .log-error { color: var(--error); }
</style>
