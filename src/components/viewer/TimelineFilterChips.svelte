<!--
  TimelineFilterChips.svelte: "Filtered: [Work ×] [P2026-141 ×]  Clear filters" under the Timeline
  head whenever a filter is on (v3.31.0, V4-11; stores/timeline.js timelineFilterChips). A notebook
  filter kept from last time (decision D4) shows here like any other, so it can't hide ink unseen.
-->
<script>
  import Icon from '../ui/Icon.svelte';
  import { timelineFilterChips, removeFilterChip, clearTimelineFilters } from '$stores/timeline.js';
</script>

{#if $timelineFilterChips.length}
  <div class="tfc" role="group" aria-label="Active filters">
    <span class="tfc-lab">Filtered:</span>
    {#each $timelineFilterChips as c (c.id)}
      <span class="tfc-chip tfc-{c.kind}" title={c.title}>
        {c.label}
        <button type="button" aria-label="Remove the filter {c.label}" on:click={() => removeFilterChip(c)}><Icon name="close" size={13} /></button>
      </span>
    {/each}
    <button type="button" class="tfc-clear" on:click={clearTimelineFilters}>Clear filters</button>
  </div>
{/if}

<style>
  .tfc { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; font-size: 13px; }
  .tfc-lab { color: var(--text-soft); }
  .tfc-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1px 4px 1px 8px;
    border-radius: var(--radius);
    background: var(--select);
    border: 1px solid var(--rule);
    color: var(--link);
  }
  .tfc-chip.tfc-books { background: var(--attention-fill); border-color: color-mix(in srgb, var(--attention) 35%, transparent); color: var(--attention); }
  .tfc-chip button {
    display: inline-flex;
    padding: 2px;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    line-height: 1;
  }
  .tfc-clear {
    padding: 0;
    border: none;
    background: none;
    color: var(--link);
    font: inherit;
    cursor: pointer;
  }
  .tfc-clear:hover { text-decoration: underline; }
</style>
