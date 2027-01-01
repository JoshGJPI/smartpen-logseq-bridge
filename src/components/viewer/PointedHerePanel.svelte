<!--
  PointedHerePanel.svelte: the Timeline's "Points to today" column beside one day (v4.8.0,
  docs/TIMELINE-REFS-PANEL-MOCKUP.html; Field Book look, slice 2).

  The notes, written on other days, whose dates resolve to this day: the inline pill's rows
  (PointedHere.svelte), as ruled rows with their block. Each row: the block (nearest heading, the line
  with its date words marked, its deeper lines, "+N more lines", a button), then the day it was
  written, how long before (or after) that is and the page, and the tags whose block holds the line. A tag chip opens
  that tag's page, as a Timeline entry's does (v5.1.0; its click stays off the row), and a project reads by number or
  name as View ▾ says (stores/project-label.js).
  Groups: refs to the day, "Sometime this week", "Written later". A past-tense guess keeps its "?". A day nothing points at shows an empty column (no heading). A row opens the Timeline on the day it was written, at its page's sitting (openPointedSitting, v4.10.0).

  A task's box, on any line of the block, completes it here (Field Book slice 7): the row stays, struck through, and
  nothing moves. The row itself is not a button, because the boxes are: the line with the date is one (for the keyboard),
  and a click anywhere else on the row does the same.

  Rows: lib/pointed-here.js pointedHereRows (every Timeline filter, tag filter by block) and
  lib/pointed-here-panel.js panelGroups (block, task state, tags), from scan records only: nothing
  here reads a page. The inner box is sticky beside the day heading and never scrolls by itself: one
  taller than the feed (`--tf-view-h`, set by TimelineFeed) moves with it and sticks once its bottom shows.

  The Planner switch puts the day's own planner column under the rows (PlannerDay), or alone here: written in or not, and with or
  without notes that point at the day.
-->
<script>
  import TagChip from '../tags/TagChip.svelte';
  import { bookAliases } from '$stores';
  import { openLibraryView } from '$stores/viewer.js';
  import { tagInfo } from '$stores/tags.js';
  import { timelineProjectLabel } from '$stores/project-label.js';
  import { projectChipText } from '$lib/project-label.js';
  import { tagLabel } from '$lib/tags.js';
  import { refsByDay } from '$stores/date-refs.js';
  import { pointedHereContext, openPointedSitting } from '$stores/pointed-here.js';
  import { pointedHereRows, phraseSegments } from '$lib/pointed-here.js';
  import { panelGroups, CHIPS_MAX } from '$lib/pointed-here-panel.js';
  import { dayShort } from '$lib/date-refs.js';
  import { isClosedState, TASK_DRAFT_LOCK } from '$lib/tasks.js';
  import { taskOverrides, toggleTask } from '$stores/tasks.js';
  import { viewerDirtyPages } from '$stores';
  import TaskBox from '../tasks/TaskBox.svelte';
  import PlannerDay from './PlannerDay.svelte';
  import { plannerColumns } from '$stores/planner-days.js';
  import { plural } from '$lib/plural.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';

  /** The day key this column is for. */
  export let day;
  /** Today's day key, so the heading can say "today". */
  export let today = null;
  /** Show the notes that point here. */
  export let points = true;
  /** Show the day's planner column. */
  export let planner = false;
  /** The day is near the view, so the planner column may read its page. */
  export let active = false;

  let height = 0;
  let whole = new Set(); // the rows showing every line
  function showWhole(key) {
    if (!whole.delete(key)) whole.add(key);
    whole = whole;
  }

  $: list = pointedHereRows($refsByDay.get(day), day, $pointedHereContext);
  $: panel = panelGroups(list, { ...$pointedHereContext, overrides: $taskOverrides, whole });
  $: notes = points && panel.count > 0;
  $: columns = planner ? $plannerColumns(day) : [];
  $: short = dayShort(day);

  const openTitle = (r, aliases) => `Open ${pageLabel(r.book, r.pageId, aliases)} on the Timeline, on the day this was written`;
  const GUESS = 'A guess: the line is in the past tense, so the day is read as the one before it was written';

  function agoTitle(r) {
    const when = `Written ${dayShort(r.writtenDay)}`;
    return r.guess ? `${when}. ${GUESS}` : when;
  }

  $: chipTitle = (t) => {
    const p = projectChipText(t, $tagInfo, $timelineProjectLabel);
    return p ? `Open ${p.title}` : `Open ${tagLabel(t, $tagInfo)}'s page`;
  };

  $: lockOf = (r) => ($viewerDirtyPages.has(`${r.book}:${r.pageId}`) ? TASK_DRAFT_LOCK : '');
</script>

