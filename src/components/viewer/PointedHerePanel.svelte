<!--
  PointedHerePanel.svelte — the Timeline's "Pointed here" column beside one day (v4.8.0,
  docs/TIMELINE-REFS-PANEL-MOCKUP.html).

  The notes, written on other days, whose dates resolve to this day: the inline pill's rows
  (PointedHere.svelte), laid out as cards with their block. Each card: how long before (or after) it
  was written and the day, the page, the block (nearest heading, the line with its date words marked,
  its deeper lines, "+N more"), task boxes read-only, and the tags whose block holds the line. Groups:
  refs to the day, "Sometime this week", "Written later". A past-tense guess keeps "?" and a dashed
  edge. A card opens its page in the Library at that line (openPointedLine → openPageInLibrary).

  Rows: lib/pointed-here.js pointedHereRows (every Timeline filter, tag filter by block) and
  lib/pointed-here-panel.js panelGroups (block, task state, tags), from scan records only: nothing
  here reads a page. The inner box is sticky below the day heading and scrolls if taller than the
  feed (`--tf-view-h`, set by TimelineFeed).
-->
<script>
  import TagChip from '../tags/TagChip.svelte';
  import { bookAliases } from '$stores';
  import { refsByDay } from '$stores/date-refs.js';
  import { timelineTagFilter } from '$stores/timeline.js';
  import { pointedHereContext, openPointedLine } from '$stores/pointed-here.js';
  import { pointedHereRows, phraseSegments } from '$lib/pointed-here.js';
  import { panelGroups, CHIPS_MAX } from '$lib/pointed-here-panel.js';
  import { dayShort } from '$lib/date-refs.js';
  import { dayStart } from '$lib/timeline.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';

  /** The day key this column is for. */
  export let day;

  $: list = pointedHereRows($refsByDay.get(day), day, $pointedHereContext);
  $: panel = panelGroups(list, $pointedHereContext);
  $: short = dayShort(day);
  $: filtered = $timelineTagFilter && $timelineTagFilter.size > 0;
  $: monthDay = dayStart(day)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) || '';

  const GUESS = 'A guess: the line is in the past tense, so the day is read as the one before it was written';

  function agoTitle(r) {
    const when = `Written ${dayShort(r.writtenDay)}`;
    return r.guess ? `${when}. ${GUESS}` : when;
  }

  function taskTitle(t) {
    if (t.marker) return t.marker;
    return t.checked ? 'DONE' : 'TODO';
  }
</script>

