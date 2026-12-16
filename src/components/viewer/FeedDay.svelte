<!--
  FeedDay.svelte — one day of the Timeline feed.

  The heading (date, strokes, pages) comes from the capture-date index and is
  always shown. The cards need the strokes, so they load only while the parent
  says this day is `active` (near the viewport), and a whole DAY loads at once:
  a day's sittings interleave across its pages, so its cards can't be laid out
  until every page is read — loading page by page would reshuffle cards in
  front of the reader.

  When the day scrolls far away it lets its pages go and holds its measured
  height as a placeholder, so the scroll position doesn't jump.

  Under a tag filter (v3.26.0) the sittings are built from the tagged blocks'
  strokes only (narrowDayPages); the rest of each page stays grey context, and a
  page that couldn't be narrowed says so on its strip.

  Date marks (v4.5.0, docs/DATE-REFS-SPEC.md D7): each page's are computed once
  here from the doc already read (feedPageMarks, anchored on the RAW index entry,
  never the tag-scoped one) and ride to FeedPart on the page map as `dateMarks`.

  "Pointed here" (v4.8.0): with `panel` on, the section is two columns, the day's feed and
  PointedHerePanel beside it (sticky below the heading), and the inline pill hides. The loading,
  error and placeholder states are FeedDayStatus.

  Today hosts the live pen window (docs/TIMELINE-LIVE-PEN-SPEC.md) while it shows, after the day's cards, and leaves out a
  saved sitting's card while the window shows every stroke of it.
