<!--
  FeedPart.svelte: one page's share of a sitting: its times in the margin, its notebook and page as the heading with the
  project beside it, then its ink, and its text (FeedLines) to the left of it while the head's Transcript switch is on.
  The edges of both can be dragged (ui/Resizer.svelte).

  Collapsed the ink is a STRIP: the page's full width, cropped to the band the sitting's ink covers. Every part shares
  one frame width (PAGE_MIN_WIDTH), so handwriting reads the same size sitting to sitting and a part is only as tall as
  what was written. Ink in separate places on the page (a tick at the top and another at the bottom) becomes separate
  strips with the blank page between them cut out, marked by a dashed cut. Clicking the strip (or ⋯ Show the whole page)
  expands it to the full page, with the sitting's bands faintly tinted so they can be found again. The strips themselves
  are FeedStrip (v4.5.0), with the page's date marks: the sitting's own while collapsed, every one expanded.

  The sitting's strokes draw in ink and everything else on the page in the canvas's context-ink grey, the same
  convention as a date load in the Editor. The page's name opens it in the Library; the ⋯ holds Whole page / Only this
  sitting and whatever the card adds (`menuItems`: the sitting's Load and Print).

  "3 open" in the heading opens the page's open tasks above the ink, to check off here (FeedTasks; Field Book slice 7).
  The text's task boxes follow them: the page was read when the day scrolled near, so its own states go stale.

  A host that shows only ink (a tag page's Blocks as ink, tags/TagBlockInk.svelte) passes no `page.doc`: then there is no
  margin and no text, just the title, its `meta` and the strip.
-->
<script>
  import { NCODE_SCALE } from '$lib/viewer/page-svg.js';
  import { sessionBands } from '$lib/timeline-feed.js';
  import { dayKey, dayStart } from '$lib/timeline.js';
  import { backgroundsEnabled, resolvePageBackground } from '$stores';
  import { pageOrientations } from '$stores/orientation.js';
  import { rotationFor, rotateFrame, rotateBox, svgRotationTransform } from '$lib/page-orientation.js';
  import OverflowMenu from './OverflowMenu.svelte';
  import FeedLines from './FeedLines.svelte';
  import { sittingText } from '$lib/viewer/feed-lines.js';
  import { feedTranscriptOn } from '$stores/feed-transcript.js';
  import { bookAliases } from '$stores';
  import Resizer from '../ui/Resizer.svelte';
  import { notebookName, pageKeyLabel } from '$utils/formatting.js';
  import FeedPartMarks from './FeedPartMarks.svelte';
  import FeedTasks from './FeedTasks.svelte';
  import { entryKey, entryTasks, withLiveTasks, sittingTaskRows } from '$lib/feed-tasks.js';
  import { pageTaskRows, openTaskLists, toggleTaskList, noteTaskList } from '$stores/feed-tasks.js';
  import { openTaskLine } from '$stores/tasks.js';
  import ScopeNote from './ScopeNote.svelte';
  import FeedStrip from './FeedStrip.svelte';
  import { marksInSitting } from '$lib/viewer/feed-date-marks.js';

  /** A part from daySessions(): { book, pageId, count, strokes, firstStart, lastStart }. */
  export let part;
  /** { width, height, items } from indexPageStrokes(), for this part's page; `dateMarks` from FeedDay. */
  export let page;
  /** The page's full name ("JPI Dotted · P42"). */
  export let title = '';
  /** Beside the title when there is no text column. */
  export let meta = '';
  /** The margin's times: when this page's ink began, and when the sitting ended ('' for a later page). */
  export let start = '';
  export let end = '';
  /** Tooltip over the times: what a sitting is, how long, how many strokes. */
  export let timesTitle = '';
  /** The card you came back to, outlined for a moment. */
  export let outlined = false;
  export let onOpen = () => {};
  /** (task row) => void: its page, at its line. */
  export let onOpenTask = openTaskLine;
  /** Extra ⋯ entries from the card: [{ label, onSelect, disabled?, title? }]. */
  export let menuItems = [];

  let expanded = false;
  let inkHeight = 0;
  let colsEl, textEl;

  // The sitting's lines beside the ink; a filter that narrowed the page (`scoped`) leaves unlinked lines out.
  $: alone = !page.doc;
  $: ownText = sittingText(page.doc, part.strokes, { trusted: page.trusted, scoped: page.scopeWhy === 'scoped' });
  $: text = { ...ownText, lines: withLiveTasks(ownText.lines, pageRows) };
  $: withText = !alone && $feedTranscriptOn;

  // Its page's open tasks (only the sitting's own where the lines are linked to the ink), and whether their list is open.
  $: pageRows = $pageTaskRows.get(`${part.book}/${part.pageId}`);
  $: taskRows = sittingTaskRows(pageRows, { trusted: page.trusted, sitting: part.strokes, page: page.doc && page.doc.strokes });
  $: listKey = entryKey(part);
  $: tasks = entryTasks(taskRows, $openTaskLists.get(listKey));
  $: if (tasks.expanded) noteTaskList(listKey, taskRows);
  $: listId = `tasks-${listKey}`;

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

<div class="fp" class:alone data-part>
  {#if !alone}
    <div class="fp-times" title={timesTitle}><b>{start}</b>{#if end && end !== start}<span>{end}</span>{/if}</div>
  {/if}

  <div class="fp-in" class:outlined>
    <div class="fp-head">
      {#if alone}
        <h3>{title}</h3>
        <button type="button" class="fp-page" on:click={() => onOpen(part)}
          title="Open {title} in the Library ({pageKeyLabel(part.book, part.pageId)})">Open page</button>
        {#if meta}<span class="fp-meta">{meta}</span>{/if}
      {:else}
        <h3><button type="button" class="fp-name" on:click={() => onOpen(part)}
          title="Open {title} in the Library ({pageKeyLabel(part.book, part.pageId)})">{notebookName(part.book, $bookAliases)} <span>P{part.pageId}</span></button></h3>
        {#if !withText && text.kind === 'none'}<span class="fp-meta" title="No text yet. Load it into the Editor (⋯) to transcribe it">Not transcribed</span>{/if}
      {/if}
      <FeedPartMarks book={part.book} pageId={part.pageId} {tasks} {listId} onToggleTasks={() => toggleTaskList(listKey, taskRows)} />
      <span class="fp-end">
        <svg class="fp-loc" viewBox="{shown.x0} {shown.y0} {fw} {fh}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Where this sits on the page">
          <title>Where this sits on the page</title>
          <rect x={shown.x0} y={shown.y0} width={fw} height={fh} fill="var(--paper)" stroke="var(--bar)" stroke-width="1.2" vector-effect="non-scaling-stroke" />
          {#each bands as b}
            <rect x={shown.x0 + 1} y={b.y0} width={fw - 2} height={b.y1 - b.y0} fill="var(--link)" fill-opacity="0.35" />
          {/each}
        </svg>
        <OverflowMenu quiet items={overflowItems} label={alone ? 'More for this page' : 'More for this sitting'} />
      </span>
    </div>

    {#if tasks.expanded}
      <FeedTasks id={listId} book={part.book} pageId={part.pageId} rows={tasks.rows} onOpen={onOpenTask} />
    {/if}

    <div class="fp-cols" class:with-text={withText} bind:this={colsEl}>
      {#if withText}
        <Resizer id="feed-text" label="the transcript" tab={false} at="top:0; bottom:0; left:calc(var(--tf-text) + 12px);"
          measure={() => textEl.offsetWidth} />
        <div class="fp-text" bind:this={textEl}>
          <FeedLines {text} book={part.book} pageId={part.pageId} marks={page.dateMarks} {inkHeight} noteElsewhere={page.scopeWhy === 'untrusted'} />
        </div>
      {/if}
      <div class="fp-ink" bind:clientHeight={inkHeight}>
        <FeedStrip {views} {bands} {expanded} {shown} {frame} {bg} {turn} {greyNote} marks={dateMarks} onToggle={toggle} />
        <!-- Under a tag filter: why this page wasn't narrowed, with Relink… where that is the fix (V4-25). -->
        <ScopeNote why={page.scopeWhy} book={part.book} pageId={part.pageId} />
      </div>
      {#if !alone}
        <Resizer id={withText ? 'feed-both' : 'feed-ink'} label={withText ? 'the transcript and ink' : 'the ink'} tab={false} at="top:0; bottom:0; right:0;"
          measure={() => colsEl.offsetWidth} />
      {/if}
    </div>
  </div>
</div>

<style>
  /* MarginRow's columns, written out because the margin is left off when the ink stands alone. */
  .fp { display: grid; grid-template-columns: var(--margin-col) minmax(0, 1fr); padding-bottom: 30px; }
  .fp-in { min-width: 0; margin-left: 24px; }
  .fp.alone { display: block; padding: 8px 12px 12px; }
  .alone .fp-in { margin-left: 0; }
  .alone .fp-head h3 { font-size: 15px; line-height: 22px; }
  .fp-meta { font-size: 12.5px; color: var(--text-soft); }

  .fp-times { display: flex; flex-direction: column; min-width: 0; padding: 3px 16px 0 0; text-align: right; font-family: var(--font-mono); font-size: 13px; line-height: 19px; color: var(--text-soft); white-space: nowrap; }
  .fp-times b { font-weight: 700; color: var(--text); }

  .fp-in.outlined { outline: 2px solid var(--link); outline-offset: 8px; }

  .fp-head { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 16px; min-height: 28px; margin-bottom: 10px; }
  .fp-head h3 { margin: 0; min-width: 0; font-family: var(--font-head); font-size: 19px; font-weight: 600; line-height: 26px; color: var(--text); overflow-wrap: anywhere; }
  .fp-name { padding: 0; border: none; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  .fp-name:hover { color: var(--link); text-decoration: underline; text-underline-offset: 3px; }
  .fp-page { padding: 0; border: none; background: none; font: inherit; font-size: 13px; color: var(--link); white-space: nowrap; cursor: pointer; }
  .fp-page:hover { text-decoration: underline; }
  .fp-end { display: flex; align-items: center; gap: 6px; margin-left: auto; }
  .fp-loc { width: 16px; height: 23px; flex-shrink: 0; }

  .fp-cols { position: relative; }
  .fp-cols.with-text { display: grid; grid-template-columns: var(--tf-text, 38%) minmax(0, 1fr); gap: 24px; align-items: start; }
  .fp-text { min-width: 0; }
  .fp-ink { min-width: 0; border: 1px solid var(--rule); }
</style>