<aside class="php" aria-label="Notes written on other days that point at {short}">
  <div class="php-in">
    <h3 class="php-h">Pointed at {short}
      {#if panel.count}<small>{panel.count} {panel.count === 1 ? 'note' : 'notes'}</small>{/if}
    </h3>

    {#each panel.groups as g (g.id)}
      {#if g.title}<div class="php-grp">{g.title}</div>{/if}
      {#each g.rows as r (r.key)}
        <button type="button" class="ref" class:guess={r.guess} on:click={() => openPointedLine(r)}
          title="Open {pageLabel(r.book, r.pageId, $bookAliases)} in the Library at this line">
          <span class="ref-top">
            <span title={agoTitle(r)}><b>{r.ago ? r.ago.n : ''}{r.guess ? ' ?' : ''}</b> {r.ago ? r.ago.side : ''} · {dayShort(r.writtenDay)}</span>
            <span class="ref-page" title={pageKeyLabel(r.book, r.pageId)}>{pageLabel(r.book, r.pageId, $bookAliases)}</span>
          </span>
          {#if r.block.lines.length}
            {#each r.block.lines as l (l.lineIndex)}
              <span class="ref-line d{l.depth}" class:head={l.role === 'head'} class:sketch={l.sketch}
                class:closed={l.task && l.task.marker === 'CANCELLED'}>
                {#if l.task}<span class="box" class:done={l.task.checked} class:cancelled={l.task.marker === 'CANCELLED'}
                  title={taskTitle(l.task)} aria-hidden="true"></span>{#if l.task.marker === 'WAITING'}<span class="waiting">WAITING</span>{:else}<span class="sr-only">{taskTitle(l.task)}:</span>{/if}{/if}
                {#if l.sketch}<span aria-hidden="true">✎ </span>{/if}
                {#if l.role === 'ref'}
                  {#each phraseSegments(l.text, r.phrases) as s}{#if s.hit}<mark>{s.text}</mark>{:else}{s.text}{/if}{/each}
                {:else}{l.text}{/if}
              </span>
            {/each}
            {#if r.block.more}<span class="ref-line more">+{r.block.more} more {r.block.more === 1 ? 'line' : 'lines'}</span>{/if}
          {:else}
            <span class="ref-line">{#each phraseSegments(r.text, r.phrases) as s}{#if s.hit}<mark>{s.text}</mark>{:else}{s.text}{/if}{/each}</span>
          {/if}
          {#if r.tags.length}
            <span class="ref-foot">
              {#each r.tags.slice(0, CHIPS_MAX) as t (t)}<TagChip tag={t} />{/each}
              {#if r.tags.length > CHIPS_MAX}<span class="more-tags">+{r.tags.length - CHIPS_MAX}</span>{/if}
            </span>
          {/if}
        </button>
      {/each}
    {:else}
      <p class="php-empty">{filtered
        ? `Nothing in the filtered tags' blocks, written on other days, points at ${monthDay}.`
        : `Nothing written on other days points at ${monthDay}.`}</p>
    {/each}
  </div>
</aside>

<style>
  .php { min-width: 0; }

  .php-in {
    position: sticky;
    /* Below the day heading (FeedDay .fd-head), which is sticky at the top. */
    top: 62px;
    max-height: calc(var(--tf-view-h, 80vh) - 78px);
    overflow-y: auto;
    padding: 16px 2px 4px 0;
    box-sizing: border-box;
  }

  .php-h {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin: 0 0 8px;
    font-size: 12px;
    font-weight: 700;
    color: #2f5fd8;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .php-h small { font-weight: 500; text-transform: none; letter-spacing: 0; color: #62626e; font-size: 12px; }

  .php-grp { margin: 12px 0 6px; font-size: 11.5px; font-weight: 600; color: #62626e; }

  .ref {
    display: block;
    width: 100%;
    margin-bottom: 8px;
    padding: 8px 10px;
    border: 1px solid #e0e0e6;
    border-left: 3px solid #2f5fd8;
    border-radius: 8px;
    background: #fff;
    text-align: left;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  .ref:hover { border-color: #c4cfe9; border-left-color: #2f5fd8; background: #fafbff; }
  .ref:focus-visible { outline: 2px solid #2f5fd8; outline-offset: -2px; }
  .ref.guess, .ref.guess:hover { border-left-color: #b9b9c6; border-left-style: dashed; }

  .ref-top { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 4px; font-size: 11.5px; color: #62626e; }
  .ref-top b { color: #2b2b33; font-variant-numeric: tabular-nums; }
  .ref-page { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .ref-line { display: block; font-size: 13px; line-height: 1.4; color: #3d3d48; overflow-wrap: anywhere; }
  .ref-line.d1 { padding-left: 14px; }
  .ref-line.d2 { padding-left: 28px; }
  .ref-line.head { color: #1f1f28; font-weight: 500; }
  .ref-line.sketch { font-style: italic; color: #62626e; }
  .ref-line.closed { color: #6b6b76; text-decoration: line-through; }
  .ref-line.more { padding-left: 14px; font-size: 12px; color: #6b6b76; }

  .ref-line mark { background: none; color: #2f5fd8; font-weight: 600; text-decoration: underline; text-decoration-color: #b8c8ee; text-underline-offset: 3px; }

  .box {
    display: inline-block;
    width: 11px;
    height: 11px;
    margin-right: 5px;
    border: 1.5px solid #666;
    border-radius: 2px;
    vertical-align: -1px;
    box-sizing: border-box;
  }
  .box.done { background: #3a8a5c; border-color: #3a8a5c; }
  .box.cancelled { background: #b9b9c6; border-color: #b9b9c6; }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  .waiting { margin-right: 4px; font-size: 10.5px; font-weight: 700; color: #a66a00; }

  .ref-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin-top: 6px; }
  .more-tags { font-size: 11px; color: #62626e; }

  .php-empty {
    margin: 0;
    padding: 8px 2px;
    border-top: 1px dashed #d8d8e0;
    font-size: 12.5px;
    color: #6b6b76;
  }
</style>
