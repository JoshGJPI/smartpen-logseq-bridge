<!--
  ViewMenu.svelte — the reading pane's "View ▾" popover (reading-first package C).

  Replaces the row of toggle buttons that sat above Book View. It shows only
  the options that apply to what is on screen (lib/pane-toolbar.js
  `viewOptionsFor`); each one drives the same store or BookViewer method the
  old button did. Spread/Single and Ink + text/Ink/Text go through BookViewer,
  which asks before dropping unsaved transcript edits.
-->
<script>
  import {
    backgroundsEnabled, toggleBackgrounds, sittingHoverEnabled, toggleSittingHover,
    feedOrder, setFeedOrder
  } from '$stores';
  import { dateMarksEnabled, toggleDateMarks } from '$stores/date-marks.js';
  import { plannerInList, togglePlannerInList } from '$stores/planner-days.js';
  import { feedSizes, setFeedSize } from '$stores/feed-sizes.js';
  import { panelWidths, resetPanelWidth } from '$stores/panel-widths.js';
  import { percentOf } from '$lib/viewer/feed-columns.js';
  import { inkWeightPrefs, updateInkWeight } from '$stores/ink-weight.js';
  import { SCALE_MIN, SCALE_MAX } from '$lib/ink-weight.js';
  import { CONTENT_CHOICES } from '$lib/pane-toolbar.js';
  import { PROJECT_LABELS } from '$lib/project-label.js';
  import { timelineProjectLabel, setTimelineProjectLabel } from '$stores/project-label.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';

  /** @type {Array<'content'|'layout'|'times'|'dates'|'paper'|'order'|'projects'|'planner'|'sizes'>} */
  export let options = [];
  export let contentMode = 'strokes';
  export let spread = true;
  export let onContent = (mode) => {};
  export let onSpread = (on) => {};

  const LAYOUTS = [{ id: 'spread', label: 'Spread', title: 'Two pages side by side' }, { id: 'single', label: 'Single', title: 'One page' }];
  const ORDERS = [{ id: 'newest', label: 'Newest first' }, { id: 'oldest', label: 'Oldest first' }];

  let open = false;
  let rootEl;

  function onWindowClick(e) {
    if (open && rootEl && !rootEl.contains(e.target)) open = false;
  }

  function onKey(e) {
    if (open && e.key === 'Escape') {
      open = false;
      // Handled: the reader's Escape (clear a search highlight) leaves it alone.
      e.preventDefault();
      e.stopPropagation();
    }
  }

  // Closing after a segmented choice keeps the menu from lingering over the page;
  // the on/off rows stay open so both can be flipped in one visit.
  function choose(fn) {
    fn();
    open = false;
  }

  // The Timeline's sizes: the same widths its edges drag (stores/feed-sizes.js).
  $: sizes = options.includes('sizes') && $feedSizes
    ? [{ label: 'Page size', size: $feedSizes.pages }, { label: 'Right column size', size: $feedSizes.side }]
      .filter((r) => r.size).map((r) => ({ ...r, pct: percentOf(r.size) }))
    : [];

  $: if (!options.length) open = false;
</script>

<svelte:window on:click={onWindowClick} on:keydown={onKey} />

