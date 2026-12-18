<!--
  RangeMenu.svelte — the Timeline's "Range ▾" (reading-first package C).

  One place in the feed to set the range: a month (‹ year › over the twelve; a month
  with no ink is grey) or the whole year, From / To, and the presets
  (Latest day, 1, 7, 30 days). The button's own text is the range, so the feed head
  says it once. Writes go through `setTimelineRange`, the same store the
  strip uses.

  v4.0.0 (TL-12): each preset names the dates it picks ("Week to 3 Nov · 28 Oct – 3 Nov",
  "Just 3 Nov" for the end day), and To has the same max as From.
-->
<script>
  import TextButton from '../ui/TextButton.svelte';
  import { timelineRange, timelineRangeExtent, setTimelineRange } from '$stores';
  import Icon from '../ui/Icon.svelte';
  import { timelineDays } from '$stores';
  import { monthChoices, yearRange } from '$lib/range-picker.js';
  import { RANGE_PRESETS, rangePreset, presetText } from '$lib/timeline-range.js';

  /** The range, short: "Dec 10 to 16". */
  export let label = '';
  /** Tooltip: the range in full. */
  export let title = '';

  /** The days a range may take, { firstPick, lastPick } (stripMonths). */
  export let bounds = null;

  let open = false;
  let rootEl;

  $: range = $timelineRange;
  $: extent = $timelineRangeExtent;

  // The year the months are of: the range's own each time the menu opens.
  let year = 0;
  $: if (open) year = Number(($timelineRange.to || bounds?.lastPick || '').slice(0, 4)) || new Date().getFullYear();
  $: firstYear = bounds ? Number(bounds.firstPick.slice(0, 4)) : year;
  $: lastYear = bounds ? Number(bounds.lastPick.slice(0, 4)) : year;
  $: months = open ? monthChoices(year, $timelineDays, bounds) : [];
  $: allYear = open ? yearRange(String(year), bounds) : null;
  const same = (a, b) => !!a && a.from === b.from && a.to === b.to;

  function pick(r) {
    if (r) setTimelineRange(r.from, r.to);
    open = false;
  }

  // Handlers read $timelineRange, not `range`: a `$:` value only catches up at
  // the next flush, so From then To in quick succession would see a stale end.
  function applyPreset(id) {
    const r = rangePreset(id, $timelineRange, extent);
    if (r) setTimelineRange(r.from, r.to);
    open = false;
  }

  function onFrom(e) {
    if (e.target.value) setTimelineRange(e.target.value, $timelineRange.to || e.target.value);
  }

  function onTo(e) {
    if (e.target.value) setTimelineRange($timelineRange.from || e.target.value, e.target.value);
  }

  function onWindowPointer(e) {
    if (open && rootEl && !rootEl.contains(e.target)) open = false;
  }

  function onKey(e) {
    if (open && e.key === 'Escape') { open = false; e.preventDefault(); }
  }
</script>

<svelte:window on:pointerdown={onWindowPointer} on:keydown={onKey} />

<div class="rm" bind:this={rootEl}>
  <TextButton caret aria-haspopup="true" aria-expanded={open} title={title || 'Change the range'} on:click={() => (open = !open)}>
    <span class="rm-label">{label || 'Pick a range'}</span>
  </TextButton>

  {#if open}
    <div class="rm-pop" role="dialog" aria-label="Dates to show">
      <div class="rm-year">
        <button type="button" class="rm-step" disabled={year <= firstYear} aria-label="Year before" on:click={() => (year -= 1)}><Icon name="back" size={16} /></button>
        <b>{year}</b>
        <button type="button" class="rm-step" disabled={year >= lastYear} aria-label="Year after" on:click={() => (year += 1)}><Icon name="forward" size={16} /></button>
        <button type="button" class="rm-all" class:on={same(allYear, range)} disabled={!allYear} on:click={() => pick(allYear)}>All of {year}</button>
      </div>
      <div class="rm-months">
        {#each months as m (m.key)}
          <button type="button" class:on={same(m.range, range)} disabled={!m.ink || !m.range} title={m.ink ? null : 'Nothing written'}
            on:click={() => pick(m.range)}>{m.label}</button>
        {/each}
      </div>
      <div class="rm-fields">
        <label>
          <span>From</span>
          <input type="date" value={range.from || ''} max={extent?.last || null} on:change={onFrom} />
        </label>
        <label>
          <span>To</span>
          <input type="date" value={range.to || ''} max={extent?.last || null} on:change={onTo} />
        </label>
      </div>
      <div class="rm-presets">
        {#each RANGE_PRESETS as p (p.id)}
          {@const t = presetText(p.id, range, extent)}
          <button type="button" on:click={() => applyPreset(p.id)} disabled={!extent}>
            {t.label}{#if t.dates}<span class="rm-dates">{t.dates}</span>{/if}</button>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .rm { position: relative; min-width: 0; }

  .rm-label { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .rm-pop {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 20;
    width: 300px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px;
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: 0;
    box-shadow: var(--shadow-menu);
  }

  .rm-year { display: flex; align-items: center; gap: 4px; }
  .rm-year b { min-width: 44px; text-align: center; font-family: var(--font-head); font-size: 17px; font-weight: 700; }
  .rm-year button, .rm-months button { border: none; border-radius: var(--radius); background: none; color: var(--text); font-size: 13.5px; cursor: pointer; }
  .rm-step { display: inline-flex; padding: 6px; }
  .rm-all { margin-left: auto; padding: 5px 8px; }
  .rm-months { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; padding-bottom: 12px; border-bottom: 1px solid var(--rule); }
  .rm-months button { padding: 7px 0; }
  .rm-year button:hover:not(:disabled), .rm-months button:hover:not(:disabled) { background: var(--hover); }
  .rm-year button.on, .rm-months button.on { background: var(--select); font-weight: 700; }
  .rm-year button:disabled, .rm-months button:disabled { color: var(--text-soft); opacity: 0.5; cursor: default; }

  .rm-fields { display: flex; gap: 8px; }

  .rm-fields label {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
    color: var(--text-soft);
  }

  .rm-fields input {
    width: 100%;
    padding: 5px 6px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-size: 13px;
    color: var(--text);
  }

  .rm-presets { display: flex; flex-wrap: wrap; gap: 6px; }

  .rm-presets button {
    padding: 5px 10px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text-soft);
    font-size: 12.5px;
    cursor: pointer;
  }

  .rm-presets button:hover:not(:disabled) { background: var(--select); border-color: var(--link); }
  .rm-presets button:disabled { opacity: 0.5; cursor: default; }
  .rm-dates { margin-left: 6px; color: var(--text-soft); font-variant-numeric: tabular-nums; }
</style>
