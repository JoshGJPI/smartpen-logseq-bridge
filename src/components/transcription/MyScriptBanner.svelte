<!--
  MyScriptBanner.svelte: the last MyScript failure that stopped work (v3.31.0, V4-10;
  stores/myscript-status.js), in plain words, with how many pages were left and this machine's
  requests this month. Shown at the top of the Transcripts tab and in the Relink dialogs; ✕ hides it,
  and the next request that succeeds clears it. `where` limits it to one source ('Relink').
-->
<script>
  import { myscriptFailure, myscriptRequests, clearMyScriptFailure } from '$stores/myscript-status.js';
  import { showActivityLogDialog } from '$stores';
  import { batchStopText, requestsThisMonth, FREE_REQUESTS_PER_MONTH } from '$lib/myscript-errors.js';

  /** null = any source */
  export let where = null;

  $: f = $myscriptFailure && (!where || $myscriptFailure.where === where) ? $myscriptFailure : null;
  $: stop = f && f.left != null ? batchStopText(f.done || 0, f.left) : '';
  $: used = requestsThisMonth($myscriptRequests);
</script>

{#if f}
  <div class="msb" role="alert">
    <div class="msb-txt">
      <strong>{f.message}</strong>
      {#if stop}<span>{f.where} {stop}</span>{/if}
      {#if f.kind === 'quota' || used}
        <span class="msb-n">Requests from this computer this month: {used.toLocaleString('en-US')} (free plan: {FREE_REQUESTS_PER_MONTH.toLocaleString('en-US')})</span>
      {/if}
    </div>
    <button type="button" class="msb-link" on:click={() => showActivityLogDialog.set(true)}>Activity Log</button>
    <button type="button" class="msb-x" on:click={clearMyScriptFailure} aria-label="Dismiss">✕</button>
  </div>
{/if}

<style>
  .msb {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin: 0 0 10px;
    padding: 8px 10px;
    border: 1px solid var(--attention);
    border-left-width: 3px;
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--attention) 10%, transparent);
    font-size: 0.8rem;
    line-height: 1.4;
  }
  .msb-txt { flex: 1; display: flex; flex-direction: column; gap: 2px; }
  .msb-n { color: var(--text-secondary); }
  .msb-link, .msb-x {
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    font: inherit;
    cursor: pointer;
    white-space: nowrap;
  }
  .msb-x { color: var(--text-secondary); }
</style>
