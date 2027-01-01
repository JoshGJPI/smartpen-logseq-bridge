<!--
  TimelineHead.svelte — the Timeline's head (Field Book look; docs/style-refresh/FIELD-BOOK-SPEC.md slice 2).

  Left of the red line, down by the feed's day numbers: Today, then the month (and year) of the day at the top of the feed.
  The strip row: the date strip (ActivityStrip); then Month / Year / All (the strip's zoom, not the range), the
  dates shown with ‹ › (the one date control: RangeMenu picks a month, a year, days or a preset; lib/range-picker.js)
  and Filter. Under it one quiet row: the summary (days, pages, strokes, and the block
  scope under a tag filter), then the Transcript and Points-to columns' switches, View (line weight, date marks,
  paper, order: the menu that sat in the pane toolbar) and Load. Then the active filters as chips and the
  notes on what the feed shows (TimelineHeadNotes).

  "Points to" (v4.8.0, stores/pointed-here.js pointedPanelOn) switches the column beside each day; in a pane
  too narrow for it (`panelRoom` false) the days keep their inline list. "Planner", offered once a notebook is set up as
  one (stores/planner-days.js), shows each day's planner column in the same place.
-->
<script>
  import RangeMenu from './RangeMenu.svelte';
  import ActivityStrip from './ActivityStrip.svelte';
  import BookFilterMenu from '../dates/BookFilterMenu.svelte';
  import TimelineFilterChips from './TimelineFilterChips.svelte';
  import TimelineHeadNotes from './TimelineHeadNotes.svelte';
  import ViewMenu from '../layout/ViewMenu.svelte';
  import Icon from '../ui/Icon.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import { timelineRange, timelineDays, feedDayInView, setTimelineRange, timelineSummary, showTimelineToday, backgroundsAvailable } from '$stores';
  import { timelineTagFilter, timelinePickedRange } from '$stores/timeline.js';
  import { feedTranscriptOn, toggleFeedTranscript } from '$stores/feed-transcript.js';
  import { feedEmptyDays } from '$stores/feed-empty-days.js';
  import { pointedPanelOn, togglePointedPanel } from '$stores/pointed-here.js';
  import { hasPlanner, plannerShown, togglePlannerColumn } from '$stores/planner-days.js';
  import { tagInfo } from '$stores/tags.js';
  import { tagLabel } from '$lib/tags.js';
  import { timelineSummaryText } from '$lib/timeline-filters.js';
  import { spanLabel } from '$lib/timeline-span-label.js';
  import { stripMonths } from '$lib/timeline-range.js';
  import { stepRange, rangeName, wholeUnit } from '$lib/range-picker.js';
  import { dayStart } from '$lib/timeline.js';
  import { viewOptionsFor } from '$lib/pane-toolbar.js';

  export let busy = false;
  /** The pane is wide enough for the "Points to" column. */
  export let panelRoom = true;
  export let onLoadRange = () => {};

  const ZOOMS = [
    { id: 'month', label: 'Month', title: 'Show one month on the strip' },
    { id: 'year', label: 'Year', title: 'Show a year on the strip' },
    { id: 'all', label: 'All', title: 'Show all your ink on the strip' }
  ];

  let strip;
  let zoom = null;
  let hint = '';

  $: range = $timelineRange;
  $: summary = $timelineSummary;
  $: today = $feedEmptyDays.today;
  $: isToday = !!range.from && range.from === range.to && range.from === today;
  $: bounds = stripMonths($timelineDays, today);
  // A picked month or year steps as one, also once scrolling has grown the range past it.
  $: stepFrom = wholeUnit($timelinePickedRange, bounds) ? $timelinePickedRange : range;
  $: earlier = stepRange(stepFrom, -1, bounds);
  $: later = stepRange(stepFrom, 1, bounds);
  // The month over the day numbers: the day at the top of the feed's.
  $: at = dayStart($feedDayInView || range.to);
  $: tagNames = [...$timelineTagFilter].sort().map((t) => tagLabel(t, $tagInfo));
  $: summaryLine = range.from ? timelineSummaryText(summary, tagNames) : '';
  $: viewOptions = viewOptionsFor({ destination: 'timeline', backgroundsAvailable: $backgroundsAvailable, planner: $plannerShown });
  $: panelTitle = !$pointedPanelOn
    ? 'Show, beside each day, the notes written on other days that name it'
    : panelRoom
      ? 'Hide the column of notes from other days; each day lists them under its heading instead'
      : 'On, but the window is too narrow for the column: each day lists them under its heading. Click to switch off';

  $: plannerTitle = !$plannerShown
    ? 'Show, beside each day, its column from your planner'
    : panelRoom ? 'Hide the planner column' : 'On, but the window is too narrow for the column. Click to switch off';

  $: name = (r) => rangeName(r, bounds, today);
  const show = (r) => setTimelineRange(r.from, r.to);
</script>

