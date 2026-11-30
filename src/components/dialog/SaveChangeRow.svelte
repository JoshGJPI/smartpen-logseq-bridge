<!--
  SaveChangeRow.svelte - One page in the save dialog (SaveConfirmDialog): its
  tick box and what saving it will change, in the summary's own words
  (lib/save-summary.js rowSummary, v4.0.0): "42 new strokes · 3 marked Not
  text · new transcript". A move source page is required and its box locked.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { bookAliases } from '$stores/book-aliases.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { rowSummary } from '$lib/save-summary.js';

  /** A page preview: lib/storage/page-changes.js computePageChangesFolder plus pageKey, book, page, bookAlias, isMoveSource. */
  export let item;
  export let selected = false;

  const dispatch = createEventDispatcher();

  // "JPI Dotted · P42" (v3.32.0); the raw key in the tooltip.
  $: pageName = pageLabel(item.book, item.page, $bookAliases);
  $: words = rowSummary(item);
</script>

<label class="row" class:selected title={pageKeyLabel(item.book, item.page)}>
  <input
    type="checkbox"
    checked={selected}
    disabled={item.isMoveSource}
    title={item.isMoveSource ? 'Required: this page still holds the strokes you moved to another volume' : ''}
    on:change={() => dispatch('toggle')}
  />
  <span class="name">
    {pageName}
    {#if item.isMoveSource}
      <span class="required" title="Must be saved so the moved strokes don't remain here too">required</span>
    {/if}
  </span>
  <span class="words" class:rewrite={item.strokeEdits > 0}>{words}</span>
</label>

<style>
  .row {
    display: flex;
    align-items: baseline;
    gap: 10px;
    padding: 8px 10px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: 6px;
    cursor: pointer;
  }
  .row.selected { border-color: var(--accent); }
  .row input { margin: 0; align-self: center; flex-shrink: 0; }
  .name { font-weight: 500; color: var(--text-primary); white-space: nowrap; }
  .words { margin-left: auto; text-align: right; font-size: 0.8rem; color: var(--text-secondary); }
  /* Points rewritten: the one permanent change, in the warning's red. */
  .words.rewrite { color: var(--destructive, #b91c1c); }
  .required {
    margin-left: 6px;
    padding: 1px 6px;
    border-radius: 3px;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #8b5cf6;
    background: rgba(139, 92, 246, 0.12);
  }
</style>
