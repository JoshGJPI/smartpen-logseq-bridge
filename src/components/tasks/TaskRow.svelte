<!--
  TaskRow.svelte — one task (v3.4.0): tick box, text, its state in words when it isn't TODO (WAITING with the days since it was written), the date written in its line
  (v4.2.0: the first one, resolved against the day the line was written; where the words point, never a deadline), the
  line it sits under, a link to its page (it and the task's own text open the reader on that line), the day it was written, the project chip (left
  out when grouped by project, where the group heading names it), the people whose blocks hold it (v3.23.0; left out
  when grouped by person) and the ⋯ menu that sets / clears WAITING and CANCELLED (shown on hover and keyboard focus).

  `ruled` (Field Book): the Tasks view's row, the box left of the red line and the rest in columns.
  `entry` (Field Book slice 7): one line of a Timeline entry's list, on FeedTasks' grid: the box, the task's project
  number (or its name: `projectLabel`, the Timeline's View ▾ choice, v5.1.0), its text; the page and day are the entry's own. Neither: the stacked row of a tag page's narrow panel.
-->
<script>
  import { viewerDirtyPages, bookAliases } from '$stores';
  import { toggleTask, changeTask, openTaskLine } from '$stores/tasks.js';
  import { pageLabel, pageKeyLabel, notebookName } from '$utils/formatting.js';
  import { dayStart, dayKey } from '$lib/timeline.js';
  import { dayRangeText, waitingFor } from '$lib/task-strip.js';
  import { isClosedState, stateLabel, TASK_DRAFT_LOCK } from '$lib/tasks.js';
  import { whenLabel, dayShort } from '$lib/date-refs.js';
  import TaskBox from './TaskBox.svelte';
  import TaskMenu from './TaskMenu.svelte';
  import TagChip from '../tags/TagChip.svelte';

  /** a buildTaskRows() row */
  export let row;
  /** Hide the project chip (the group heading shows it). */
  export let hideProject = false;
  /** Hide the people chips (grouped by person). */
  export let hidePeople = false;
  /** The Tasks view's ruled row in columns. */
  export let ruled = false;
  /** A Timeline entry's row. */
  export let entry = false;
  /** 'number' | 'name': how an entry row's project reads (the Timeline's choice). */
  export let projectLabel = 'number';

  // An entry row's left column: the project, or the first person when there is none.
  $: lead = entry ? row.project || (row.people || [])[0] || null : null;
  /** (row) => void; default opens the reader on the line */
  export let onOpenPage = openTaskLine;

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dayLabel(day, last) {
    const d = dayStart(day);
    if (!d) return '';
    const a = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
    const e = last && last !== day ? dayStart(last) : null;
    const tail = e ? ` – ${MONTHS[e.getMonth()]} ${e.getDate()}` : '';
    return `${a}${tail}, ${(e || d).getFullYear()}`;
  }

  $: lock = $viewerDirtyPages.has(`${row.book}:${row.pageId}`) ? TASK_DRAFT_LOCK : '';
  $: where = pageLabel(row.book, row.pageId, $bookAliases);
  $: openTitle = `Open ${where} with the line marked (${pageKeyLabel(row.book, row.pageId)})`;
  $: when = dayLabel(row.day, row.lastDay);
  $: waited = waitingFor(row, dayKey(Date.now()));
  $: waitedTitle = waited ? `Written ${when}${waited.atLeast ? ', so at least this long' : ''}. Counted from the day it was written; when it was marked WAITING isn’t recorded.` : null;
  $: pointsTo = row.when ? whenLabel(row.when) : '';
  $: pointsTitle = row.when ? `Date in the task: “${row.when.phrase}”, written ${dayShort(row.when.writtenDay)}` : '';

  const toggle = () => toggleTask(row.book, row.pageId, row.lineId);
  const set = (state) => changeTask(row.book, row.pageId, row.lineId, state);
</script>

{#if ruled}
  <div class="line" class:done={isClosedState(row.state)}>
    <span class="box"><TaskBox state={row.state} {lock} onToggle={toggle} /></span>
    <span class="what">
      <button type="button" class="tx" on:click={() => onOpenPage(row)} title={openTitle}>{row.text}</button>
      {#if row.state !== 'todo'}<span class="mk" title={waitedTitle}>{stateLabel(row.state)}{#if waited}{" "}<span class="wait">{waited.text}</span>{/if}</span>{/if}
      {#if pointsTo}<span class="pill" title={pointsTitle}>{pointsTo}</span>{/if}
      {#if !hideProject}
        {#each row.projects as p (p)}<TagChip tag={p} />{/each}
      {/if}
      {#if !hidePeople}
        {#each row.people || [] as p (p)}<TagChip tag={p} />{/each}
      {/if}
    </span>
    <span class="under" title={row.parentText ? `Under “${row.parentText}”` : null}>{row.parentText || ''}</span>
    <span class="day" title={when ? `Written ${when}` : null}>{row.day ? dayRangeText(row.day, row.lastDay, dayKey(Date.now())) : ''}</span>
    <button type="button" class="pg" on:click={() => onOpenPage(row)} title={openTitle} aria-label={openTitle}
      ><span class="nb">{notebookName(row.book, $bookAliases)}</span><span class="p">P{row.pageId}</span></button>
    <span class="menu"><TaskMenu state={row.state} {lock} onSet={set} /></span>
  </div>
{:else if entry}
  <div class="entry" class:done={isClosedState(row.state)}>
    <TaskBox state={row.state} {lock} onToggle={toggle} />
    <!-- The left column says whose task it is: its project, else (no project) its first person. -->
    <span class="num">{#if lead}<TagChip tag={lead} {projectLabel} />{/if}</span>
    <span class="words">
      <button type="button" class="tx" on:click={() => onOpenPage(row)} title={openTitle}>{row.text}</button>
      {#if row.state !== 'todo'}<span class="mk" title={waitedTitle}>{stateLabel(row.state)}{#if waited}{" "}<span class="wait">{waited.text}</span>{/if}</span>{/if}
      {#if pointsTo}<span class="pill" title={pointsTitle}>{pointsTo}</span>{/if}
      {#each row.people || [] as p (p)}{#if p !== lead}<TagChip tag={p} />{/if}{/each}
    </span>
    <span class="menu"><TaskMenu state={row.state} {lock} onSet={set} /></span>
  </div>
{:else}
  <div class="row" class:done={isClosedState(row.state)}>
    <TaskBox state={row.state} {lock} onToggle={toggle} />
    <button type="button" class="tx" on:click={() => onOpenPage(row)} title={openTitle}>{row.text}</button>
    <span class="meta">
      {#if pointsTo}<span class="pill" title={pointsTitle}>{pointsTo}</span>{/if}
      {#if row.state !== 'todo'}<span class="mk" title={waitedTitle}>{stateLabel(row.state)}{#if waited}{" "}<span class="wait">{waited.text}</span>{/if}</span>{/if}
      {#if !hideProject}
        {#each row.projects as p (p)}<TagChip tag={p} />{/each}
      {/if}
      {#if !hidePeople}
        {#each row.people || [] as p (p)}<TagChip tag={p} />{/each}
      {/if}
      <span class="menu"><TaskMenu state={row.state} {lock} onSet={set} /></span>
    </span>
    <span class="ctx">
      {#if row.parentText}<span class="under" title={row.parentText}>under “{row.parentText}”</span>{/if}
      <button type="button" class="pg" on:click={() => onOpenPage(row)} title={openTitle}>{where}</button>
      {#if when}<span title="Written {when}">{when}</span>{/if}
    </span>
  </div>
{/if}

<style>
  .menu { display: inline-flex; }
  .menu :global(.om-btn:not(.open)) { opacity: 0; }
  .line:hover .menu :global(.om-btn), .line:focus-within .menu :global(.om-btn),
  .entry:hover .menu :global(.om-btn), .entry:focus-within .menu :global(.om-btn),
  .row:hover .menu :global(.om-btn), .row:focus-within .menu :global(.om-btn) { opacity: 1; }

  /* The rule starts right of the red line, as on a ruled page. */
  .line {
    display: grid;
    grid-template-columns: var(--margin-col) minmax(0, 1fr) minmax(0, 25%) 112px minmax(90px, 170px) 24px;
    column-gap: 14px;
    align-items: center;
    padding: 5px 18px 5px 0;
    background: linear-gradient(var(--rule), var(--rule)) no-repeat calc(var(--margin-col) + 3px) 100% / 100% 1px;
    font-size: 13.5px;
  }
  .line:hover { background-color: var(--hover); }
  /* A narrow host that names itself (the Library home): the words keep the room, the line above goes. */
  @container task-rows (max-width: 940px) {
    .line { grid-template-columns: var(--margin-col) minmax(0, 1fr) 84px minmax(80px, 130px) 24px; }
    .line .under { display: none; }
  }
  .box { display: flex; justify-content: flex-end; padding-right: 12px; }
  .what { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; min-width: 0; padding-left: 10px; }
  .line .tx { font-size: 15px; }
  .line .under { max-width: none; color: var(--text-soft); }
  .day { text-align: right; font-size: 14px; white-space: nowrap; }
  .line .pg { display: flex; justify-content: flex-end; align-items: baseline; gap: 8px; min-width: 0; }
  .nb { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-soft); font-size: 12.5px; }
  .p { flex: none; font-family: var(--font-mono); font-size: 13px; }

  .entry {
    grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center;
    min-height: 34px; padding: 4px 0; box-sizing: border-box; border-bottom: 1px solid var(--rule);
  }
  .entry:hover { background: var(--hover); }
  .num { display: flex; min-width: 0; max-width: 16rem; padding-left: 10px; }
  .words { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; min-width: 0; padding-left: 10px; }

  .row {
    display: grid;
    grid-template-columns: 24px minmax(0, 1fr) fit-content(50%);
    gap: 4px 10px;
    padding: 8px 12px;
    border-top: 1px solid var(--rule-soft);
    align-items: start;
  }
  .row:first-child { border-top: 0; }
  .row:hover { background: var(--hover); }
  .tx { padding: 0; border: none; background: none; font: inherit; font-size: 13.5px; color: var(--text); text-align: left; min-width: 0; overflow-wrap: anywhere; cursor: pointer; }
  .done .tx { color: var(--text-soft); text-decoration: line-through; }
  .line .tx:hover, .entry .tx:hover, .row .tx:hover { color: var(--link); text-decoration-line: underline; text-underline-offset: 3px; }
  .meta { grid-row: 1; grid-column: 3; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px 6px; align-items: center; }
  .ctx {
    grid-column: 2 / 4;
    font-size: 12px;
    color: var(--text-soft);
    display: flex;
    gap: 4px 10px;
    flex-wrap: wrap;
    align-items: center;
    min-width: 0;
  }
  .under { max-width: 46ch; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pg { padding: 0; border: none; background: none; color: var(--link); font: inherit; cursor: pointer; }
  .pg:hover { text-decoration: underline; }
  .pill {
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    padding: 1px 8px;
    border-radius: var(--radius);
    background: var(--date-fill);
    color: var(--date);
  }
  .mk { font-size: 12px; font-weight: 600; color: var(--text-soft); white-space: nowrap; }
  .wait { color: var(--waiting); font-size: 12.5px; font-variant-numeric: tabular-nums; }
</style>