{#if notes || columns.length}
<aside class="php" aria-label="{notes ? 'Notes written on other days that point at' : 'The planner for'} {short}">
  <div class="php-in" bind:offsetHeight={height} style:top="min(0px, calc(var(--tf-view-h, 80vh) - {height}px))">
    {#if notes}
    <h3 class="php-h" title="{panel.count} {plural(panel.count, 'note')} written on other days">Points to {day === today ? 'today' : short}</h3>

    {#each panel.groups as g (g.id)}
      {#if g.title}<div class="php-grp">{g.title}</div>{/if}
      {#each g.rows as r (r.key)}
        <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
        <div class="ref" on:click={() => openPointedSitting(r)} title={openTitle(r, $bookAliases)}>
          {#if r.block.lines.length}
            {#each r.block.lines as l (l.lineIndex)}
              <span class="ref-line d{l.depth}" class:head={l.role === 'head'} class:sketch={l.sketch}
                class:closed={l.task && isClosedState(l.task.state)}>
                {#if l.task}
                  <!-- The wrapper keeps a click that just misses, or a locked box's, off the row. -->
                  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
                  <span class="box" on:click|stopPropagation><TaskBox state={l.task.state} lock={lockOf(r)} onToggle={() => toggleTask(r.book, r.pageId, l.task.id)} /></span>
                {/if}
                {#if l.role === 'ref'}<button type="button" class="words" title={openTitle(r, $bookAliases)}>{#each phraseSegments(l.text, r.phrases) as s}{#if s.hit}<mark>{s.text}</mark>{:else}{s.text}{/if}{/each}</button>
                {:else}<span class="words">{#if l.sketch}Sketch: {/if}{l.text}</span>{/if}
              </span>
            {/each}
            {#if r.block.more || whole.has(r.key)}
              <button type="button" class="ref-more" aria-expanded={whole.has(r.key)} on:click|stopPropagation={() => showWhole(r.key)}
                >{whole.has(r.key) ? 'Show fewer lines' : `+${r.block.more} more ${plural(r.block.more, 'line')}`}</button>
            {/if}
          {:else}
            <span class="ref-line"><button type="button" class="words" title={openTitle(r, $bookAliases)}>{#each phraseSegments(r.text, r.phrases) as s}{#if s.hit}<mark>{s.text}</mark>{:else}{s.text}{/if}{/each}</button></span>
          {/if}
          <span class="ref-when" title={agoTitle(r)}>{dayShort(r.writtenDay)}, <span title={pageKeyLabel(r.book, r.pageId)}>P{r.pageId}</span>{#if r.ago}<span class="ago">{r.ago.n}{r.guess ? ' ?' : ''} {r.ago.side}</span>{/if}</span>
          {#if r.tags.length}
            <span class="ref-foot">
              {#each r.tags.slice(0, CHIPS_MAX) as t (t)}
                <!-- The wrapper keeps the chip's click off the row (which opens the sitting). -->
                <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
                <span class="chip" on:click|stopPropagation><TagChip tag={t} projectLabel={$timelineProjectLabel}
                  onOpen={() => openLibraryView({ kind: 'tag', tag: t })} title={chipTitle(t)} /></span>
              {/each}
              {#if r.tags.length > CHIPS_MAX}<span class="more-tags">+{r.tags.length - CHIPS_MAX}</span>{/if}
            </span>
          {/if}
        </div>
      {/each}
    {/each}
    {/if}
    {#each columns as c (c.key)}<PlannerDay {day} column={c} {active} />{/each}
  </div>
</aside>
{:else}
  <!-- Nothing to show: the column stays empty, so the feed keeps its width. -->
  <div class="php" aria-hidden="true"></div>
{/if}

<style>
  .php { min-width: 0; }

  .php-in {
    position: sticky; box-sizing: border-box; padding: 20px 4px 16px 0;
  }

  .php-h { margin: 0 0 6px; font-family: var(--font-head); font-size: 17px; font-weight: 600; line-height: 26px; color: var(--text); }
  .php-grp { margin: 12px 0 2px; font-size: 12.5px; color: var(--text-soft); }

  .ref {
    padding: 8px 0 9px; border-bottom: 1px solid var(--rule); cursor: pointer;
  }
  .ref:hover { background: var(--hover); }
  .ref button.words, .ref-more { border: none; background: none; font: inherit; text-align: left; cursor: pointer; }

  .ref-line { display: flex; align-items: baseline; gap: 8px; font-size: 13.5px; line-height: 20px; color: var(--text); }
  .words { min-width: 0; padding: 0; color: inherit; overflow-wrap: anywhere; }
  .box { flex: none; align-self: flex-start; display: flex; margin: -4px -4px -4px -10px; padding: 4px 4px 4px 10px; cursor: default; }
  .ref-line.d1 { padding-left: 14px; }
  .ref-line.d2 { padding-left: 28px; }
  .ref-line.head, .ref-line.sketch { color: var(--text-soft); }
  .ref-line.closed { color: var(--text-soft); text-decoration: line-through; }
  .ref-more { display: block; padding: 0 0 0 14px; font-size: 12.5px; color: var(--link); }
  .ref-more:hover { text-decoration: underline; }
  mark { padding-bottom: 1px; background: linear-gradient(var(--link), var(--link)) 0 100% / 100% 2px no-repeat; color: inherit; }

  .ref-when { display: block; margin-top: 2px; font-size: 12.5px; color: var(--text-soft); }
  .ago { margin-left: 8px; }
  .ref-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin-top: 5px; }
  .chip { display: inline-flex; min-width: 0; max-width: 100%; cursor: default; }
  .more-tags { font-size: 12px; color: var(--text-soft); }
</style>
