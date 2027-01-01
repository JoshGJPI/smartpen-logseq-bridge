<!--
  TimelineHeadNotes.svelte — the lines under the Timeline head that explain what it shows (v4.0.0, V4-25):
  - "Grown by scrolling from 3 Nov · Back to 3 Nov": endless scroll widened the range past the one you
    picked (timelinePickedRange); Back sets it again.
  - "JPI Dotted · P42 is hidden by your filter · Show it this time": the Library asked for a sitting on a
    page the filters leave out (timelineFocus). Showing it puts that one page back, whole, until any
    filter changes (timelineShowOnce); "Hide it again" ends it sooner.
-->
<script>
  import { bookAliases } from '$stores';
  import {
    timelineRange, timelinePickedRange, timelineIndex, timelineFocus, timelineShowOnce,
    setTimelineRange, showPageThisTime, hidePageAgain, focusTimelineSitting
  } from '$stores/timeline.js';
  import { listIndex } from '$stores/planner-days.js';
  import { grownFrom, pageHiddenByFilter, focusFresh } from '$lib/timeline-place.js';
  import { dayStart } from '$lib/timeline.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';

  $: grown = grownFrom($timelinePickedRange, $timelineRange);
  $: grownLabel = grown ? shortSpan(grown.from, grown.to) : '';

  // Only a fresh request, so an old one never brings the note back.
  $: focus = $timelineFocus;
  $: hidden = focus && focus.book != null && focusFresh(focus) && !$timelineShowOnce
    && pageHiddenByFilter($timelineIndex, $listIndex, focus.book, focus.pageId, focus.day) ? focus : null;
  $: once = $timelineShowOnce;

  function short(day) {
    const d = dayStart(day);
    return d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : day;
  }
  function shortSpan(from, to) {
    return from === to ? short(from) : `${short(from)} – ${short(to)}`;
  }

  function showIt() {
    showPageThisTime(hidden.book, hidden.pageId, hidden.day);
    // Ask again, so the card is found once the page is back in the feed.
    focusTimelineSitting({ day: hidden.day, startTime: hidden.startTime, book: hidden.book, pageId: hidden.pageId });
  }
</script>

{#if grown}
  <div class="thn">
    <span>Grown by scrolling from {grownLabel}</span>
    <button type="button" on:click={() => setTimelineRange(grown.from, grown.to)}
      title="Set the range back to the one you picked">Back to {grownLabel}</button>
  </div>
{/if}
{#if hidden}
  <div class="thn warn" role="status">
    <span title={pageKeyLabel(hidden.book, hidden.pageId)}>{pageLabel(hidden.book, hidden.pageId, $bookAliases)} is hidden by your filter.</span>
    <button type="button" on:click={showIt}>Show it this time</button>
  </div>
{:else if once}
  <div class="thn warn">
    <span title={pageKeyLabel(once.book, once.pageId)}>Showing {pageLabel(once.book, once.pageId, $bookAliases)} although your filter hides it.</span>
    <button type="button" on:click={hidePageAgain}>Hide it again</button>
  </div>
{/if}

<style>
  .thn { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; font-size: 12px; color: var(--text-soft); }
  .thn.warn { color: var(--attention); }
  button {
    padding: 0;
    border: none;
    background: none;
    color: var(--link);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover { text-decoration: underline; }
</style>
