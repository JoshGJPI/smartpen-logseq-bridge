<!--
  TimelineFeed.svelte — the Timeline destination: the Dates tab's range as one
  scrolling column of ink, a card per sitting, newest first by default.

  Browsing here is read-only and cheap, so it follows the Dates range live —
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
  private extension. The Dates tab's grid and tallies then keep describing
  exactly what the feed shows, and "Load range into Editor" loads what you
  scrolled through. The range itself is set in the head (TimelineHead: Range ▾
  and the activity strip) or the Dates panel; all write the same store.
  Growing runs only on a user scroll or wheel (or Show earlier days) — opening
  the feed never widens a range you picked. The foot of the feed is FeedEnd.

  Everything here reads the book-filtered index, so an excluded notebook is
  gone from the outline, the cards, the sittings and the loads alike.

  v4.0.0 (V4-25): the feed keeps your place (timelinePlace: the day in view and
  the card opened; Open page → Back returns to them and outlines the card), and
  answers timelineFocus (a sitting asked for by Back or by ink clicked in the
  Library). The loads live in stores/timeline-actions.js, the messages in
  FeedStatus, the notes under the head in TimelineHeadNotes.
-->
<script>
  import { onMount, onDestroy, tick } from 'svelte';
  import FeedDay from './FeedDay.svelte';
  import TimelineHead from './TimelineHead.svelte';
  import FeedEnd from './FeedEnd.svelte';
  import FeedStatus from './FeedStatus.svelte';
  import { feedSkeleton, nextFeedRange, extendFeedRange, PAGE_MIN_WIDTH } from '$lib/timeline-feed.js';
  import { dayStart, dayTotals, dayLabel } from '$lib/timeline.js';
  import { feedKeyOf, placeMatches, focusFresh } from '$lib/timeline-place.js';
  import { createFeedPageLoader } from '$lib/viewer/feed-pages.js';
  import {
    timelineIndex, timelineIndexFiltered, timelineExcludedBooks, timelineTypeExcludedBooks, timelineTagFilter, timelineFiltering, timelineLoading, timelineError,
    timelineRange, timelineDays, loadTimeline, setTimelineRange,
    feedOrder, feedDayInView, feedJumpRequest, openPageInLibrary
  } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import { timelinePlace, timelinePickedRange, timelineFocus } from '$stores/timeline.js';
  import {
    timelineLoadBusy, loadTimelineSession, loadTimelineDay, loadTimelineRange
  } from '$stores/timeline-actions.js';

  const RAIL = 84;
  // Days with ink added each time the feed runs out.
  const EXTEND_DAYS = 3;

  const loader = createFeedPageLoader();
  let scrollEl;
  let endEl;
  let colWidth = 760;

  $: busy = $timelineLoadBusy;
  $: range = $timelineRange;
  $: order = $feedOrder;
  $: skeleton = feedSkeleton($timelineIndexFiltered, $timelineDays, range.from, range.to, order);
  $: pxPerUnit = Math.max(4, (colWidth - RAIL) / PAGE_MIN_WIDTH);
  $: more = extendFeedRange($timelineDays, range.from, range.to, order, EXTEND_DAYS);
  $: filtering = $timelineFiltering;
  // What shows instead of days: no folder, an error, the first read, or no ink at all (V4-25 d).
  $: status = !$dataFolderReady ? 'nofolder'
    : $timelineError ? 'error'
      : $timelineLoading && !$timelineIndex ? 'loading'
        : $timelineIndex && !dayTotals($timelineIndex).length ? 'noink' : null;

  // ---- labels ---------------------------------------------------------------
  function spanLabel(from, to, opts) {
    const a = dayStart(from), b = dayStart(to);
    if (!a || !b) return '';
    try {
      return new Intl.DateTimeFormat(undefined, opts).formatRange(a, b);
    } catch {
      return `${a.toLocaleDateString(undefined, opts)} – ${b.toLocaleDateString(undefined, opts)}`;
    }
  }
  $: rangeLabel = spanLabel(range.from, range.to, { day: 'numeric', month: 'long', year: 'numeric' });
  // The far end of the ink the feed can reach, for the "that's everything" line.
  $: farDay = order === 'oldest'
    ? $timelineDays[$timelineDays.length - 1]?.day
    : $timelineDays[0]?.day;

  // ---- lazy loading -----------------------------------------------------------
  const elements = new Map(); // element → day key
  let near = new Set();
  let loadObserver = null;
  let keepObserver = null;

  function register(el, day) {
    if (!el) return () => {};
    elements.set(el, day);
    loadObserver?.observe(el);
    keepObserver?.observe(el);
    return () => {
      elements.delete(el);
      loadObserver?.unobserve(el);
      keepObserver?.unobserve(el);
      if (near.has(day)) {
        near.delete(day);
        near = new Set(near);
      }
    };
  }

  function watch(margin, onEntry) {
    return new IntersectionObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        const day = elements.get(entry.target);
        if (day && onEntry(entry, day)) changed = true;
      }
      if (changed) near = new Set(near);
    }, { root: scrollEl, rootMargin: `${margin} 0px` });
  }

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
    const back = !lastKey && placeMatches($timelinePlace, feedKey) ? $timelinePlace.day : null;
    lastKey = feedKey;
    if (!back) toTop();
    tick().then(() => {
      if (back) jumpTo(back);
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

  const unsubJump = feedJumpRequest.subscribe((r) => {
    if (r.n === lastJump) return;
    lastJump = r.n;
    if (r.day) jumpTo(r.day);
  });

  // A sitting asked for (Back to the card opened, ink clicked in the Library):
  // bring its day into view; the card itself scrolls to and outlines (FeedCard).
  const unsubFocus = timelineFocus.subscribe((f) => {
    if (!f.n || f.n === lastFocus) return;
    lastFocus = f.n;
    if (f.day && focusFresh(f)) tick().then(() => jumpTo(f.day));
  });

  onMount(() => {
    lastJump = $feedJumpRequest.n;
    // Refresh on every visit — one stat per page file — so a page saved a moment
    // ago is already in the feed.
    if ($dataFolderReady) loadTimeline({ silent: true });

    loadObserver = watch('150%', (entry, day) => {
      if (!entry.isIntersecting || near.has(day)) return false;
      near.add(day);
      return true;
    });
    keepObserver = watch('400%', (entry, day) => {
      if (entry.isIntersecting || !near.has(day)) return false;
      near.delete(day);
      return true;
    });
    // Days mount (and register) before this runs.
    for (const el of elements.keys()) {
      loadObserver.observe(el);
      keepObserver.observe(el);
    }
    updateSpy();
  });

  onDestroy(() => {
    unsubJump();
    unsubFocus();
    loadObserver?.disconnect();
    keepObserver?.disconnect();
    loader.clear();
    feedDayInView.set(null);
  });

  // ---- actions --------------------------------------------------------------
  // Remember the card first: view history takes the place while the Timeline is still showing.
  function openPage(p, session) {
    if (session) savePlace({ card: { startTime: session.startTime, book: String(p.book), pageId: String(p.pageId) } });
    openPageInLibrary(p.book, p.pageId);
  }

  function shiftRange(direction) {
    const n = nextFeedRange(range.from, range.to, direction > 0 ? 'oldest' : 'newest');
    if (n) setTimelineRange(n.from, n.to);
  }
</script>

<div class="tf">
  <TimelineHead {busy} onLoadRange={loadTimelineRange} onShift={shiftRange} />

  <div class="tf-scroll" bind:this={scrollEl} on:scroll={onScroll} on:wheel|passive={onWheel}>
    <div class="tf-col" bind:clientWidth={colWidth}>
      {#if status}
        <FeedStatus kind={status} />
      {:else}
        {#each skeleton as entry (entry.kind === 'day' ? entry.day : `gap:${entry.from}`)}
          {#if entry.kind === 'day'}
            <FeedDay
              item={entry}
              active={near.has(entry.day)}
              {loader}
              {pxPerUnit}
              {busy}
              {register}
              onOpenPage={openPage}
              onLoadSession={loadTimelineSession}
              onLoadDay={loadTimelineDay}
            />
          {:else}
            <div class="tf-empty">
              <i></i>
              <span>{entry.count === 1
                ? `${dayLabel(entry.from)} — nothing written`
                : `${spanLabel(entry.from, entry.to, { day: 'numeric', month: 'short' })} — nothing written`}</span>
              <i></i>
            </div>
          {/if}
        {/each}

        {#if range.from}
          <footer class="tf-end" bind:this={endEl}>
            <FeedEnd empty={!skeleton.length} hasMore={!!more} {order} {filtering} {rangeLabel} {farDay}
              onMore={() => extendWhileNear(true)} onTop={toTop} />
          </footer>
        {/if}
      {/if}
    </div>
  </div>
</div>

<style>
  .tf {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: #f5f5f5;
    border: 1px solid #e0e0e0;
    border-radius: 12px;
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

  .tf-col {
    max-width: 780px;
    margin: 0 auto;
    padding: 0 20px 12px;
    box-sizing: border-box;
  }

  .tf-empty {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 4px 0 30px;
    font-size: 12.5px;
    color: #6b6b76;
  }
  .tf-empty i { flex: 1; height: 1px; background: #dedee4; }

  .tf-end {
    margin: 14px 0 28px 84px;
    padding: 22px 0;
    border-top: 1px solid #e2e2e7;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    text-align: center;
    /* Growing the range inserts days ABOVE this; never let the browser pick
       the footer as the scroll anchor, or it would chase it downward. */
    overflow-anchor: none;
  }
</style>