<div class="th">
  <div class="th-month">
    <TextButton pressed={isToday} on:click={() => showTimelineToday()}
      title="Show today. The Timeline opens on today when today has saved ink">Today</TextButton>
    {#if at}<span>{at.getFullYear()}</span><b>{at.toLocaleDateString(undefined, { month: 'long' })}</b>{/if}
  </div>
  <div class="th-strip">
    <div class="th-track"><ActivityStrip bind:this={strip} bind:zoom bind:hint /></div>
    <div class="th-pick">
      <div class="th-zoom" role="group" aria-label="Zoom of the strip">
        {#each ZOOMS as z (z.id)}
          <button type="button" class:on={zoom === z.id} aria-pressed={zoom === z.id} title={z.title} disabled={!zoom}
            on:click={() => strip.go(z.id)}>{z.label}</button>
        {/each}
      </div>
      <div class="th-range">
        <button type="button" aria-label="Earlier" title={earlier ? `Earlier: ${name(earlier)}` : 'Nothing earlier'} disabled={!earlier} on:click={() => show(earlier)}><Icon name="back" size={16} /></button>
        <RangeMenu {bounds} label={rangeName(range, bounds, today)} title={spanLabel(range.from, range.to, { day: 'numeric', month: 'long', year: 'numeric' })} />
        <button type="button" aria-label="Later" title={later ? `Later: ${name(later)}` : 'Nothing later'} disabled={!later} on:click={() => show(later)}><Icon name="forward" size={16} /></button>
      </div>
      <BookFilterMenu />
    </div>
  </div>

  <div class="th-line">
    <span class="th-sub" class:scoped={!hint && tagNames.length > 0}>{hint || summaryLine}</span>
    <div class="th-acts">
      <TextButton pressed={$feedTranscriptOn} on:click={toggleFeedTranscript}
        title={$feedTranscriptOn ? 'Hide the text beside the ink' : 'Show each sitting’s text beside its ink'}>Transcript</TextButton>
      <span class="th-points" class:narrow={$pointedPanelOn && !panelRoom}>
        <TextButton pressed={$pointedPanelOn} on:click={togglePointedPanel} title={panelTitle}>Points to today</TextButton>
      </span>
      {#if $hasPlanner}
        <span class="th-points" class:narrow={$plannerShown && !panelRoom}>
          <TextButton pressed={$plannerShown} on:click={togglePlannerColumn} title={plannerTitle}>Planner</TextButton>
        </span>
      {/if}
      <ViewMenu options={viewOptions} />
      <TextButton tone="link" on:click={onLoadRange} disabled={busy || summary.strokes === 0}
        title="Add this range's ink to the Editor canvas (what is already there stays)">
        {busy ? 'Loading…' : summary.strokes ? `Load ${summary.strokes.toLocaleString('en-US')} ${summary.strokes === 1 ? 'stroke' : 'strokes'} into Editor` : 'Load range into Editor'}
      </TextButton>
    </div>
  </div>
  <div class="th-notes">
    <TimelineFilterChips />
    <TimelineHeadNotes />
  </div>
</div>

<style>
  .th {
    flex-shrink: 0;
    border-bottom: 1px solid var(--rule);
    /* Above the feed's sticky day headings, so the menus drop over them. No ground of its own: the
       red line (TimelineFeed) runs behind it. */
    position: relative;
    z-index: 5;
  }
  .th-strip, .th-line, .th-notes { margin-left: var(--margin-col); }

  .th-strip {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    border-bottom: 1px solid var(--rule);
  }
  .th-track { min-width: 0; min-height: 80px; padding-left: 14px; }

  /* At the foot of the head, right over the day numbers it names the month of. */
  .th-month {
    position: absolute; left: 0; bottom: 8px; width: var(--margin-col); box-sizing: border-box; padding-right: 16px;
    display: flex; flex-direction: column; align-items: flex-end; font-family: var(--font-head); white-space: nowrap;
  }
  .th-month > :global(.text-button) { margin: 0 -6px 2px 0; font-family: var(--font-body); }
  .th-month span { font-size: 14px; line-height: 20px; color: var(--text-soft); }
  .th-month b { font-size: 21px; font-weight: 700; line-height: 26px; color: var(--text); }
  .th-range > button {
    display: inline-flex; align-items: center; justify-content: center; flex: none; padding: 8px 1px;
    border: none; border-radius: var(--radius); background: none; color: var(--text-soft); cursor: pointer;
  }
  .th-range > button { padding: 6px 2px; }
  .th-range > button:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  .th-range > button:disabled { opacity: 0.35; cursor: default; }

  .th-pick { display: flex; align-items: center; gap: 2px 18px; padding: 0 20px 0 22px; }
  .th-zoom { display: flex; gap: 14px; }
  .th-zoom button { padding: 6px 0; border: none; background: none; color: var(--text-soft); font-size: 13.5px; cursor: pointer; }
  .th-zoom button:hover:not(:disabled) { color: var(--text); text-decoration: underline; text-underline-offset: 3px; }
  .th-zoom button.on { color: var(--text); font-weight: 700; }
  .th-zoom button:disabled { opacity: 0.5; cursor: default; }
  .th-range { display: flex; align-items: center; }

  .th-line {
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0 16px;
    min-height: 34px; padding: 2px 20px 2px 24px;
  }
  .th-sub { font-size: 13px; color: var(--text-soft); font-variant-numeric: tabular-nums; }
  .th-sub.scoped { color: var(--link); }
  .th-acts { display: flex; align-items: center; gap: 2px 10px; margin-left: auto; }
  /* On, but no room for the column: dashed, so it is clear why no column shows. */
  .th-points.narrow > :global(button) { background: none; outline: 1px dashed var(--link); outline-offset: -1px; }
  /* The View button reads as the words beside it. */
  .th-acts :global(.vm-btn) { padding: 4px 6px; border-color: transparent; background: none; color: var(--text); font-size: 13.5px; font-weight: 400; line-height: 1.5; }
  .th-acts :global(.vm-btn:hover), .th-acts :global(.vm-btn.open) { background: var(--hover); }

  .th-notes { display: flex; flex-wrap: wrap; gap: 0 24px; padding: 0 20px 0 24px; }
  .th-notes > :global(*) { margin-bottom: 6px; }

  /* Two short rows at the right instead of one long one, so a month keeps its day numbers. */
  @media (max-width: 1340px) {
    .th-pick { display: grid; grid-template-columns: auto auto; justify-content: start; padding-left: 16px; }
    .th-range { grid-column: 1 / -1; grid-row: 2; margin-left: -6px; }
  }
</style>
