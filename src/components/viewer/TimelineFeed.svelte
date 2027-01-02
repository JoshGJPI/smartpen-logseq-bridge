<!--
  TimelineFeed.svelte — the Timeline destination: the strip's range as one
  scrolling column, each sitting's text beside its ink, newest first by default.

  Browsing here is read-only and cheap, so it follows the range live —
  there is no "load" step to see a range. Putting ink on the canvas is the
  deliberate act, at three sizes: a card, a day, or the whole range.

  Lazy loading: the outline (days, pages, counts) comes from the capture-date
  index with no page reads. Each FeedDay registers its element here; one
  IntersectionObserver marks days within 1.5 screens as active (they read their
  pages), and a wider one (4 screens) lets them go again, so a month-long range
  never holds more than a few days of pages. Pages are shared through one
  ref-counted loader, since most pages hold ink from more than one day.

  Endless scroll: scrolling toward the end of the range grows the RANGE by the
  next few days with ink (earlier when newest is on top), rather than keeping a
  private extension. The strip's window and the head's tally then keep describing
  exactly what the feed shows, and "Load range into Editor" loads what you
  scrolled through. The range itself is set in the head (TimelineHead: the range
  button and the activity strip); both write the same store.
  Growing runs only on a user scroll or wheel (or Show earlier days) — opening
  the feed never widens a range you picked. The foot of the feed is FeedEnd.

  Everything here reads the book-filtered index, so an excluded notebook is
  gone from the outline, the cards, the sittings and the loads alike.

  v4.0.0 (V4-25): the feed keeps your place (timelinePlace: the day in view and
  the card opened; Open page → Back returns to them and outlines the card), and
  answers timelineFocus (a sitting asked for by Back or by ink clicked in the
  Library). The loads live in stores/timeline-actions.js, the messages in
  FeedStatus, the notes under the head in TimelineHeadNotes.

  v4.8.0: with the head's "Points to today" switch on and room for it (PANEL_MIN_PANE), each day gets
  its PointedHerePanel column. Narrower panes keep the inline line.

  Its Planner switch shows the day's column of a dated planner in that same place (viewer/PlannerDay.svelte),
  and the list holds only a planner's dotted pages (stores/planner-days.js listIndex).

  Field Book (slice 2): the feed takes the whole width. One red margin line runs through the head and the feed
  (`.tf-line`), day numbers and times left of it. lib/viewer/feed-columns.js works out the column widths, so a day not
  read yet can guess its height from the ink's width.

  v4.10.0 (hybrid empty days): a day without ink gets a compact FeedEmptyDay header when notes point
  at it, when it is today, or when it is the range's only day (a jump's landing); other empty runs
  stay FeedGap lines. At the present (the range reaches the newest ink) today and referenced days up
  to 90 days ahead show above it (stores/feed-empty-days.js). They change no range or tally.

  The live pen window (docs/TIMELINE-LIVE-PEN-SPEC.md) sits in today's section, whatever the filters;
  with no days at all yet (no ink saved, or no folder) it shows above the status instead.
