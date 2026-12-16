<!--
  LiveInkPill.svelte — "Writing on P42 · Show", at the foot of the Timeline while the pen writes and the
  live window is out of sight (docs/TIMELINE-LIVE-PEN-SPEC.md). The feed never scrolls itself to the
  window: you may be reading last week while you write. When to show is lib/live-ink.js livePill().
-->
<script>
  import { tick } from 'svelte';
  import { livePill } from '$lib/live-ink.js';
  import { liveWindow, livePen, liveView, revealLiveWindow } from '$stores/live-ink.js';
  import { bookAliases, requestFeedJump, showTimelineToday } from '$stores';
  import { pageLabel } from '$utils/formatting.js';

  $: pill = livePill({ phase: $liveWindow.phase, windowInView: $liveView === 'in', todayInRange: $liveView !== 'away' });
  $: at = $livePen && $livePen.pageInfo;

  async function show() {
    const today = $liveWindow.today;
    if (pill.action === 'today') {
      showTimelineToday();
      await tick(); // today's section is in the feed only now
      await tick(); // and the feed has been to its start
    }
    requestFeedJump(today); // lets go of the feed's start
    revealLiveWindow(); // below the day's cards
  }
</script>

{#if pill && at}
  <button type="button" class="lp" title={pageLabel(at.book, at.page, $bookAliases)} on:click={show}>
    <i></i>Writing on P{at.page} · Show
  </button>
{/if}

<style>
  .lp {
    position: absolute;
    left: 50%;
    bottom: 18px;
    transform: translateX(-50%);
    z-index: 6;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 16px;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--paper);
    background: var(--link);
    border: none;
    border-radius: var(--radius);
    box-shadow: var(--shadow-menu);
    cursor: pointer;
    white-space: nowrap;
  }
  .lp:hover { background: var(--link-hover); }
  .lp i { width: 8px; height: 8px; border-radius: 50%; background: var(--paper); }
</style>