-->
<script>
  import { onMount, onDestroy } from 'svelte';
  import FeedCard from './FeedCard.svelte';
  import OverflowMenu from './OverflowMenu.svelte';
  import PointedHere from './PointedHere.svelte';
  import PointedHerePanel from './PointedHerePanel.svelte';
  import FeedDayStatus from './FeedDayStatus.svelte';
  import LiveInkWindow from './LiveInkWindow.svelte';
  import { liveWindow } from '$stores/live-ink.js';
  import { isCoveredByLive } from '$lib/live-ink.js';
  import { addToPrintList } from '$stores/print.js';
  import { daySessions, indexPageStrokes, estimateDayHeight, formatDuration, SITTING_TITLE, SESSION_GAP_MS } from '$lib/timeline-feed.js';
  import { dayLabel } from '$lib/timeline.js';
  import { debug } from '$lib/debug.js';
  import { timelineTagFilter, timelineIndex, loadTimeline } from '$stores/timeline.js';
  import { pageOrientations } from '$stores/orientation.js';
  import { dateMarksEnabled } from '$stores/date-marks.js';
  import { rotationFor } from '$lib/page-orientation.js';
  import { feedPageMarks } from '$lib/viewer/feed-date-marks.js';
  import { pageTags, tagInfo, tagBlocks } from '$stores/tags.js';
  import { narrowDayPages } from '$lib/timeline-tags.js';
  import { isTrustworthyTranscript } from '$lib/viewer/ink-text.js';

  /** A 'day' entry from feedSkeleton(). */
  export let item;
  export let active = false;
  /** createFeedPageLoader() instance shared by the whole feed. */
  export let loader;
  export let pxPerUnit = 10;
  export let busy = false;
  /** (el, day) => unregister — the parent observes this day's element. */
  export let register = () => () => {};
  export let onOpenPage = () => {};
  export let onLoadSession = async () => {};
  export let onLoadDay = () => {};
  /** The "Pointed here" column beside the day (v4.8.0), instead of the inline pill. */
  export let panel = false;

  let el;
  let status = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
  let sessions = [];   // ascending
  let pagesByKey = new Map();
  let docs = [];       // the pages read, while ready (for date marks)
  let held = [];       // entries acquired from the loader
  let loadedCount = 0;
  let loadedFor = '';
  let measured = 0;
  let error = null;
  let token = 0;
  let unregister = () => {};

  // What this day's ink looked like when it was read; a change (a page saved
  // since) means the cards are stale.
  $: signature = `${item.strokes}:${item.entries.length}:${[...$timelineTagFilter].sort().join(',')}`;
  $: if (status === 'ready' && loadedFor !== signature) unload();

  $: if (active && status === 'idle') load();
  $: if (!active && (status === 'ready' || status === 'error')) unload();

  // The page map with each page's date marks, recomputed only when the switch, the index or a
  // turn changes (and per page only when its entry or turn did: `markMemo`).
  $: shownPages = withDateMarks(pagesByKey, docs, $dateMarksEnabled, $timelineIndex, $pageOrientations);
  const markMemo = new WeakMap();
  function withDateMarks(map, list, on, index, orientations) {
    if (!on || !list.length) return map;
    let out = null; // a new map only when some page has marks: pages with none cost nothing
    for (const p of list) {
      const key = `${p.book}/${p.pageId}`;
      const base = map.get(key);
      if (!base) continue;
      const entry = index && index.pages ? index.pages[key] || null : null;
      const rotation = rotationFor(orientations, p.book, p.pageId);
      let memo = markMemo.get(p.doc);
      if (!memo || memo.entry !== entry || memo.rotation !== rotation) {
        memo = { entry, rotation, marks: feedPageMarks(p.doc, entry, { rotation }) };
        markMemo.set(p.doc, memo);
      }
      if (!memo.marks.length) continue;
      out = out || new Map(map);
      out.set(key, { ...base, dateMarks: memo.marks });
    }
    return out || map;
  }

  $: placeholder = measured || estimateDayHeight(item.entries, pxPerUnit);

  function releaseAll() {
    for (const e of held) loader.release(e.book, e.pageId);
    held = [];
  }

  async function load() {
    const my = ++token;
    const entries = item.entries;
    status = 'loading';
    error = null;
    loadedCount = 0;
    held = entries;
    try {
      const pages = await Promise.all(entries.map(async (e) => {
        const doc = await loader.acquire(e.book, e.pageId);
        if (my === token) loadedCount += 1;
        return { book: e.book, pageId: e.pageId, doc };
      }));
      if (my !== token) return; // unloaded or destroyed meanwhile
      const present = pages.filter((p) => p.doc);
      const narrowed = narrowDayPages(present, $timelineTagFilter, {
        pageTags: $pageTags, info: $tagInfo, blocks: $tagBlocks, trusted: isTrustworthyTranscript
      });
      const map = new Map();
      for (const p of present) {
        const why = narrowed.why.get(`${p.book}/${p.pageId}`) || null;
        map.set(`${p.book}/${p.pageId}`, { book: p.book, pageId: p.pageId, scopeWhy: why, ...indexPageStrokes(p.doc) });
      }
      pagesByKey = map;
      docs = present;
      sessions = daySessions(narrowed.pages, item.day);
      loadedFor = signature;
      status = 'ready';
    } catch (err) {
      if (my !== token) return;
      debug('[timeline] could not read pages for', item.day, err);
      error = err.message || String(err);
      status = 'error';
    }
  }

  function unload() {
    if (el && status === 'ready') measured = el.offsetHeight;
    token += 1;
    releaseAll();
    sessions = [];
    pagesByKey = new Map();
    docs = [];
    status = 'idle';
  }

  function retry() {
    unload();
    if (active) load();
  }

  onMount(() => {
    unregister = register(el, item.day);
  });

  onDestroy(() => {
    token += 1;
    unregister();
    releaseAll();
  });

  const clock = (ms) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const fmt = (n) => (n || 0).toLocaleString();

  // With the year when it isn't this year (TL-11).
  $: heading = dayLabel(item.day);

  $: live = $liveWindow.shown && $liveWindow.today === item.day;
  $: cards = live && $liveWindow.sitting ? sessions.filter((s) => !isCoveredByLive(s, $liveWindow.sitting.starts)) : sessions;

  $: span = status === 'ready' && sessions.length
    ? ` · ${clock(sessions[0].startTime)} – ${clock(sessions[sessions.length - 1].endTime)}`
    : '';

  // The window is the day's last sitting. Cards it doesn't cover can be of this same sitting (begun before
  // the app started): no gap to name then.
  $: liveGap = cards.length && $liveWindow.sitting
    && $liveWindow.sitting.startTime - cards[cards.length - 1].endTime > SESSION_GAP_MS
    ? gapLabel(cards[cards.length - 1], $liveWindow.sitting) : '';

  // Within a day the cards always read oldest to newest (a meeting's notes stay
  // in the order they were written); only the days themselves follow `order`.
  // Sittings are more than the session gap apart by definition, so this is
  // never tiny.
  function gapLabel(a, b) {
    return `${formatDuration(b.startTime - a.endTime)} later`;
  }
