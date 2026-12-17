<!--
  TaskDateStrip.svelte: the Tasks view's strip (Field Book): open tasks by the day they were written, filled for TODO,
  outlined for WAITING. It counts what the notebook type filter, the state chips and the find box leave in
  (stores/tasks.js foundTaskRows). Tasks have no deadlines: nothing here is about a date written inside a task.

  Month / Year / All, and the wheel as on the Timeline's strip (zoom under the pointer, sideways to scroll), set the
  view only. A column is a day, a week or a month, whichever is wide enough to click (lib/task-strip.js); a click shows
  only its tasks (`taskDays`), another click shows every day again. The oldest open task is named at the left, a click
  away, and marked on the strip. "7 earlier" / "3 later" count the open tasks out of view and go to them.
-->
<script context="module">
  // The zoom and place, for the session (the strip remounts with the view).
  let saved = { mode: 'month', view: null, atEnd: true };
</script>

<script>
  import { tick } from 'svelte';
  import { visibleTaskRows, foundTaskRows, taskStatesShown, taskDays } from '$stores/tasks.js';
  import { rowsInStates, taskCounts, openTasks } from '$lib/tasks.js';
  import { dayKey } from '$lib/timeline.js';
  import { stripLabels, zoomView, panView } from '$lib/timeline-range.js';
  import {
    TASK_STRIP_MODES, countByDay, oldestOpenDay, taskStripExtent, modeView, viewWithDay, keepView, viewAtEnd, outsideView,
    stepView, taskStripColumns, columnMarks, columnTitle, monthStarts, shortDate
  } from '$lib/task-strip.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';

  const MARKS_PX = 36;         // the marks' own height, inside the strip's 80
  const NUMBER_PX = 17;        // a day this wide or more shows its number
  const OLDEST_PX = 150;       // room the oldest mark's words may need
  const ZOOM_PER_PX = 0.0015;  // wheel delta → zoom factor (exp), as on the Timeline

  let width = 0;
  let trackEl;
  let mode = saved.mode;
  let view = saved.view;
  let atEnd = saved.atEnd;
  let focusDay = null; // the column the arrow keys are on

  let today = dayKey(Date.now());
  $: $visibleTaskRows, (today = dayKey(Date.now())); // read again as tasks change, so it moves on after midnight

  // The days covered come from the rows before the find box, so typing in it never moves the strip.
  $: extent = taskStripExtent(rowsInStates($visibleTaskRows, $taskStatesShown), today);
  $: follow(extent);
  $: counts = countByDay($foundTaskRows);
  $: open = openTasks(taskCounts($foundTaskRows));
  $: undated = openTasks(taskCounts($foundTaskRows.filter((r) => !r.day)));
  $: oldest = oldestOpenDay(counts);
  $: strip = width ? taskStripColumns(counts, view, extent, width) : null;
  $: columns = strip ? strip.columns : [];
  $: outside = outsideView(counts, columns);
  $: numbered = !!strip && strip.unit === 'day' && width / columns.length >= NUMBER_PX;
  $: labels = strip && !numbered ? stripLabels(strip.layout, width) : [];
  $: oldestCol = counts.length > 1 && oldest ? columns.find((c) => c.from <= oldest && c.to >= oldest) : null;
  $: oldestText = numbered ? 'oldest' : `oldest, ${oldest ? shortDate(oldest, today) : ''}`;
  $: flip = !!oldestCol && oldestCol.left * width > width - OLDEST_PX;
  // The month names give way to the oldest mark where they would meet.
  $: months = numbered
    ? monthStarts(columns, 80 / width).filter((m) => !oldestCol || Math.abs(m.left - oldestCol.left) * width > 84)
    : [];
  const enabled = (c) => c.todo + c.waiting + c.closed > 0;
  const picked = (c, pick) => !!pick && c.from <= pick.to && c.to >= pick.from;
  // One tab stop: the column last used, else the picked one, else the newest with tasks.
  $: stop = (columns.find((c) => enabled(c) && c.from === focusDay) || columns.find((c) => enabled(c) && picked(c, $taskDays))
    || [...columns].reverse().find(enabled) || {}).from;

  function setView(v, m) {
    view = v;
    mode = m;
    atEnd = viewAtEnd(v, extent);
    saved = { mode, view, atEnd };
  }
  function follow(ext) {
    setView(keepView(view, mode, ext, atEnd), mode);
  }
  const step = (dir) => setView(stepView(dir, view, counts, extent), mode);

  function pick(c) {
    focusDay = c.from;
    const now = $taskDays;
    // Clears when the column holds the whole pick, also a day picked before the strip went to weeks.
    taskDays.set(now && now.from >= c.from && now.to <= c.to ? null : { from: c.from, to: c.to });
  }

  /** The oldest open task's day: in view, and only its tasks. */
  function showOldest() {
    setView(viewWithDay(view, oldest, extent), mode);
    taskDays.set({ from: oldest, to: oldest });
  }

  function wheel(e) {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? width : 1;
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;
    if (Math.abs(dx) > Math.abs(dy)) {
      setView(panView(view, (dx / Math.max(1, width)) * view.span, extent), mode);
      return;
    }
    if (!dy || !strip) return;
    const r = trackEl.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
    const next = zoomView(view, strip.layout.start + f * strip.layout.span, f, Math.exp(dy * ZOOM_PER_PX), extent);
    setView(next, next.span >= extent.totalDays ? 'all' : null);
  }

  /** ← → move between columns that have tasks, on to the next day with one past an end. */
  async function key(e, c) {
    const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!dir || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    const next = () => (dir < 0
      ? [...columns].reverse().find((x) => enabled(x) && x.from < c.from)
      : columns.find((x) => enabled(x) && x.from > c.from));
    let to = next();
    if (!to) {
      const beyond = dir < 0
        ? [...counts].reverse().find((d) => d.day < columns[0].from)
        : counts.find((d) => d.day > columns[columns.length - 1].to);
      if (!beyond) return;
      setView(viewWithDay(view, beyond.day, extent), mode);
      await tick();
      to = next();
    }
    if (!to) return;
    focusDay = to.from;
    await tick();
    trackEl?.querySelector(`[data-day="${to.from}"]`)?.focus();
  }
