<!--
  SelectAllBar.svelte: "Select all · Select none   N selected" (v4.0.0, V4-14). One line for every list
  dialog (pen import, pen memory, save, print picker). The host owns the selection; this only asks.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { selectionSummary } from '$lib/dialog-shell.js';

  export let selected = 0;
  export let total = 0;
  /** Override the "N selected" text. */
  export let label = '';
  export let disabled = false;

  const dispatch = createEventDispatcher();
  $: s = selectionSummary(selected, total);
</script>

<div class="sab">
  <button type="button" class="lnk" disabled={disabled || s.all} on:click={() => dispatch('all')}>Select all</button>
  <span class="dot" aria-hidden="true">·</span>
  <button type="button" class="lnk" disabled={disabled || s.none} on:click={() => dispatch('none')}>Select none</button>
  <span class="count">{label || s.label}</span>
</div>

<style>
  .sab { display: flex; align-items: center; gap: 6px; font-size: 12px; margin: 0 0 8px; }
  .lnk { border: none; background: none; padding: 0; color: var(--accent, #4a7cf7); font: inherit; cursor: pointer; }
  .lnk:disabled { color: var(--text-tertiary, #999); cursor: default; }
  .lnk:hover:not(:disabled) { text-decoration: underline; }
  .dot { color: var(--text-tertiary, #999); }
  .count { margin-left: auto; color: var(--text-secondary, #666); }
</style>
