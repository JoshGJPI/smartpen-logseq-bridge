<!--
  FeedEmptyDay.svelte — a Timeline day with no ink that still gets a header (v4.10.0, the hybrid
  empty days; docs/TIMELINE-EMPTY-DAYS-MOCKUP.html option C). Which days:
  lib/timeline-feed.js emptyDayMarks (notes point at it, today, a one-day range's day); every other
  run of empty days stays one FeedGap line.

  A compact sticky heading (its number in the margin, softer than a day with ink; "Today, nothing written yet"), then the day's "Pointed here":
  the inline list, open, or the column beside it when the feed's `points` is on, and its planner column (`planner`). No pages of its own, so
  nothing to load; it registers with the feed only for the scroll-spy and jumps. Today hosts the live
  pen window (docs/TIMELINE-LIVE-PEN-SPEC.md) until its first save makes it a FeedDay.
-->
<script>
  import { onMount, onDestroy } from 'svelte';
  import PointedHere from './PointedHere.svelte';
  import PointedHerePanel from './PointedHerePanel.svelte';
  import LiveInkWindow from './LiveInkWindow.svelte';
  import { liveWindow } from '$stores/live-ink.js';
  import { plannerDays, plannerOnlyDays } from '$stores/planner-days.js';
  import MarginRow from '../ui/MarginRow.svelte';
  import Resizer from '../ui/Resizer.svelte';
  import { dayLabel } from '$lib/timeline.js';
  import { dayNumber, dayWords } from '$lib/timeline-span-label.js';

  /** An `empty: true` day entry from feedSkeleton(). */
  export let item;
  export let today = null;
  export let points = false;
  export let planner = false;
  /** Near the view: the planner column reads its page only then. */
  export let active = false;
  $: panel = points || planner;
  /** (el, day) => unregister, as FeedDay. */
  export let register = () => () => {};

  let el;
  let unregister = () => {};
  onMount(() => { unregister = register(el, item.day); });
  onDestroy(() => unregister());

  $: isToday = item.day === today;
  $: inPlanner = (planner && $plannerDays.has(item.day)) || $plannerOnlyDays.has(item.day);
  $: words = dayWords(item.day, today);
  $: live = $liveWindow.shown && $liveWindow.today === item.day;
</script>

<section class="fe" class:with-panel={panel} bind:this={el} data-day={item.day}>
  <div class="fe-main">
    <div class="fe-head">
      <MarginRow align="baseline">
        <span slot="margin" class="fe-num" aria-hidden="true">{dayNumber(item.day)}</span>
        <div class="fe-title">
          <h2 aria-label={dayLabel(item.day)} title={dayLabel(item.day)}>{words.weekday}</h2>
          <span>{words.when}, {live ? 'nothing saved yet' : inPlanner ? 'only in the planner' : isToday ? 'nothing written yet' : 'nothing written'}</span>
        </div>
      </MarginRow>
    </div>
    {#if !points}<PointedHere day={item.day} {today} startOpen />{/if}
    {#if live}<LiveInkWindow />{/if}
  </div>
  {#if panel}
    <Resizer id="feed-points" label="the Points to column" before={false} tab={false} at="top:0; bottom:0; right:calc(var(--tf-aside, 208px) + 13px);"
      measure={() => el.lastElementChild.offsetWidth} />
    <PointedHerePanel day={item.day} {today} {points} {planner} {active} />
  {/if}
</section>

<style>
  .fe { padding-bottom: 18px; }
  .fe.with-panel { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) var(--tf-aside, 208px); gap: 26px; }
  .fe-main { min-width: 0; }
  .fe-head { position: sticky; top: 0; z-index: 3; padding: 14px 0 8px; margin-right: -1px; background: var(--page); }
  .fe-num { font-family: var(--font-head); font-size: 38px; font-weight: 500; line-height: 44px; color: var(--text-soft); }
  .fe-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 14px; }
  .fe-title h2 { margin: 0; font-family: var(--font-head); font-size: 23px; font-weight: 500; line-height: 32px; color: var(--text-soft); }
  .fe-title span { font-size: 13.5px; color: var(--text-soft); }
</style>
