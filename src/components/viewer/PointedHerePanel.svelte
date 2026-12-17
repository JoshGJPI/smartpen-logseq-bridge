<!--
  PointedHerePanel.svelte: the Timeline's "Points to today" column beside one day (v4.8.0,
  docs/TIMELINE-REFS-PANEL-MOCKUP.html; Field Book look, slice 2).

  The notes, written on other days, whose dates resolve to this day: the inline pill's rows
  (PointedHere.svelte), as ruled rows with their block. Each row: the block (nearest heading, the line
  with its date words marked, its deeper lines, "+N more"), task boxes read-only, then the day it was
  written, how long before (or after) that is and the page, and the tags whose block holds the line.
  Groups: refs to the day, "Sometime this week", "Written later". A past-tense guess keeps its "?". A day nothing points at shows an empty column (no heading). A row opens the Timeline on the day it was written, at its page's sitting (openPointedSitting, v4.10.0).

  Rows: lib/pointed-here.js pointedHereRows (every Timeline filter, tag filter by block) and
  lib/pointed-here-panel.js panelGroups (block, task state, tags), from scan records only: nothing
  here reads a page. The inner box is sticky beside the day heading and scrolls if taller than the
  feed (`--tf-view-h`, set by TimelineFeed).
-->
<script>
  import TagChip from '../tags/TagChip.svelte';
  import { bookAliases } from '$stores';
  import { refsByDay } from '$stores/date-refs.js';
  import { pointedHereContext, openPointedSitting } from '$stores/pointed-here.js';
  import { pointedHereRows, phraseSegments } from '$lib/pointed-here.js';
  import { panelGroups, CHIPS_MAX } from '$lib/pointed-here-panel.js';
  import { dayShort } from '$lib/date-refs.js';
  import TaskGlyph from '../tasks/TaskGlyph.svelte';
  import { plural } from '$lib/plural.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';

  /** The day key this column is for. */
  export let day;
  /** Today's day key, so the heading can say "today". */
  export let today = null;

  $: list = pointedHereRows($refsByDay.get(day), day, $pointedHereContext);
  $: panel = panelGroups(list, $pointedHereContext);
  $: short = dayShort(day);

  const GUESS = 'A guess: the line is in the past tense, so the day is read as the one before it was written';

  function agoTitle(r) {
    const when = `Written ${dayShort(r.writtenDay)}`;
    return r.guess ? `${when}. ${GUESS}` : when;
  }

  /** A block line's task as a tasks.js state, for its box. */
  const stateOf = (t) => (t.marker ? t.marker.toLowerCase() : t.checked ? 'done' : 'todo');
</script>

{#if panel.count}
<aside class="php" aria-label="Notes written on other days that point at {short}">
  <div class="php-in">
    <h3 class="php-h" title="{panel.count} {plural(panel.count, 'note')} written on other days">Points to {day === today ? 'today' : short}</h3>

    {#each panel.groups as g (g.id)}
      {#if g.title}<div class="php-grp">{g.title}</div>{/if}
      {#each g.rows as r (r.key)}
        <button type="button" class="ref" on:click={() => openPointedSitting(r)}
          title="Open {pageLabel(r.book, r.pageId, $bookAliases)} on the Timeline, on the day this was written">
          {#if r.block.lines.length}
            {#each r.block.lines as l (l.lineIndex)}
              <span class="ref-line d{l.depth}" class:head={l.role === 'head'} class:sketch={l.sketch}
                class:closed={l.task && l.task.marker === 'CANCELLED'}>
                {#if l.task}<TaskGlyph state={stateOf(l.task)} size={14} />{/if}
                <span>{#if l.sketch}Sketch: {/if}{#if l.role === 'ref'}{#each phraseSegments(l.text, r.phrases) as s}{#if s.hit}<mark>{s.text}</mark>{:else}{s.text}{/if}{/each}{:else}{l.text}{/if}</span>
              </span>
            {/each}
            {#if r.block.more}<span class="ref-more">+{r.block.more} more {plural(r.block.more, 'line')}</span>{/if}
          {:else}
            <span class="ref-line"><span>{#each phraseSegments(r.text, r.phrases) as s}{#if s.hit}<mark>{s.text}</mark>{:else}{s.text}{/if}{/each}</span></span>
          {/if}
          <span class="ref-when" title={agoTitle(r)}>{dayShort(r.writtenDay)}, <span title={pageKeyLabel(r.book, r.pageId)}>P{r.pageId}</span>{#if r.ago}<span class="ago">{r.ago.n}{r.guess ? ' ?' : ''} {r.ago.side}</span>{/if}</span>
          {#if r.tags.length}
            <span class="ref-foot">
              {#each r.tags.slice(0, CHIPS_MAX) as t (t)}<TagChip tag={t} />{/each}
              {#if r.tags.length > CHIPS_MAX}<span class="more-tags">+{r.tags.length - CHIPS_MAX}</span>{/if}
            </span>
          {/if}
        </button>
      {/each}
    {/each}
  </div>
</aside>
{:else}
  <!-- Nothing points here: the column stays empty, so the feed keeps its width. -->
  <div class="php" aria-hidden="true"></div>
{/if}

<style>
  .php { min-width: 0; }

  .php-in {
    position: sticky; top: 0; max-height: calc(var(--tf-view-h, 80vh) - 16px); overflow-y: auto; box-sizing: border-box;
    padding: 20px 4px 4px 0;
  }

  .php-h { margin: 0 0 6px; font-family: var(--font-head); font-size: 17px; font-weight: 600; line-height: 26px; color: var(--text); }
  .php-grp { margin: 12px 0 2px; font-size: 12.5px; color: var(--text-soft); }

  .ref {
    display: block; width: 100%; padding: 8px 0 9px; border: none; border-bottom: 1px solid var(--rule); background: none;
    text-align: left; font: inherit; color: inherit; cursor: pointer;
  }
  .ref:hover { background: var(--hover); }
  .ref:focus-visible { outline-offset: -2px; }

  .ref-line { display: flex; align-items: baseline; gap: 8px; font-size: 13.5px; line-height: 20px; color: var(--text); }
  .ref-line > span:last-child { min-width: 0; overflow-wrap: anywhere; }
  .ref-line.d1 { padding-left: 14px; }
  .ref-line.d2 { padding-left: 28px; }
  .ref-line.head, .ref-line.sketch { color: var(--text-soft); }
  .ref-line.closed { color: var(--text-soft); text-decoration: line-through; }
  .ref-more { display: block; padding-left: 14px; font-size: 12.5px; color: var(--text-soft); }
  mark { background: none; color: inherit; box-shadow: 0 2px 0 var(--link); }

  .ref-when { display: block; margin-top: 2px; font-size: 12.5px; color: var(--text-soft); }
  .ago { margin-left: 8px; }
  .ref-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin-top: 5px; }
  .more-tags { font-size: 12px; color: var(--text-soft); }
</style>
