<!--
  FeedPart.svelte — one page's share of a sitting, inside a FeedCard.

  Collapsed it is a STRIP: the page's full width, cropped to the band the
  sitting's ink covers. Every part shares one frame width (PAGE_MIN_WIDTH), so
  handwriting reads the same size card to card and a part is only as tall as
  what was written. Ink in separate places on the page (a tick at the top and
  another at the bottom) becomes separate strips with the blank page between
  them cut out, marked by a dashed cut. Clicking the strip (or "Whole page")
  expands it to the full page, with the sitting's bands faintly tinted so they
  can be found again. The strips themselves are FeedStrip (v4.5.0), with the
  page's date marks: the sitting's own while collapsed, every one expanded.

  The sitting's strokes draw in ink and everything else on the page in the
  canvas's context-ink grey — the same convention as a date load in the Editor.
  The header's actions are Open page plus a ⋯ menu (package C): Whole page /
  Strip, and whatever the card adds (`menuItems`). Since v4.0.0 (TL-10) the sitting's own actions
  (Load, Print) are only in the card's header, which every card draws; under the title, the page's
  tags and open tasks (FeedPartMarks).
-->
<script>
  import { NCODE_SCALE } from '$lib/viewer/page-svg.js';
  import { sessionBands } from '$lib/timeline-feed.js';
  import { dayKey, dayStart } from '$lib/timeline.js';
  import { backgroundsEnabled, resolvePageBackground } from '$stores';
  import { pageOrientations } from '$stores/orientation.js';
  import { rotationFor, rotateFrame, rotateBox, svgRotationTransform } from '$lib/page-orientation.js';
  import OverflowMenu from './OverflowMenu.svelte';
  import FeedPartMarks from './FeedPartMarks.svelte';
  import ScopeNote from './ScopeNote.svelte';
  import FeedStrip from './FeedStrip.svelte';
  import { marksInSitting } from '$lib/viewer/feed-date-marks.js';

  /** A part from daySessions(): { book, pageId, count, strokes, firstStart, lastStart }. */
  export let part;
  /** { width, height, items } from indexPageStrokes(), for this part's page; `dateMarks` from FeedDay. */
  export let page;
  export let title = '';
  export let meta = '';
  /** Drawn under another part — gets a top rule rather than sitting flush. */
  export let divided = false;
  export let onOpen = () => {};
  /** Extra ⋯ entries from the card: [{ label, onSelect, disabled?, title? }]. */
  export let menuItems = [];

  let expanded = false;

  // The printed page behind this part ({ frame, url }), when its book has one and
  // backgrounds are on. Resolution never throws: no paper is simply null, and the
  // part draws exactly as it did before backgrounds existed.
  let bg = null;
  let bgKey = null;

  $: updateBackground(part, $backgroundsEnabled);

  async function updateBackground(p, enabled) {
    if (!p || !enabled) {
      bgKey = null;
      bg = null;
      return;
    }
    const key = `${p.book}/${p.pageId}`;
    if (key === bgKey) return;
    bgKey = key;
    bg = null;
    const next = await resolvePageBackground(p.book, p.pageId);
    if (bgKey === key) bg = next;
  }

  // The sheet a strip is cut from. With paper that is the printed page; without
  // it, the ink's own frame from the origin (frame width/height from
  // indexPageStrokes — unchanged behaviour).
  $: frame = bg ? bg.frame : { x0: 0, y0: 0, x1: page.width, y1: page.height };

  // A page written sideways is shown turned (lib/page-orientation.js). Strips,
  // bands and the locator all work in the TURNED frame, so a strip is a
  // horizontal slice of the upright page; the ink and paper keep their page
  // coordinates and one group transform per strip turns them into it. The
  // per-stroke boxes are turned once (four numbers a stroke, not its points).
  $: rotation = rotationFor($pageOrientations, part.book, part.pageId);
  $: shown = rotateFrame(frame, rotation);
  $: turn = svgRotationTransform(rotation, frame, NCODE_SCALE) || null;
  $: items = rotation
    ? page.items.map((it) => ({ ...rotateBox(it, rotation, frame), stroke: it.stroke }))
    : page.items;
  $: fw = shown.x1 - shown.x0;
  $: fh = shown.y1 - shown.y0;

  $: bands = sessionBands(items.filter((it) => part.strokes.has(it.stroke)), shown.y1)
    .map((b) => ({ y0: Math.max(b.y0, shown.y0), y1: b.y1 }));
  // What gets drawn: one view per strip, or the whole page.
  $: views = (expanded ? [{ y0: shown.y0, y1: shown.y1 }] : bands).map((v) => {
    const visible = items.filter((it) => it.maxY >= v.y0 && it.minY <= v.y1);
    return {
      ...v,
      ours: visible.filter((it) => part.strokes.has(it.stroke)),
      theirs: visible.filter((it) => !part.strokes.has(it.stroke))
    };
  });
  // Date marks (v4.5.0): FeedDay computes the page's once (`page.dateMarks`); a strip shows the
  // sitting's own, the whole page every one.
  $: dateMarks = expanded ? (page.dateMarks || []) : marksInSitting(page.dateMarks, part.strokes);
  $: greyNote = page.scopeWhy === 'scoped' && views.some((v) => v.theirs.length)
    ? 'Grey: outside the tagged blocks, or other times'
    : describeGrey(views.flatMap((v) => v.theirs), part.firstStart);

  // Name when the grey ink was written, when that is one answer — "written
  // 12 Sep" explains a strip at a glance; "other times" is the honest fallback.
  function describeGrey(list, at) {
    if (list.length === 0) return '';
    const own = dayKey(at);
    const days = new Set();
    for (const it of list) {
      const st = Number(it.stroke.startTime);
      if (Number.isFinite(st)) days.add(dayKey(st));
      if (days.size > 1) return 'Grey: written at other times';
    }
    const only = [...days][0];
    if (!only) return 'Grey: other ink on this page';
    if (only === own) return 'Grey: other sittings that day';
    const d = dayStart(only);
    return `Grey: written ${d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : only}`;
  }

  function toggle() {
    expanded = !expanded;
  }

  // Not `items`: that name is the page's stroke boxes above.
  $: overflowItems = [
    { label: expanded ? 'Show only this sitting' : 'Show the whole page', onSelect: toggle },
    ...menuItems
  ];
