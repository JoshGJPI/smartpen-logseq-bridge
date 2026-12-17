<!--
  ActivityStrip.svelte — the days with ink as one horizontal strip across the
  top of the Timeline feed, with the range as a window on it
  (reading-first package C; zoom and scroll Nov 2026; the Field Book look Dec 2026).

  While a day has room (STRIP_DAY_CELL_PX) each shows its weekday letter, a bar and its
  number; below that the bars take the height and the labels thin out to weeks, months,
  then years. Today has the orange underline. The strip reaches whole months, from the
  first with ink to today's (stripMonths), but a range only takes days from the first ink
  to the last, or today.

  The wheel zooms in or out around the month under the pointer (shaded while hovered), from
  14 days to all the ink; sideways scroll and the thin bar at the foot pan. Columns follow
  the calendar (days, Monday weeks, months); every calendar day is counted (gaps are
  information). The view opens on the range's month, then follows the range only when the
  range leaves it (‹ ›, Today, Range ▾, the feed growing it); it is kept for the session.
  TimelineHead drives it too: go('month' | 'year' | 'all') and step(±1) change the view,
  never the range; `title` and `zoom` say what it shows.

  Drag the window to slide the range (its length kept), drag either edge to
  resize it, or drag across the strip to pick a new range; dragging near
  either end scrolls the view. A click on a day picks it; on a day already in the range
  it scrolls the feed there (the Days panel's job until Dec 2026). ←/→ on the focused window
  slide it a day, Shift+←/→ moves its end. While dragging only the window moves; the range is
  set once, on release, so the feed is not rebuilt for every pixel of a drag.
  Reads `timelineDays`, the book-filtered totals, like every other date view.
-->
<script context="module">
  // The zoom and scroll, for the session (the strip remounts with the feed).
  let savedView = null;
  let hintSeen = false; // the first-hover hint was shown (TL-13)
</script>

<script>
  import StripScroll from './StripScroll.svelte';
  import { timelineDays, timelineRange, feedDayInView, setTimelineRange, requestFeedJump } from '$stores';
  import { timelinePickedRange } from '$stores/timeline.js';
  import { feedEmptyDays } from '$stores/feed-empty-days.js';
  import {
    stripMonths, stripLayout, stripLabels, stripDayCells, STRIP_DAY_CELL_PX, monthView, followView, turnToDay, isWholeMonth, rebaseView, keepInView,
    zoomView, panView, zoomTo, stepView, viewZoom, viewTitle, columnTitle,
    monthOf, dayAtFraction, windowFraction, moveWindow, resizeWindow, dayOffset
  } from '$lib/timeline-range.js';
  import { addDays } from '$lib/timeline.js';

  /** Out: what the view shows ("December", "2026"), and 'month' | 'year' | 'all' | null. */
  export let title = '';
  export let zoom = null;
  /** Out: can the view step earlier / later. */
  export let ends = { earlier: false, later: false };
  /** Out: the hint for a first visit, or ''. */
  export let hint = '';

  const EDGE_PX = 14;          // dragging this close to an end scrolls the view
  const CLICK_PX = 4;          // a press that moves less is a click
  const ZOOM_PER_PX = 0.0015;  // wheel delta → zoom factor (exp)
  const HINT = 'Drag to pick days, drag the range or its edges to move it, scroll to zoom. The small blue arrow is the day at the top of the feed.';

  let width = 0;
  let trackEl;
  let view = null;     // { first, start, span }, see lib/timeline-range.js
  let drag = null;     // { mode, startDay, startX, moved, outside, from, to }
  let preview = null;  // the window while dragging
  let hover = null;    // the month under the pointer, { from, to }
  let tip = '';        // the column under the pointer, in words

  $: today = $feedEmptyDays.today;
  $: extent = stripMonths($timelineDays, today);
  $: followRange(extent, $timelineRange);
  // Above `layout`: Svelte can't see that this sets `view`, so what reads `view` must come after it.
  $: turnWithFeed($feedDayInView);
  $: layout = view && width ? stripLayout($timelineDays, view, width, extent) : null;
  $: pxPerDay = layout ? width / layout.span : 0;
  $: cells = pxPerDay >= STRIP_DAY_CELL_PX ? stripDayCells(layout) : null;
  $: inkDays = new Map($timelineDays.map((d) => [d.day, d]));
  $: shown = preview || $timelineRange;
  $: win = windowFraction(shown.from, shown.to, layout);
  $: spy = middleOf($feedDayInView, layout);
  $: now = layout ? windowFraction(today, today, layout) : null;
  $: labels = cells ? [] : stripLabels(layout, width);
  // Shading a month that fills the view would only tint the whole strip.
  $: hoverBox = !drag && hover && layout ? monthBox(hover, layout) : null;
  $: hoverShown = hoverBox && hoverBox.w < layout.span * 0.9;

  $: title = viewTitle(view, extent, today);
  $: zoom = viewZoom(view, extent);
  $: ends = { earlier: !!view && view.start > 0.01, later: !!view && view.start + view.span < extent.totalDays - 0.01 };

  /** Month / Year / All: the view only. */
  export function go(to) {
    if (view && extent) setView(zoomTo(to, view, $timelineRange, extent));
  }

  /** The arrows beside the month. */
  export function step(dir) {
    if (view && extent) setView(stepView(view, dir, extent));
  }

  function setView(v) {
    view = v;
    savedView = v;
  }

  /** Keep the range in sight when it changes elsewhere; open on its month (wider for a longer range). */
  function followRange(ext, range) {
    if (!ext) { view = null; return; }
    const base = rebaseView(view || savedView, ext);
    const picked = $timelinePickedRange;
    const grown = !!picked && !!picked.from && (picked.from !== range.from || picked.to !== range.to);
    // Grown by scrolling: a month's view stays one month, the one at the top of the feed, rather than zooming out.
    if (base && grown && isWholeMonth(base, ext)) setView(turnToDay(base, $feedDayInView, ext));
    else if (base) setView(followView(base, range.from, range.to, ext));
    else setView(keepInView(monthView(range.to || ext.lastPick, ext), range.from, range.to, ext));
  }

  function turnWithFeed(day) {
    if (!view || !extent) return;
    const next = turnToDay(view, day, extent);
    if (next !== view) setView(next);
  }

  function middleOf(day, l) {
    const at = l && day ? dayOffset(day, l.first) : null;
    return at != null && at + 0.5 >= l.start && at + 0.5 <= l.start + l.span ? (at + 0.5 - l.start) / l.span : null;
  }

  function monthBox(m, l) {
    const a = dayOffset(m.from, l.first);
    const b = dayOffset(m.to, l.first) + 1;
    return { x: a - l.start, w: b - a };
  }

  const inRange = (c, r) => !!(r.from && r.to && c.to >= r.from && c.from <= r.to);
  // Square root, so a quiet day still shows beside a full one.
  const barH = (c, l, room) => Math.max(3, Math.sqrt(c.strokes / l.max) * room);
  $: barRoom = cells ? 22 : 38;
  $: barPad = cells ? 0.28 : 0.12;

  function fractionAt(e) {
    const r = trackEl.getBoundingClientRect();
    return (e.clientX - r.left) / Math.max(1, r.width);
  }

  const rawDayAt = (e) => dayAtFraction(fractionAt(e), layout);
  const pickable = (day) => (day < extent.firstPick ? extent.firstPick : day > extent.lastPick ? extent.lastPick : day);
  const dayAt = (e) => pickable(rawDayAt(e));

  function wheel(e) {
    if (!layout) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? width : 1;
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;
    if (Math.abs(dx) > Math.abs(dy)) {
      setView(panView(layout, (dx / Math.max(1, width)) * layout.span, extent));
      return;
    }
    // Zoom around the hovered month's middle while the month is all in view,
    // so it stays put; zoomed in closer than a month, around the pointer.
    const f = Math.min(1, Math.max(0, fractionAt(e)));
    let anchor = layout.start + f * layout.span;
    const m = monthOf(dayAtFraction(f, layout));
    const box = m && monthBox(m, layout);
    if (box && box.x >= 0 && box.x + box.w <= layout.span) anchor = layout.start + box.x + box.w / 2;
    setView(zoomView(layout, anchor, (anchor - layout.start) / layout.span, Math.exp(dy * ZOOM_PER_PX), extent));
  }

  function down(e, mode) {
    if (!layout || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const day = dayAt(e);
    const cur = $timelineRange;
    if (mode !== 'select' && !(cur.from && cur.to)) mode = 'select';
    drag = { mode, startDay: day, startX: e.clientX, moved: false, outside: rawDayAt(e) !== day, from: cur.from, to: cur.to };
    // On an empty day past the ink there is nothing to pick yet: the window stays until the press moves.
    preview = mode === 'select' && !drag.outside ? { from: day, to: day } : { from: cur.from, to: cur.to };
    trackEl.setPointerCapture?.(e.pointerId);
  }

  function move(e) {
    if (!layout) return;
    if (!drag) {
      const day = rawDayAt(e);
      const m = monthOf(day);
      if (m && m.from !== hover?.from) hover = m;
      tip = columnTitle(layout.columns.find((c) => c.from <= day && c.to >= day), inkDays.get(day)?.pages);
      return;
    }
    if (Math.abs(e.clientX - drag.startX) > CLICK_PX) drag.moved = true;
    if (!drag.moved) return;
    const r = trackEl.getBoundingClientRect();
    const x = e.clientX - r.left;
    if (x < EDGE_PX) setView(panView(layout, -layout.span * 0.02, extent));
    else if (x > r.width - EDGE_PX) setView(panView(layout, layout.span * 0.02, extent));
    const day = dayAt(e);
    if (drag.mode === 'select') {
      preview = day < drag.startDay ? { from: day, to: drag.startDay } : { from: drag.startDay, to: day };
    } else if (drag.mode === 'move') {
      preview = moveWindow(drag.from, drag.to, dayOffset(day, drag.startDay), extent.firstPick, extent.lastPick);
    } else {
      preview = resizeWindow(drag.mode, drag.from, drag.to, day);
    }
  }

  function up() {
    if (!drag) return;
    const d = drag;
    const p = preview;
    drag = null;
    preview = null;
    if (!d.moved) {
      // A click on a day of the range: the range stays, the feed goes there.
      if (d.mode === 'move') requestFeedJump(d.startDay);
      if (d.mode !== 'select' || d.outside) return;
    }
    if (p && p.from && p.to) setTimelineRange(p.from, p.to);
  }

  function key(e) {
    if (!layout || !(e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    const { from, to } = $timelineRange;
    if (!from || !to) return;
    e.preventDefault();
    const by = e.key === 'ArrowLeft' ? -1 : 1;
    const next = e.shiftKey
      ? resizeWindow('end', from, to, pickable(addDays(to, by)))
      : moveWindow(from, to, by, extent.firstPick, extent.lastPick);
    setTimelineRange(next.from, next.to);
  }
</script>

<div class="as" bind:clientWidth={width}>
  {#if layout}
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div class="as-track" class:cells={!!cells} bind:this={trackEl} title={drag ? null : tip}
      on:pointerdown={(e) => down(e, 'select')}
      on:pointerenter={() => { if (!hintSeen) { hintSeen = true; hint = HINT; } }}
      on:pointermove={move}
      on:pointerleave={() => { hover = null; hint = ''; }}
      on:pointerup={up}
      on:pointercancel={up}
      on:wheel|nonpassive={wheel}
    >
      {#if win}
        <div
          class="as-win"
          class:dragging={!!drag}
          style:left={`${win.left * 100}%`}
          style:width={`${win.width * 100}%`}
          role="slider"
          tabindex="0"
          aria-label="Range: drag to move, drag an edge to resize"
          aria-valuetext={`${shown.from} to ${shown.to}`}
          aria-valuenow={dayOffset(shown.from, layout.first)}
          on:pointerdown={(e) => down(e, 'move')}
          on:keydown={key}
        >
          <span class="as-handle start" on:pointerdown={(e) => down(e, 'start')}></span>
          <span class="as-handle end" on:pointerdown={(e) => down(e, 'end')}></span>
        </div>
      {/if}

      <svg class="as-bars" {width} height="80" aria-hidden="true">
        {#if hoverShown}
          <rect class="as-month" x={hoverBox.x * pxPerDay} width={hoverBox.w * pxPerDay} y="0" height="48" />
        {/if}
        {#each layout.columns as c (c.from)}
          {#if c.strokes > 0}
            {@const h = barH(c, layout, barRoom)}
            <rect x={(c.off - layout.start + c.len * barPad) * pxPerDay} width={c.len * (1 - 2 * barPad) * pxPerDay}
              y={46 - h} height={h} class:on={inRange(c, shown)} />
          {/if}
        {/each}
        {#if spy != null}<path class="as-spy" d={`M${spy * width - 5} 0h10l-5 5z`} />{/if}
        {#if now}
          <rect class="as-now" x={now.left * width} width={Math.max(5, now.width * width)} y={cells ? 70 : 46} height="3" />
        {/if}
      </svg>

      {#if cells}
        {#each cells as c (c.day)}
          <span class="as-day" class:ink={inkDays.has(c.day)} class:today={c.day === today} aria-hidden="true"
            style:left={`${(c.off - layout.start) * pxPerDay}px`} style:width={`${pxPerDay}px`}><i>{c.letter}</i><b>{c.n}</b></span>
        {/each}
      {:else}
        {#each labels as l (l.x)}
          <span class="as-lab" class:strong={l.strong} aria-hidden="true"
            style:left={`${l.x}px`}>{l.text}</span>
        {/each}
      {/if}
    </div>
    <StripScroll start={layout.start} span={layout.span} totalDays={layout.totalDays} {width}
      onPan={(days) => setView(panView(layout, days, extent))} />
  {/if}
</div>

<style>
  .as { position: relative; width: 100%; min-width: 0; height: 80px; overflow: hidden; user-select: none; }

  .as-track { position: absolute; inset: 0; cursor: crosshair; touch-action: none; }

  /* Drawn over the window, so its fill stays behind them; the pointer goes through to it. */
  .as-bars, .as-day, .as-lab { position: absolute; pointer-events: none; }
  .as-bars { inset: 0; display: block; }
  .as-bars rect { fill: var(--bar); }
  .as-bars rect.on { fill: var(--link); }
  .as-bars rect.as-month { fill: color-mix(in srgb, var(--link) 8%, transparent); }
  .as-bars rect.as-now { fill: var(--cover); }
  .as-spy { fill: var(--link); }

  .as-day { top: 0; bottom: 0; text-align: center; color: var(--text-soft); }
  .as-day i { position: absolute; top: 6px; left: 0; right: 0; font-size: 12px; font-style: normal; line-height: 14px; }
  .as-day b {
    position: absolute; bottom: 10px; left: 0; right: 0;
    font-family: var(--font-head); font-size: 15.5px; font-weight: 400; line-height: 22px;
  }
  .as-day.ink b { color: var(--text); font-weight: 600; }
  .as-day.today b { color: var(--text); font-size: 19px; font-weight: 700; }

  .as-lab {
    bottom: 10px; font-family: var(--font-head); font-size: 13px; line-height: 20px; color: var(--text-soft); white-space: nowrap;
  }
  .as-lab.strong { font-weight: 700; color: var(--text); }

  .as-win {
    position: absolute;
    top: 0;
    bottom: 32px;
    min-width: 7px;
    background: var(--select);
    box-shadow: inset 1.5px 0 0 var(--link), inset -1.5px 0 0 var(--link);
    cursor: grab;
  }
  .as-track.cells .as-win { bottom: 0; }
  .as-win.dragging { cursor: grabbing; }
  .as-win:focus-visible { outline: 2px solid var(--link); outline-offset: -2px; }

  .as-handle { position: absolute; top: 0; bottom: 0; width: 8px; cursor: ew-resize; }
  .as-handle.start { left: -4px; }
  .as-handle.end { right: -4px; }
</style>