</script>

<div class="strip">
  <div class="left">
    <span class="n">{open} open</span>
    <span class="by" title={undated ? `${undated} of them have no date, so they are not on the strip` : null}>by day written</span>
    {#if oldest}
      <button type="button" class="old" on:click={showOldest} title="Show the oldest open tasks, written {shortDate(oldest, today)}">oldest {shortDate(oldest, today)}</button>
    {/if}
  </div>

  <div class="track" bind:clientWidth={width} bind:this={trackEl} role="group" aria-label="Open tasks by the day they were written"
    on:wheel|nonpassive={wheel}>
    {#each months as m (m.text)}<span class="month" style:left="{m.left * 100}%">{m.text}</span>{/each}
    {#if oldestCol}
      <span class="month oldest" aria-hidden="true" style:left={flip ? null : `${Math.max(0, oldestCol.left) * 100}%`}
        style:right={flip ? `${Math.max(0, 1 - oldestCol.left - oldestCol.width) * 100}%` : null}>{oldestText}</span>
    {/if}
    {#each columns as c (c.from)}
      {@const m = columnMarks(c, strip.max, MARKS_PX)}
      <button type="button" class="col" class:on={picked(c, $taskDays)} class:out={$taskDays && !picked(c, $taskDays)}
        class:today={c.from <= today && c.to >= today} class:has={c.todo + c.waiting > 0}
        style:left="{c.left * 100}%" style:width="{c.width * 100}%" data-day={c.from}
        disabled={!enabled(c)} tabindex={c.from === stop ? 0 : -1} aria-pressed={picked(c, $taskDays)}
        aria-label={columnTitle(c, today)} title={columnTitle(c, today)}
        on:click={() => pick(c)} on:keydown={(e) => key(e, c)}>
        <span class="marks" aria-hidden="true">
          {#if m.blocks}
            {#each { length: c.waiting } as _}<i class="wait" style:height="{m.unitPx - 2}px"></i>{/each}
            {#each { length: c.todo } as _}<i style:height="{m.unitPx - 2}px"></i>{/each}
          {:else}
            {#if m.waitingPx}<i class="wait" style:height="{m.waitingPx}px"></i>{/if}
            {#if m.todoPx}<i style:height="{m.todoPx}px"></i>{/if}
          {/if}
        </span>
        <span class="num" aria-hidden="true">{numbered ? Number(c.from.slice(8)) : ''}</span>
      </button>
    {/each}
    {#each labels as l (l.x)}
      <span class="tick" aria-hidden="true" style:left="{Math.max(0, Math.min(l.x, width - l.text.length * 7))}px">{l.text}</span>
    {/each}
  </div>

  <div class="right">
    <!-- Month and Year are the newest ones: moved away from today none is chosen, so a click goes back. -->
    <Segmented items={TASK_STRIP_MODES} value={atEnd ? mode : null} label="Days shown on the strip" onChange={(m) => setView(modeView(m, extent), m)} />
    <div class="more">
      <TextButton tone="soft" disabled={!outside.earlier} title="Open tasks written before the days shown" on:click={() => step(-1)}>‹ {outside.earlier} earlier</TextButton>
      <TextButton tone="soft" disabled={!outside.later} title="Open tasks written after the days shown" on:click={() => step(1)}>{outside.later} later ›</TextButton>
    </div>
  </div>
</div>

<style>
  .strip { display: grid; grid-template-columns: var(--margin-col) minmax(0, 1fr) auto; align-items: center; border-bottom: 1px solid var(--rule); }
  .left { display: flex; flex-direction: column; align-items: flex-end; padding: 0 14px 0 8px; text-align: right; }
  .n { font-family: var(--font-head); font-size: 19px; font-weight: 700; line-height: 1.2; font-variant-numeric: lining-nums; }
  .by { font-size: 12.5px; color: var(--text-soft); }
  .old { padding: 0; border: none; background: none; color: var(--link); font-size: 12.5px; cursor: pointer; }
  .old:hover { text-decoration: underline; }

  .track { position: relative; height: 80px; margin-left: 14px; overflow: hidden; }
  .month { position: absolute; top: 3px; padding: 0 4px; font-size: 12.5px; line-height: 16px; color: var(--text-soft); white-space: nowrap; pointer-events: none; z-index: 1; }
  .oldest { color: var(--text); font-weight: 600; }
  .col {
    position: absolute; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: flex-end; align-items: center;
    padding: 0 0 2px; border: none; background: none; color: var(--text-soft); cursor: pointer;
  }
  .col:disabled { cursor: default; }
  .col:hover:not(:disabled) { background: var(--hover); }
  .col.on { background: var(--select); }
  .col:focus-visible { outline-offset: -2px; }
  .marks { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 100%; padding-bottom: 3px; }
  i { display: block; width: min(11px, 72%); flex: none; background: var(--link); }
  i.wait { border: 1.5px solid var(--link); background: var(--paper); }
  .out i { background: var(--bar); }
  .out i.wait { border-color: var(--bar); background: var(--paper); }
  .num { display: block; height: 20px; font-family: var(--font-head); font-size: 15px; line-height: 18px; }
  .has .num { color: var(--text); font-weight: 700; }
  .today .num { min-width: min(18px, 100%); text-align: center; border-bottom: 2px solid var(--cover); }
  .tick { position: absolute; bottom: 4px; font-size: 12px; line-height: 16px; color: var(--text-soft); white-space: nowrap; pointer-events: none; }

  .right { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; padding: 0 24px 0 20px; }
  .more { display: flex; gap: 4px; margin-right: -6px; }
  .more :global(button) { font-size: 12.5px; padding: 2px 6px; font-variant-numeric: tabular-nums; }
</style>