</script>

<div class="fp" class:divided>
  <div class="fp-head">
    <svg class="fp-loc" viewBox="{shown.x0} {shown.y0} {fw} {fh}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Where this sits on the page">
      <rect x={shown.x0} y={shown.y0} width={fw} height={fh} rx="2" fill="var(--paper)" stroke="var(--bar)" stroke-width="1.6" vector-effect="non-scaling-stroke" />
      {#each bands as b}
        <rect x={shown.x0 + 1} y={b.y0} width={fw - 2} height={b.y1 - b.y0} fill="var(--link)" fill-opacity="0.2" stroke="var(--link)" stroke-width="1" vector-effect="non-scaling-stroke" />
      {/each}
    </svg>
    <div class="fp-id">
      <div class="fp-title">{title}</div>
      {#if meta}<div class="fp-meta">{meta}</div>{/if}
      <FeedPartMarks book={part.book} pageId={part.pageId} />
    </div>
    <button type="button" class="fp-btn" on:click={() => onOpen(part)} title="Open this page in the Library">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
      </svg>
      Open page
    </button>
    <OverflowMenu items={overflowItems} label="More for this page" />
  </div>

  <FeedStrip {views} {bands} {expanded} {shown} {frame} {bg} {turn} {greyNote} marks={dateMarks} onToggle={toggle} />
  <!-- Under a tag filter: why this page wasn't narrowed, with Relink… where that is the fix (V4-25). -->
  <ScopeNote why={page.scopeWhy} book={part.book} pageId={part.pageId} />
</div>

<style>
  .fp.divided { border-top: 1px solid var(--rule); }

  .fp-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--rule-soft);
  }

  .fp-loc {
    width: 26px;
    height: 37px;
    flex-shrink: 0;
  }

  .fp-id {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .fp-title,
  .fp-meta {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .fp-title {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--text);
  }

  .fp-meta {
    font-size: 12px;
    color: var(--text-soft);
    font-variant-numeric: tabular-nums;
  }

  .fp-btn {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
    height: 30px;
    padding: 0 9px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text-soft);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.15s;
  }

  .fp-btn:hover {
    background: var(--hover);
    border-color: var(--rule);
  }
</style>
