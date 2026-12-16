<!--
  TaskRow.svelte — one task in the Tasks view (v3.4.0): tick box, text, the
  line it sits under, a link to its page (opens the reader on that line), the
  date written, its When (v4.2.0: the first date written in the line, resolved
  against the day the line was written; overdue on an open task), the project
  chip (left out when grouped by project, where the group heading names it), the people whose blocks hold it (v3.23.0; left out
  when grouped by person) and the ⋯ menu that sets / clears WAITING and CANCELLED.
-->
<script>
  import { viewerDirtyPages, bookAliases } from '$stores';
  import { toggleTask, changeTask, openTaskLine } from '$stores/tasks.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { dayStart, dayKey } from '$lib/timeline.js';
  import { isClosedState, stateLabel, TASK_DRAFT_LOCK } from '$lib/tasks.js';
  import { whenLabel, isOverdue, dayShort } from '$lib/date-refs.js';
  import TaskBox from './TaskBox.svelte';
  import TaskMenu from './TaskMenu.svelte';
  import TagChip from '../tags/TagChip.svelte';

  /** a buildTaskRows() row */
  export let row;
  /** Hide the project chip (the group heading shows it). */
  export let hideProject = false;
  /** Hide the people chips (grouped by person). */
  export let hidePeople = false;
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
  $: when = dayLabel(row.day, row.lastDay);
  $: due = row.when ? whenLabel(row.when) : '';
  $: overdue = (row.state === 'todo' || row.state === 'waiting') && isOverdue(row.when, dayKey(Date.now()));
  $: dueTitle = row.when ? `“${row.when.phrase}”, written ${dayShort(row.when.writtenDay)}` : '';
</script>

<div class="row" class:done={isClosedState(row.state)}>
  <TaskBox state={row.state} {lock} onToggle={() => toggleTask(row.book, row.pageId, row.lineId)} />
  <span class="tx">{row.text}</span>
  <span class="meta">
    {#if due}<span class="pill" title={dueTitle}>{due}</span>{/if}
    {#if overdue}<span class="pill warn" title="Open, and {due} has passed">overdue</span>{/if}
    {#if row.state !== 'todo'}<span class="mk {row.state}">{stateLabel(row.state)}</span>{/if}
    {#if !hideProject}
      {#each row.projects as p (p)}<TagChip tag={p} />{/each}
    {/if}
    {#if !hidePeople}
      {#each row.people || [] as p (p)}<TagChip tag={p} />{/each}
    {/if}
    <TaskMenu state={row.state} {lock} onSet={(s) => changeTask(row.book, row.pageId, row.lineId, s)} />
  </span>
  <span class="ctx">
    {#if row.parentText}<span class="under" title={row.parentText}>under “{row.parentText}”</span>{/if}
    <button type="button" class="pg" on:click={() => onOpenPage(row)} title="Open this page with the line marked ({pageKeyLabel(row.book, row.pageId)})">{where}</button>
    {#if when}<span>{when}</span>{/if}
  </span>
</div>

<style>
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
  .tx { font-size: 13.5px; color: var(--text); min-width: 0; overflow-wrap: anywhere; }
  .row.done .tx { color: var(--text-soft); text-decoration: line-through; }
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
  .pg {
    padding: 0;
    border: none;
    background: none;
    color: var(--link);
    font: inherit;
    cursor: pointer;
  }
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
  .pill.warn { background: transparent; border: 1px solid var(--attention); color: var(--attention); padding: 0 7px; }
  .mk { font-size: 12px; font-weight: 700; letter-spacing: 0.05em; padding: 0 6px; border-radius: var(--radius); }
  .mk.waiting { background: var(--waiting-fill); color: var(--waiting); }
  .mk.done { background: var(--success-fill); color: var(--success); }
  .mk.cancelled { background: var(--hover); color: var(--text-soft); }
</style>