</script>

<section class="fd" class:with-panel={panel} bind:this={el} data-day={item.day}
  style:min-height={status === 'ready' ? null : `${placeholder}px`}>
  <div class="fd-main">
    <div class="fd-head">
      <div class="fd-title">
        <h2>{heading}</h2>
        <span>{fmt(item.strokes)} strokes · {item.pages} page{item.pages === 1 ? '' : 's'}{span}</span>
      </div>
      <!-- Day-level load, in an overflow like the cards' (package C). -->
      <OverflowMenu label="More for this day" items={[{
        label: busy ? 'Loading…' : 'Load day into Editor',
        disabled: busy,
        onSelect: () => onLoadDay(item.day)
      }, {
        label: `Add the day's ${item.entries.length === 1 ? 'page' : `${item.entries.length} pages`} to print list`,
        onSelect: () => addToPrintList(item.entries)
      }]} />
    </div>
    {#if !panel}<PointedHere day={item.day} />{/if}

    {#if status === 'ready'}
      {#each cards as s, i (s.id)}
        {#if i > 0}
          <div class="fd-gap"><div class="fd-rail"><i class="line"></i></div><span>{gapLabel(cards[i - 1], s)}</span></div>
        {/if}
        <div class="fd-row">
          <div class="fd-rail">
            <i class="line"></i><i class="dot"></i>
            <span class="fd-time" title={SITTING_TITLE}>{clock(s.startTime)}</span>
          </div>
          <FeedCard
            session={s}
            pages={shownPages}
            onOpen={onOpenPage}
            onLoad={onLoadSession}
          />
        </div>
      {:else}
        {#if !sessions.length}<p class="fd-note">This day's ink isn't on disk any more. <button type="button" class="fd-link" on:click={() => loadTimeline({ force: true })}>Refresh dates</button></p>{/if}
      {/each}
    {:else}
      <FeedDayStatus {status} entries={item.entries} {loadedCount} {error} onRetry={retry} />
    {/if}
    {#if live}
      {#if status === 'ready' && cards.length}
        <div class="fd-gap"><div class="fd-rail"><i class="line"></i></div><span>{liveGap}</span></div>
      {/if}
      <LiveInkWindow />
    {/if}
  </div>
  {#if panel}<PointedHerePanel day={item.day} />{/if}
</section>

<style>
  .fd { padding-bottom: 26px; }
  /* v4.8.0: the feed and the "Pointed here" column; the column stretches the day's height so its
     sticky box follows you through the day and hands over at the next. */
  .fd.with-panel { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 22px; }
  .fd-main { min-width: 0; }

  .fd-head {
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 0 10px;
    margin-bottom: 12px;
    background: var(--page);
    border-bottom: 1px solid var(--rule);
  }

  .fd-title { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; min-width: 0; }
  .fd-title h2 { margin: 0; font-size: 17px; font-weight: 650; color: var(--text); }
  .fd-title span { font-size: 12.5px; color: var(--text-soft); font-variant-numeric: tabular-nums; }

  .fd-link {
    background: none;
    border: none;
    color: var(--link);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    padding: 4px 2px;
  }
  .fd-link:hover { text-decoration: underline; }

  .fd-row { display: flex; align-items: stretch; }
  .fd-gap { display: flex; height: 32px; }
  .fd-gap span {
    display: flex;
    align-items: center;
    padding-left: 12px;
    font-size: 12px;
    font-style: italic;
    color: var(--text-soft);
  }

  /* The timeline rail: a line down the left with a dot and the start time at
     each card. */
  .fd-rail { position: relative; width: 84px; flex-shrink: 0; }
  .fd-rail .line {
    position: absolute;
    top: 0;
    bottom: 0;
    right: 15px;
    width: 2px;
    background: var(--rule-soft);
  }
  .fd-rail .dot {
    position: absolute;
    top: 19px;
    right: 10px;
    width: 12px;
    height: 12px;
    box-sizing: border-box;
    border-radius: 50%;
    background: var(--paper);
    border: 2px solid var(--text);
  }
  .fd-time {
    position: absolute;
    top: 14px;
    right: 30px;
    font-size: 12px;
    font-weight: 600;
    color: var(--text);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .fd-note { margin: 0 0 0 84px; font-size: 12.5px; color: var(--text-soft); }
</style>
