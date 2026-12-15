<!--
  FeedEmptyDay.svelte — a Timeline day with no ink that still gets a header (v4.10.0, the hybrid
  empty days; docs/TIMELINE-EMPTY-DAYS-MOCKUP.html option C). Which days:
  lib/timeline-feed.js emptyDayMarks (notes point at it, today, a one-day range's day); every other
  run of empty days stays one FeedGap line.

  A compact sticky heading ("Nothing written"; TODAY on today), then the day's "Pointed here":
  the inline list, open, or the column beside it when the feed's `panel` is on. No pages, so
  nothing to load; it registers with the feed only for the scroll-spy and jumps. Today hosts the live
  pen window (docs/TIMELINE-LIVE-PEN-SPEC.md) until its first save makes it a FeedDay.
-->
<script>
  import { onMount, onDestroy } from 'svelte';
  import PointedHere from './PointedHere.svelte';
  import PointedHerePanel from './PointedHerePanel.svelte';
  import LiveInkWindow from './LiveInkWindow.svelte';
  import { liveWindow } from '$stores/live-ink.js';
  import { dayLabel } from '$lib/timeline.js';

  /** An `empty: true` day entry from feedSkeleton(). */
  export let item;
  export let today = null;
  export let panel = false;
  /** (el, day) => unregister, as FeedDay. */
  export let register = () => () => {};

  let el;
  let unregister = () => {};
  onMount(() => { unregister = register(el, item.day); });
  onDestroy(() => unregister());

  $: isToday = item.day === today;
  $: live = $liveWindow.shown && $liveWindow.today === item.day;
</script>

<section class="fe" class:with-panel={panel} bind:this={el} data-day={item.day}>
  <div class="fe-main">
    <div class="fe-head">
      <h2>{dayLabel(item.day)}</h2>
      {#if isToday}<span class="fe-today">Today</span>{/if}
      <span class="fe-none">{live ? 'Nothing saved yet' : isToday ? 'Nothing written yet' : 'Nothing written'}</span>
    </div>
    {#if !panel}<PointedHere day={item.day} startOpen />{/if}
    {#if live}<LiveInkWindow />{/if}
  </div>
  {#if panel}<PointedHerePanel day={item.day} />{/if}
</section>

<style>
  .fe { padding-bottom: 18px; }
  .fe.with-panel { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 22px; }
  .fe-main { min-width: 0; }
  .fe-head {
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    align-items: baseline;
    gap: 10px;
    padding: 12px 0 8px;
    margin-bottom: 8px;
    background: #f5f5f5;
    border-bottom: 1px dashed #d6d6de;
  }
  .fe-head h2 { margin: 0; font-size: 15px; font-weight: 600; color: #5a5a66; }
  .fe-none { font-size: 12.5px; font-style: italic; color: #8a8a94; }
  .fe-today {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: #2f5fd8;
    border: 1px solid #b9c9f2;
    border-radius: 4px;
    padding: 1px 5px;
  }
</style>
