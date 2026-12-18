<!--
  ActivityLogSection.svelte: Settings → Activity log (v4.0.0, V4-15 / V4-16). The log inside Settings,
  so reading it no longer closes Settings; the full dialog (ActivityLogDialog) stays for Copy and
  filters by level. While this section is on screen the log counts as seen (`visible`), which clears
  the red dot on ⚙.
-->
<script>
  import { logMessages, clearLog, openActivityLogDialog, markLogSeen } from '$stores/ui.js';
  import { MAX_LOG_ENTRIES } from '$lib/activity-log.js';

  /** The section is the one shown. */
  export let visible = false;

  let errorsOnly = false;

  // Seen while shown, including entries that arrive while it stays open.
  $: if (visible && $logMessages) markLogSeen();

  $: entries = errorsOnly ? $logMessages.filter((e) => e.level === 'error' || e.level === 'warning') : $logMessages;
</script>

<div class="bar">
  <label class="check"><input type="checkbox" bind:checked={errorsOnly} /> Errors and warnings only</label>
  <span class="grow"></span>
  <button type="button" class="s-btn" on:click={openActivityLogDialog} title="The log in its own window, with Copy and a filter by level">Open full log…</button>
  <button type="button" class="s-btn" on:click={clearLog} disabled={!$logMessages.length}>Clear</button>
</div>

{#if !entries.length}
  <p class="empty">{$logMessages.length ? 'No errors or warnings.' : 'Nothing logged yet.'}</p>
{:else}
  <ol class="log">
    {#each entries as e (e.id)}
      <li class="lv-{e.level}"><span class="t">{e.time}</span><span class="m">{e.message}</span></li>
    {/each}
  </ol>
{/if}
<p class="note">Newest first. The log keeps the last {MAX_LOG_ENTRIES} entries of this session.</p>

<style>
  .bar { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
  .grow { flex: 1; }
  .check { display: flex; align-items: center; gap: 6px; font-size: 0.8rem; cursor: pointer; }
  .s-btn {
    padding: 4px 10px; border-radius: var(--radius); font: inherit; font-size: 0.8rem; cursor: pointer;
    background: var(--bg-tertiary); color: var(--text-primary); border: 1px solid var(--border);
  }
  .s-btn:hover:not(:disabled) { background: var(--border); }
  .s-btn:disabled { opacity: 0.5; cursor: default; }
  .empty { color: var(--text-secondary); font-size: 0.85rem; }
  .log { list-style: none; margin: 0; padding: 0; font-size: 0.78rem; }
  .log li { display: flex; gap: 10px; padding: 4px 6px; border-bottom: 1px solid var(--border); border-left: 3px solid transparent; }
  .log .t { flex-shrink: 0; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
  .log .m { overflow-wrap: anywhere; }
  .lv-error { border-left-color: var(--error) !important; }
  .lv-warning { border-left-color: var(--warning) !important; }
  .lv-success .m { color: var(--success); }
  .note { margin: 10px 0 0; font-size: 12px; color: var(--text-secondary); }
</style>
