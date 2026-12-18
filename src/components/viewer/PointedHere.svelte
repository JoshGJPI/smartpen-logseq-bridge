<!--
  PointedHere.svelte: a Timeline day's "N notes point to today" (v4.3.0, docs/DATE-REFS-SPEC.md Phase 2).

  The lines, written on other days, whose dates resolve to this day ("Roof Trusses come tomorrow",
  written Wed Nov 4, under Thu Nov 5). Collapsed to the count; open, one row per line: how long before
  it was written, the line with its date words marked, the page and the day written. Week refs list
  under "Sometime this week". A past-tense guess (D3) shows "?". A row opens the Timeline on the day it
  was written, at its page's sitting (stores/pointed-here.js openPointedSitting, v4.10.0; no ink that day under the filters = a toast, no move).

  Rows come from lib/pointed-here.js pointedHereRows over stores/date-refs.js refsByDay (every Timeline
  filter; tag filter by block, by line). Month refs are never listed (D6). Nothing here reads a page.

  A line that is a task has its box beside the row (v5.0.0): a click ticks it in place (stores/tasks.js toggleTask), never
  opening anything; the box is outside the row's button, so nothing nests. Its state comes from the same
  lib/pointed-here-panel.js panelGroups as the column.
-->
<script>
  import { bookAliases } from '$stores';
  import { refsByDay } from '$stores/date-refs.js';
  import { pointedHereContext, openPointedSitting } from '$stores/pointed-here.js';
  import { panelGroups } from '$lib/pointed-here-panel.js';
  import { taskOverrides, toggleTask } from '$stores/tasks.js';
  import { viewerDirtyPages } from '$stores';
  import { TASK_DRAFT_LOCK, isClosedState } from '$lib/tasks.js';
  import TaskBox from '../tasks/TaskBox.svelte';
  import { pointedHereRows, phraseSegments } from '$lib/pointed-here.js';
  import { dayShort } from '$lib/date-refs.js';
  import Icon from '../ui/Icon.svelte';
  import MarginRow from '../ui/MarginRow.svelte';
  import { plural } from '$lib/plural.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';

  /** The day key this list is for. */
  export let day;
  /** Today's day key, so the heading can say "today". */
  export let today = null;
  /** Open at first (v4.10.0: an empty day's header, where the list is the point). */
  export let startOpen = false;

  let open = startOpen;

  $: list = pointedHereRows($refsByDay.get(day), day, $pointedHereContext);
  $: groups = [
    { id: 'days', title: '', rows: list.days },
    { id: 'weeks', title: 'Sometime this week', rows: list.weeks }
  ].filter((g) => g.rows.length);

  // Each row's own line as a task ({ id, state }), else none: the column's rule, read only while the list is open.
  $: taskOf = open ? refTasks(panelGroups(list, { ...$pointedHereContext, overrides: $taskOverrides })) : new Map();
  function refTasks(panel) {
    const out = new Map();
    for (const g of panel.groups) for (const r of g.rows) {
      const ref = r.block.lines.find((l) => l.role === 'ref');
      if (ref && ref.task) out.set(r.key, ref.task);
    }
    return out;
  }
  $: lockOf = (r) => ($viewerDirtyPages.has(`${r.book}:${r.pageId}`) ? TASK_DRAFT_LOCK : '');

  const GUESS = 'A guess: the line is in the past tense, so the day is read as the one before it was written';

  function agoTitle(r) {
    const when = `Written ${dayShort(r.writtenDay)}`;
    return r.guess ? `${when}. ${GUESS}` : when;
  }
</script>

{#if list.count}
  <MarginRow><div class="ph">
    <button type="button" class="ph-pill" aria-expanded={open} on:click={() => (open = !open)}
      title={open ? 'Hide the notes that named this day' : 'Show the notes, written on other days, that named this day'}>
      <Icon name={open ? 'down' : 'forward'} size={14} />
      {list.count} {plural(list.count, 'note points', 'notes point')} to {day === today ? 'today' : dayShort(day)}
    </button>
    {#if open}
      {#each groups as g (g.id)}
        {#if g.title}<div class="ph-group">{g.title}</div>{/if}
        <ul class="ph-rows">
          {#each g.rows as r (r.key)}
            <li class:task={taskOf.has(r.key)} class:closed={taskOf.has(r.key) && isClosedState(taskOf.get(r.key).state)}>
              {#if taskOf.has(r.key)}
                <span class="ph-box"><TaskBox state={taskOf.get(r.key).state} lock={lockOf(r)} onToggle={() => toggleTask(r.book, r.pageId, taskOf.get(r.key).id)} /></span>
              {/if}
              <button type="button" class="ph-row" on:click={() => openPointedSitting(r)}
                title="Open {pageLabel(r.book, r.pageId, $bookAliases)} on the Timeline, on the day this was written">
                <span class="ph-ago" title={agoTitle(r)}>
                  <b>{r.ago ? r.ago.n : ''}{r.guess ? ' ?' : ''}</b>{r.ago ? r.ago.side : ''}
                </span>
                <span class="ph-text">
                  {#each phraseSegments(r.text, r.phrases) as s}{#if s.hit}<mark>{s.text}</mark>{:else}{s.text}{/if}{/each}
                </span>
                <span class="ph-meta">
                  <span title={pageKeyLabel(r.book, r.pageId)}>{pageLabel(r.book, r.pageId, $bookAliases)}</span>
                  <span>{dayShort(r.writtenDay)}</span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {/each}
    {/if}
  </div></MarginRow>
{/if}

<style>
  .ph { margin: -2px 0 16px; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }

  .ph-pill {
    display: inline-flex; align-items: center; gap: 6px; margin-left: -4px; padding: 2px 4px; border: none;
    border-radius: var(--radius); background: none; color: var(--link); font: inherit; font-size: 13.5px; cursor: pointer;
  }
  .ph-pill:hover { text-decoration: underline; }

  .ph-group { margin-top: 4px; font-size: 12.5px; color: var(--text-soft); }
  .ph-rows { list-style: none; margin: 0; padding: 0; width: 100%; border-top: 1px solid var(--rule); }

  .ph-rows li { display: flex; align-items: baseline; border-bottom: 1px solid var(--rule); }
  .ph-box { flex: none; align-self: center; display: flex; padding-right: 8px; }
  .ph-rows li.closed .ph-text { color: var(--text-soft); text-decoration: line-through; }
  .ph-row {
    flex: 1; min-width: 0; width: 100%; display: grid; grid-template-columns: 3.6rem minmax(0, 1fr) auto; gap: 14px; align-items: baseline;
    padding: 7px 0; border: none; background: none; text-align: left; font: inherit; cursor: pointer;
  }
  .ph-row:hover { background: var(--hover); }

  .ph-ago { font-size: 12.5px; color: var(--text-soft); white-space: nowrap; }
  .ph-ago b { margin-right: 3px; color: var(--text); }
  .ph-text { font-size: 13.5px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ph-text mark { background: none; color: inherit; box-shadow: 0 2px 0 var(--link); }
  .ph-meta { display: flex; gap: 14px; font-size: 12.5px; color: var(--text-soft); white-space: nowrap; }
</style>
