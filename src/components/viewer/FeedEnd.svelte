<!--
  FeedEnd.svelte — the foot of the Timeline feed: "No ink in …" for an empty
  range, then either the way on (more days load as you scroll, or Show
  earlier / later days) or the "that's everything" line, and Back to top.
  TimelineFeed owns the footer element (it measures it for endless scroll).
-->
<script>
  import { dayStart } from '$lib/timeline.js';
  import { clearTimelineFilters } from '$stores/timeline.js';

  /** The range has no ink at all. */
  export let empty = false;
  /** Days with ink lie beyond the range (extendFeedRange found some). */
  export let hasMore = false;
  /** 'newest' | 'oldest' */
  export let order = 'newest';
  /** A book or type filter is on. */
  export let filtering = false;
  /** The range, written out ("1–12 November 2026"). */
  export let rangeLabel = '';
  /** The far end of the ink the feed can reach, a day key, or null when there is none. */
  export let farDay = null;
  export let onMore = () => {};
  export let onTop = () => {};

  const longDay = (day) => dayStart(day)?.toLocaleDateString(undefined, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }) || day;
</script>

{#if empty}
  <div class="fe-title">No ink in {rangeLabel}{filtering ? ' for this filter' : ''}</div>
  {#if filtering}
    <!-- The one reset, here too (V4-11): a filter kept from last time can empty a day. -->
    <div class="fe-actions"><button type="button" class="fe-btn" on:click={clearTimelineFilters}>Clear filters</button></div>
  {/if}
{/if}
{#if hasMore}
  <div class="fe-sub">{order === 'oldest' ? 'Later' : 'Earlier'} days load as you scroll</div>
  <div class="fe-actions">
    <button type="button" class="fe-btn load" on:click={onMore}>
      {order === 'oldest' ? 'Show later days' : 'Show earlier days'}
    </button>
    {#if !empty}
      <button type="button" class="fe-btn" on:click={onTop}>Back to top</button>
    {/if}
  </div>
{:else}
  <div class="fe-title">
    {#if !farDay}
      Nothing written{filtering ? ' matching this filter' : ''} yet
    {:else if order === 'oldest'}
      You're up to date — the last ink{filtering ? ' matching this filter' : ''} is from {longDay(farDay)}
    {:else}
      That's everything — the first ink{filtering ? ' matching this filter' : ''} is from {longDay(farDay)}
    {/if}
  </div>
  {#if !empty}
    <div class="fe-actions">
      <button type="button" class="fe-btn" on:click={onTop}>Back to top</button>
    </div>
  {/if}
{/if}

<style>
  .fe-title { font-size: 14px; font-weight: 650; color: var(--text); }
  .fe-sub { font-size: 12px; color: var(--text-soft); font-variant-numeric: tabular-nums; }
  .fe-actions { display: flex; gap: 8px; }

  .fe-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 30px;
    padding: 0 11px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text-soft);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.15s;
  }
  .fe-btn:hover { background: var(--hover); border-color: var(--rule); }
  .fe-btn.load { color: var(--link); border-color: var(--rule); font-weight: 600; }
  .fe-btn.load:hover { background: var(--select); border-color: var(--link); }
</style>