-->
<script>
  import { onMount, onDestroy, tick } from 'svelte';
  import FeedDay from './FeedDay.svelte';
  import TimelineHead from './TimelineHead.svelte';
  import FeedEnd from './FeedEnd.svelte';
  import FeedStatus from './FeedStatus.svelte';
  import FeedGap from './FeedGap.svelte';
  import FeedEmptyDay from './FeedEmptyDay.svelte';
  import LiveInkWindow from './LiveInkWindow.svelte';
  import LiveInkPill from './LiveInkPill.svelte';
  import { liveWindow } from '$stores/live-ink.js';
  import { spanLabel } from '$lib/timeline-span-label.js';
  import { createDayWatcher } from '$lib/viewer/feed-watch.js';
  import { createStartPin, firstRangeDay } from '$lib/viewer/feed-start-pin.js';
  import { feedSkeleton, extendFeedRange } from '$lib/timeline-feed.js';
  import { feedColumns, PANEL_MIN_PANE } from '$lib/viewer/feed-columns.js';
  import { feedEmptyDays } from '$stores/feed-empty-days.js';
  import { dayTotals, dayLabel, dayStart } from '$lib/timeline.js';
  import { feedKeyOf, placeMatches, focusFresh } from '$lib/timeline-place.js';
  import { createFeedPageLoader } from '$lib/viewer/feed-pages.js';
  import {
    timelineIndex, timelineIndexFiltered, timelineExcludedBooks, timelineTypeExcludedBooks, timelineTagFilter, timelineFiltering, timelineLoading, timelineError,
    timelineRange, timelineDays, loadTimeline, setTimelineRange,
    feedOrder, feedDayInView, feedJumpRequest, openPageInLibrary
  } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import { openTaskLine } from '$stores/tasks.js';
  import { timelinePlace, timelinePickedRange, timelineFocus } from '$stores/timeline.js';
  import { pointedPanelOn } from '$stores/pointed-here.js';
  import { plannerShown, listIndex } from '$stores/planner-days.js';
  import { feedTranscriptOn } from '$stores/feed-transcript.js';
  import { panelWidths } from '$stores/panel-widths.js';
  import { noteFeedSizes } from '$stores/feed-sizes.js';
  import {
    timelineLoadBusy, loadTimelineSession, loadTimelineDay, loadTimelineRange
  } from '$stores/timeline-actions.js';

  // Days with ink added each time the feed runs out.
  const EXTEND_DAYS = 3;

  const loader = createFeedPageLoader();
  let scrollEl;
  let endEl;
  let paneWidth = 0;
  // Before everything that reads the list: a store set later in the same update wouldn't rerun it.
  let viewHeight = 0;

  $: busy = $timelineLoadBusy;
  $: range = $timelineRange;
  $: order = $feedOrder;
  $: marks = $feedEmptyDays;
  $: today = marks.today;
  $: skeleton = feedSkeleton($listIndex, $listIndex === $timelineIndexFiltered ? $timelineDays : dayTotals($listIndex), range.from, range.to, order, marks);
  $: inkDays = $timelineDays.some((d) => d.day >= range.from && d.day <= range.to);
  // The column beside each day: the notes that point at it, its planner column, or both.
  $: points = $pointedPanelOn && paneWidth >= PANEL_MIN_PANE;
  $: planner = $plannerShown && paneWidth >= PANEL_MIN_PANE;
  $: panel = points || planner;
  $: columns = feedColumns(paneWidth, panel, { text: $feedTranscriptOn, widths: $panelWidths });
  $: noteFeedSizes(columns.sizes);
  $: holdPlace(panel, columns);
  $: more = extendFeedRange($timelineDays, range.from, range.to, order, EXTEND_DAYS);
  $: filtering = $timelineFiltering;
  // What shows instead of days: no folder, an error, the first read, or no ink at all (V4-25 d).
  $: status = !$dataFolderReady ? 'nofolder'
    : $timelineError ? 'error'
      : $timelineLoading && !$timelineIndex ? 'loading'
        : $timelineIndex && !dayTotals($timelineIndex).length ? 'noink' : null;

  // ---- labels ---------------------------------------------------------------
  $: rangeLabel = spanLabel(range.from, range.to, { day: 'numeric', month: 'long', year: 'numeric' });
  // The far end of the ink the feed can reach, for the "that's everything" line.
  $: farDay = order === 'oldest'
    ? $timelineDays[$timelineDays.length - 1]?.day
    : $timelineDays[0]?.day;

  // ---- lazy loading -----------------------------------------------------------
  let near = new Set();
  const watcher = createDayWatcher({
    getRoot: () => scrollEl,
    getNear: () => near,
    setNear: (n) => { near = n; }
  });
  const { elements, register } = watcher;

  // ---- endless scroll ---------------------------------------------------------
  function endIsNear() {
    if (!endEl || !scrollEl) return false;
    const view = scrollEl.getBoundingClientRect();
    return endEl.getBoundingClientRect().top - view.bottom < view.height * 1.5;
  }

  let extending = false;
  // Grow the range while the end is still within reach. One step can fall
  // short — three quiet days may be shorter than a screen — so it loops, with a
  // cap, re-measuring once the new days have mounted and pushed the end down.
  // `grown`: the picked range stays, so the head can offer Back to it (V4-25 c).
  async function extendWhileNear(force = false) {
    if (extending) return;
    extending = true;
    try {
      for (let i = 0; i < 12 && more && (force || endIsNear()); i++) {
        force = false;
        setTimelineRange(more.from, more.to, { grown: true });
        await tick();
      }
    } finally {
      extending = false;
    }
  }

  function onWheel(event) {
    release();
    // Covers a feed shorter than its viewport, which has nothing to scroll and
    // so fires no scroll events at all.
    if (event.deltaY > 0 && endIsNear()) extendWhileNear();
  }

  // ---- scroll-spy: which day heads the viewport ------------------------------
  let spyQueued = false;
  function onScroll() {
    if (spyQueued) return;
    spyQueued = true;
    requestAnimationFrame(() => {
      spyQueued = false;
      updateSpy();
      if (pin.holding()) return; // not the user's scroll yet: never grows the range
      if (endIsNear()) extendWhileNear();
    });
  }

  // The place is written only once this mount has settled where it starts
  // (top, or the place it came back to), so the first spy can't overwrite it.
  let placeReady = false;

  function updateSpy() {
    if (!scrollEl) return;
    const top = scrollEl.getBoundingClientRect().top + 8;
    let best = null;
    for (const [el, day] of elements) {
      const r = el.getBoundingClientRect();
      if (r.bottom > top && (!best || r.top < best.top)) best = { top: r.top, day };
    }
    feedDayInView.set(best ? best.day : null);
    if (placeReady && best && best.day !== $timelinePlace?.day) savePlace({ day: best.day });
  }

  // ---- your place (V4-25 a): the day in view and the card opened -------------
  function savePlace(change) {
    const prev = $timelinePlace;
    const same = prev && prev.feedKey === feedKey;
    timelinePlace.set({
      feedKey,
      range: { from: range.from, to: range.to },
      picked: { ...$timelinePickedRange },
      day: change.day || (same ? prev.day : null),
      card: change.card !== undefined ? change.card : (same ? prev.card || null : null)
    });
  }

  // Scrolling goes through methods, never `scrollEl.scrollTop = …`: Svelte 4
  // counts that as an assignment to scrollEl and re-runs the `$:` below.
  function jumpTo(day) {
    if (!scrollEl) return;
    for (const [el, d] of elements) {
      if (d !== day) continue;
      scrollEl.scrollBy(0, el.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top);
      return;
    }
  }

  // The Transcript and "Points to" switches, and dragging a column, change every day's width and height, where the
  // browser's own scroll anchoring gives up: the sitting at the top of the view (else its day) is put back where it
  // was. Runs before the change is drawn.
  function holdPlace() {
    if (!scrollEl) return;
    const day = $feedDayInView;
    const dayEl = [...elements].find(([, d]) => d === day)?.[0];
    if (!dayEl) return;
    const top = scrollEl.getBoundingClientRect().top + 70; // below the sticky day heading
    const el = [...dayEl.querySelectorAll('[data-part]')].find((p) => {
      const r = p.getBoundingClientRect();
      return r.top <= top && r.bottom > top;
    }) || dayEl;
    const before = el.getBoundingClientRect().top;
    tick().then(() => el.isConnected && scrollEl?.scrollBy(0, el.getBoundingClientRect().top - before));
  }

  // v4.10.0: open on today (else the range's day), days ahead above it (lib/viewer/feed-start-pin.js).
  const pin = createStartPin();
  const release = () => pin.release();
  $: aheadKey = `${marks.ahead || ''}:${skeleton.length}`;
  $: if (marks.ahead && aheadKey) tick().then(applyPin);
  // The place returned to, else today when it is shown (ink or not), else the range's newest day.
  let pinDay = null;
  function applyPin() { pin.apply(jumpTo, pinDay || firstRangeDay(skeleton, range, today)); }

  function toTop() {
    scrollEl?.scrollTo(0, 0);
  }

  // Start from the top only when the feed genuinely changes: a new near end
  // (the day it opens on), a new order, or a new book filter. Growing the FAR
  // end — endless scroll, or dragging the grid further back — keeps your place.
  // A tag filter change counts as a new book filter. On mount, a place kept
  // for this same feed (Open page → Back, or the Timeline tab) is returned to.
  let lastKey = '';
  $: feedKey = feedKeyOf({
    range, order, excluded: $timelineExcludedBooks, typeExcluded: $timelineTypeExcludedBooks, tags: $timelineTagFilter
  });
  $: if (feedKey !== lastKey) changedFeed();

  function changedFeed() {
    // On mount, or (v4.5.0) a Back / Forward that put a place for this new feed back while the
    // feed was showing (a date mark's jump and Back): a place only matches a new key then.
    const back = placeMatches($timelinePlace, feedKey) ? $timelinePlace.day : null;
    lastKey = feedKey;
    if (!back) toTop();
    // Until the user scrolls, clicks or types, no scroll event grows the range (the feed's own jumps,
    // a day's ink loading), whichever way it opens.
    pin.hold();
    tick().then(() => {
      // Armed, then applied at once: the days ahead may already be here (refs parsed before this
      // mount), and then nothing else would move the feed off its top, the farthest day ahead. A place
      // returned to is pinned the same way, since days ahead arriving above it would push it down.
      pinDay = back;
      pin.arm(!!back || order !== 'oldest');
      applyPin();
      placeReady = true;
      updateSpy();
    });
  }

  let lastJump = 0;
  let lastFocus = 0;
  // The app opens on the feed, so it mounts before the boot-time folder check
  // has confirmed the data folder; load as soon as it does. The index load
  // defaults the range to the most recent day with ink.
  $: if ($dataFolderReady && !$timelineIndex && !$timelineLoading && !$timelineError) {
    loadTimeline({ silent: true });
  }

  // A day picked on the strip may have no section (no ink): go to the one nearest it.
  function nearestDay(day) {
    const gap = (d) => Math.abs(dayStart(d) - dayStart(day));
    return [...elements.values()].reduce((best, d) => (best && gap(best) <= gap(d) ? best : d), null);
  }

  const unsubJump = feedJumpRequest.subscribe((r) => {
    if (r.n === lastJump) return;
    lastJump = r.n;
    if (r.day) { release(); jumpTo(nearestDay(r.day)); }
  });

  // A sitting asked for (Back to the card opened, ink clicked in the Library):
  // bring its day into view; the card itself scrolls to and outlines (FeedCard).
  const unsubFocus = timelineFocus.subscribe((f) => {
    if (!f.n || f.n === lastFocus) return;
    lastFocus = f.n;
    if (f.day && focusFresh(f)) { release(); tick().then(() => jumpTo(f.day)); }
  });

  onMount(() => {
    lastJump = $feedJumpRequest.n;
    // Refresh on every visit — one stat per page file — so a page saved a moment
    // ago is already in the feed.
    if ($dataFolderReady) loadTimeline({ silent: true });

    watcher.start();
    updateSpy();
  });

  onDestroy(() => {
    unsubJump();
    unsubFocus();
    watcher.stop();
    loader.clear();
    feedDayInView.set(null);
  });

  // ---- actions --------------------------------------------------------------
  // Remember the card first: view history takes the place while the Timeline is still showing.
  // `task`: a task row, whose line is marked there.
  function openPage(p, session, task = null) {
    if (session) savePlace({ card: { startTime: session.startTime, book: String(p.book), pageId: String(p.pageId) } });
    if (task) openTaskLine(task);
    else openPageInLibrary(p.book, p.pageId);
  }

