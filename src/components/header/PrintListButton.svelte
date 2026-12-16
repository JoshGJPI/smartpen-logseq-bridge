<!--
  PrintListButton.svelte — the header's Print entry (v3.8.0). Opens the Print
  dialog on the print list, where pages from any notebook are picked (left
  panel), reordered and printed together; the badge counts the list's pages.
  v4.0.0 (V4-23, SHELL-12): it opens the list unchanged. It used to add the Editor's selection first,
  which Cancel never took out; the dialog's left column now offers "+ Add selection (12 strokes,
  2 pages)" instead. Named by what it opens: "Print list" with a badge, "Print…" when empty.
-->
<script>
  import { printList, openPrintList } from '$stores/print.js';
  import { plural } from '$lib/plural.js';
  import Icon from '../ui/Icon.svelte';

  $: n = $printList.length;
</script>

<button type="button" class="pl-btn" title={n ? `Print list: ${n} ${plural(n, 'page')}` : 'Print pages from any notebook'} on:click={openPrintList}>
  <Icon name="print" />
  {n ? 'Print list' : 'Print…'}
  {#if n}<span class="badge">{n}</span>{/if}
</button>

<style>
  .pl-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 6px;
    border: none;
    border-radius: var(--radius);
    background: none;
    color: var(--text);
    font-size: 13px;
    white-space: nowrap;
    cursor: pointer;
  }
  .pl-btn:hover { background: var(--hover); }
  .badge { font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