{#if options.length}
  <div class="vm" bind:this={rootEl}>
    <TextButton caret pressed={open ? true : null} aria-haspopup="true" aria-expanded={open} on:click={() => (open = !open)}>View</TextButton>

    {#if open}
      <div class="vm-pop" role="menu">
        {#if options.includes('content')}
          <div class="vm-row vm-content">
            <span class="vm-label">Show</span>
            <Segmented label="Show" items={CONTENT_CHOICES} value={contentMode} onChange={(id) => choose(() => onContent(id))} />
          </div>
        {/if}

        {#if options.includes('layout')}
          <div class="vm-row">
            <span class="vm-label">Pages</span>
            <Segmented label="Pages" items={LAYOUTS} value={spread ? 'spread' : 'single'} onChange={(id) => choose(() => onSpread(id === 'spread'))} />
          </div>
        {/if}

        {#if options.includes('order')}
          <div class="vm-row">
            <span class="vm-label">Order</span>
            <Segmented label="Order" items={ORDERS} value={$feedOrder} onChange={(id) => choose(() => setFeedOrder(id))} />
          </div>
        {/if}

        {#if options.includes('projects')}
          <div class="vm-row" title="Show each project chip by its number or by its name; the other shows on hover">
            <span class="vm-label">Projects</span>
            <Segmented label="Projects" items={PROJECT_LABELS} value={$timelineProjectLabel} onChange={(id) => choose(() => setTimelineProjectLabel(id))} />
          </div>
        {/if}

        {#if options.includes('times')}
          <label class="vm-check" title="Hover ink to see when it was written">
            <input type="checkbox" checked={$sittingHoverEnabled} on:change={toggleSittingHover} />
            <span>Times<span class="vm-hint">Hover ink to see when it was written</span></span>
          </label>
        {/if}

        {#if options.includes('dates')}
          <label class="vm-check" title="Underline dates written in the ink; hover for the day, click to open it">
            <input type="checkbox" checked={$dateMarksEnabled} on:change={toggleDateMarks} />
            <span>Date marks<span class="vm-hint">Underline "tomorrow", "Friday", "12/14" on the ink</span></span>
          </label>
        {/if}

        {#if options.includes('paper')}
          <label class="vm-check" title="Show the printed page behind your writing">
            <input type="checkbox" checked={$backgroundsEnabled} on:change={toggleBackgrounds} />
            <span>Paper<span class="vm-hint">Printed page behind the ink</span></span>
          </label>
        {/if}

        {#if options.includes('planner')}
          <label class="vm-check" title="List the planner's week, month and other printed pages with the day they were written">
            <input type="checkbox" checked={$plannerInList} on:change={togglePlannerInList} />
            <span>All planner pages in the list<span class="vm-hint">Off: only its dotted pages</span></span>
          </label>
        {/if}

        {#if sizes.length}
          <div class="vm-weight">
            {#each sizes as r (r.label)}
              <label class="vm-wlabel" for="vm-{r.size.id}">
                <span>{r.label}</span>
                <span class="vm-wval">{r.pct.now}%</span>
              </label>
              <input id="vm-{r.size.id}" type="range" min={r.pct.min} max={r.pct.max} step="5" value={r.pct.now} disabled={r.pct.off}
                title={r.pct.off ? 'The window is too narrow to change this' : `Up to ${r.pct.max}% fits in this window`}
                on:input={(e) => setFeedSize(r.size, Number(e.currentTarget.value))} />
              {#if $panelWidths[r.size.id] != null}
                <TextButton tone="link" on:click={() => resetPanelWidth(r.size.id)}>Reset {r.label.toLowerCase()}</TextButton>
              {/if}
            {/each}
          </div>
        {/if}

        <!-- Line weight (v4.10.0, lib/ink-weight.js): every reading view, so it is always here. -->
        <div class="vm-weight">
          <label class="vm-wlabel" for="vm-weight">
            <span>Line weight</span>
            <span class="vm-wval">{Math.round($inkWeightPrefs.scale * 100)}%</span>
          </label>
          <input id="vm-weight" type="range" min={SCALE_MIN * 100} max={SCALE_MAX * 100} step="5"
            value={Math.round($inkWeightPrefs.scale * 100)}
            on:input={(e) => updateInkWeight({ scale: Number(e.currentTarget.value) / 100 })} />
          <label class="vm-check" title="Draw lines on small notebook pages thinner, so they look like those on larger pages">
            <input type="checkbox" checked={$inkWeightPrefs.match} on:change={(e) => updateInkWeight({ match: e.currentTarget.checked })} />
            <span>Match page sizes<span class="vm-hint">Thinner lines on small notebooks</span></span>
          </label>
          {#if $inkWeightPrefs.scale !== 1}
            <TextButton tone="link" on:click={() => updateInkWeight({ scale: 1 })}>Reset to 100%</TextButton>
          {/if}
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .vm { position: relative; flex-shrink: 0; }
  .vm-pop {
    position: absolute; top: calc(100% + 6px); right: 0; z-index: 50; min-width: 290px; display: flex; flex-direction: column; gap: 12px;
    padding: 14px; background: var(--paper); border: 1px solid var(--rule); box-shadow: var(--shadow-menu);
  }
  .vm-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .vm-label { font-size: 13px; color: var(--text-soft); }
  .vm-check { display: flex; align-items: flex-start; gap: 8px; font-size: 13.5px; cursor: pointer; }
  .vm-check input { margin-top: 4px; }
  .vm-hint { display: block; font-size: 12.5px; color: var(--text-soft); }
  .vm-weight { display: flex; flex-direction: column; gap: 6px; border-top: 1px solid var(--rule); padding-top: 12px; }
  .vm-wlabel { display: flex; justify-content: space-between; font-size: 13.5px; }
  .vm-wval { font-variant-numeric: tabular-nums; color: var(--text-soft); }
  .vm-weight input[type='range'] { width: 100%; accent-color: var(--link); }
</style>