</script>

<div class="tf">
  <i class="tf-line" aria-hidden="true"></i>
  <TimelineHead {busy} panelRoom={paneWidth >= PANEL_MIN_PANE} onLoadRange={loadTimelineRange} />

  <div class="tf-scroll" bind:this={scrollEl} bind:clientWidth={paneWidth} bind:clientHeight={viewHeight}
    on:scroll={onScroll} on:wheel|passive={onWheel} on:pointerdown={release} on:keydown={release}>
    <div class="tf-col" style:max-width="{columns.max}px" style:--tf-aside="{columns.aside}px" style:--tf-text="{columns.text}px" style:--tf-view-h={viewHeight ? `${viewHeight}px` : null}>
      {#if status}
        {#if $liveWindow.shown}<div class="tf-live"><LiveInkWindow /></div>{/if}
        <FeedStatus kind={status} />
      {:else}
        {#each skeleton as entry (entry.kind === 'day' ? entry.day : `gap:${entry.from}`)}
          {#if entry.kind === 'day' && entry.empty}
            <FeedEmptyDay item={entry} {today} {points} {planner} active={near.has(entry.day)} {register} />
          {:else if entry.kind === 'day'}
            <FeedDay
              item={entry}
              active={near.has(entry.day)}
              {loader}
              pxPerUnit={columns.pxPerUnit}
              {today}
              {busy}
              {points}
              {planner}
              {register}
              onOpenPage={openPage}
              onLoadSession={loadTimelineSession}
              onLoadDay={loadTimelineDay}
            />
          {:else}
            <FeedGap label={entry.count === 1
              ? `${dayLabel(entry.from)}: nothing written`
              : `${spanLabel(entry.from, entry.to, { day: 'numeric', month: 'short' })}: nothing written`} />
          {/if}
        {/each}

        {#if range.from}
          <footer class="tf-end" bind:this={endEl}>
            <FeedEnd empty={!inkDays} hasMore={!!more} {order} {filtering} {rangeLabel} {farDay}
              onMore={() => extendWhileNear(true)} onTop={toTop} />
          </footer>
        {/if}
      {/if}
    </div>
  </div>
  <LiveInkPill />
</div>

<style>
  .tf {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: var(--page);
    overflow: hidden;
  }

  .tf-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    /* Explicit, because the feed depends on it: when a day above the viewport
       loads or unloads and changes height, the browser keeps what you are
       reading in place instead of letting it slide. */
    overflow-anchor: auto;
  }

  /* The margin line: over the sticky day headings (z 3), under the head's own controls (z 5). */
  .tf-line {
    position: absolute; top: 0; bottom: 0; left: var(--margin-col); z-index: 4; width: 3px; box-sizing: border-box;
    border: solid var(--margin); border-width: 0 1px; pointer-events: none;
  }

  .tf-col { padding: 0 24px 12px 0; box-sizing: border-box; }
  .tf-live { padding-top: 16px; }

  .tf-end {
    margin: 10px 0 28px calc(var(--margin-col) + 24px); padding: 18px 0; border-top: 1px solid var(--rule);
    display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
    /* Growing the range inserts days ABOVE this; never let the browser pick
       the footer as the scroll anchor, or it would chase it downward. */
    overflow-anchor: none;
  }
</style>
