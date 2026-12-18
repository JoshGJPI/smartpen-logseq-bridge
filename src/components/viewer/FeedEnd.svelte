<!--
  FeedEnd.svelte — the foot of the Timeline feed: "No ink in …" for an empty
  range, then either the way on (more days load as you scroll, or Show
  earlier / later days) or the "that's everything" line, and Back to top.
  TimelineFeed owns the footer element (it measures it for endless scroll).
-->
<script>
  import { dayStart } from '$lib/timeline.js';
  import { clearTimelineFilters } from '$stores/timeline.js';
  import SolidButton from '../ui/SolidButton.svelte';
  import TextButton from '../ui/TextButton.svelte';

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
    <div class="fe-actions"><SolidButton small kind="outline" on:click={clearTimelineFilters}>Clear filters</SolidButton></div>
  {/if}
{/if}
{#if hasMore}
  <div class="fe-sub">{order === 'oldest' ? 'Later' : 'Earlier'} days load as you scroll</div>
  <div class="fe-actions">
    <SolidButton small kind="outline" on:click={onMore}>
      {order === 'oldest' ? 'Show later days' : 'Show earlier days'}
    </SolidButton>
    {#if !empty}
      <TextButton tone="link" on:click={onTop}>Back to top</TextButton>
    {/if}
  </div>
{:else}
  <div class="fe-title">
    {#if !farDay}
      Nothing written{filtering ? ' matching this filter' : ''} yet
    {:else if order === 'oldest'}
      You're up to date. The last ink{filtering ? ' matching this filter' : ''} is from {longDay(farDay)}
    {:else}
      That's everything. The first ink{filtering ? ' matching this filter' : ''} is from {longDay(farDay)}
    {/if}
  </div>
  {#if !empty}
    <div class="fe-actions">
      <TextButton tone="link" on:click={onTop}>Back to top</TextButton>
    </div>
  {/if}
{/if}

<style>
  .fe-title { font-family: var(--font-head); font-size: 17px; font-weight: 600; color: var(--text); }
  .fe-sub { font-size: 13px; color: var(--text-soft); }
  .fe-actions { display: flex; align-items: center; gap: 8px; }
</style>
