<!--
  TasksView.svelte — Library › Tasks (v3.4.0): every transcript line with a
  TODO / DONE / WAITING / CANCELLED state, across notebooks, shown by state
  (toggle chips with counts, v3.12.0: TaskStateChips) and grouped by project
  tag, person (v3.23.0: the Person tags whose blocks hold the task), date
  written or notebook. A project or person group's heading opens that tag's
  page in the Library (v3.12.0), which lists the same tasks beside its pages.
  The find box takes `person:tom` (lib/tasks.js searchTaskRows). Sort (v4.2.0) orders each group
  by date written or by When (the date written in the task's line, stores/date-refs.js).
  The head (chips, search, Group by) stays at the top while the list scrolls. Opened from the Library home's Tasks card or the header's Tasks
  button (`libraryView: { kind: 'tasks' }`); the breadcrumb's Library goes back.

  The notebook type filter (Work only, …) applies here as everywhere (v4.13.0): a notice under the
  head says how many tasks of the shown states it hides, with Show all tasks (session-only, lapses
  when the filter changes; stores/tasks.js visibleTaskRows).

  Rows come from the scan (stores/tasks.js), never from reading a page. A tick
  writes that one line of its PageDoc (lib/viewer/task-state.js); the toast
  (the shared toast, AppToast) offers Undo.
-->
<script>
  import { onMount } from 'svelte';
  import { savedPages, isScanning, bookAliases, ensureTimelineLoaded, openLibraryView } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import {
    taskRows, visibleTaskRows, taskCountsStore, taskStatesShown, taskGroupBy, setTaskGroupBy, taskQuery, shownTaskGroups,
    taskSort, setTaskSort, tasksShownAllFor, showAllTaskNotebooks, filterTaskNotebooks
  } from '$stores/tasks.js';
  import { bookTypeFilter } from '$stores/book-types.js';
  import { typeFilterLabel } from '$lib/book-types.js';
  import { scanLocalPages } from '$lib/storage/scan.js';
  import { rowsInStates, stateLabel, taskGroupDomId, TASK_GROUPS, TASK_SORTS, NO_PROJECT, NO_PERSON } from '$lib/tasks.js';
  import { dayStart } from '$lib/timeline.js';
  import { notebookName } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import TaskRow from './TaskRow.svelte';
  import TagChip from '../tags/TagChip.svelte';
  import TaskStateChips from './TaskStateChips.svelte';

  let stuck = false;
  // The groups come from the store (v3.14.0) so the left panel lists the same ones.
  $: query = $taskQuery;
  $: byState = rowsInStates($visibleTaskRows, $taskStatesShown);
  // Tasks of the shown states that the notebook type filter leaves out (Show all tasks brings them in).
  $: hidden = $taskRows === $visibleTaskRows ? 0 : rowsInStates($taskRows, $taskStatesShown).length - byState.length;
  $: shownAll = !!$bookTypeFilter && $tasksShownAllFor === $bookTypeFilter;
  $: filterName = typeFilterLabel($bookTypeFilter);
  $: groups = $shownTaskGroups;
  $: shown = groups.flatMap((g) => g.rows);
  $: counts = $taskCountsStore;

  function groupLabel(g) {
    if (g.kind === 'book') return notebookName(g.id, $bookAliases);
    if (g.kind === 'date' && g.id) {
      return dayStart(g.id).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    }
    return g.label;
  }

  $: shownWords = $taskStatesShown.map(stateLabel).join(' / ');
  $: emptyText = !$taskRows.length
    ? 'No tasks yet. Boxes you draw (▢) become tasks when a page is transcribed.'
    : !$visibleTaskRows.length
      ? `No tasks in ${filterName} notebooks.`
    : !$taskStatesShown.length
      ? 'Every status is turned off. Pick one above to see its tasks.'
      : `No ${shownWords} tasks.`;

  onMount(() => {
    if ($dataFolderReady && $savedPages.length === 0 && !$isScanning) scanLocalPages();
    ensureTimelineLoaded();
  });
</script>

<div class="tv" on:scroll={(e) => (stuck = e.currentTarget.scrollTop > 0)}>
  <div class="tv-head" class:stuck>
    <h2>Tasks</h2>
    <TaskStateChips {counts} />
    <input class="q" type="search" placeholder="Find in tasks, notebook, page, tag, date… or person:tom" aria-label="Find tasks"
      bind:value={$taskQuery} on:keydown={(e) => { if (e.key === 'Escape' && $taskQuery) { $taskQuery = ''; e.preventDefault(); } }} />
    <span class="grow"></span>
    <label class="sel">Group by
      <select value={$taskGroupBy} on:change={(e) => setTaskGroupBy(e.currentTarget.value)}>
        {#each TASK_GROUPS as g (g.id)}<option value={g.id}>{g.label}</option>{/each}
      </select>
    </label>
    <label class="sel">Sort
      <select value={$taskSort} on:change={(e) => setTaskSort(e.currentTarget.value)}>
        {#each TASK_SORTS as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
      </select>
    </label>
  </div>

  {#if $dataFolderReady && hidden > 0}
    <div class="tv-filter" role="status">
      {hidden} {plural(hidden, 'task')} in other notebooks {hidden === 1 ? 'is' : 'are'} hidden by the {filterName} filter.
      <button type="button" on:click={showAllTaskNotebooks} title="Show tasks from every notebook; the {filterName} filter stays on elsewhere">Show all tasks</button>
    </div>
  {:else if $dataFolderReady && shownAll}
    <div class="tv-filter">
      Showing tasks from every notebook.
      <button type="button" on:click={filterTaskNotebooks} title="Show only {filterName} notebooks' tasks again">{filterName} only</button>
    </div>
  {/if}

  {#if !$dataFolderReady}
    <div class="empty">Choose the folder your pages are saved in (Settings → Data Folder) to see their tasks.</div>
  {:else if $isScanning && !$taskRows.length}
    <div class="empty">Reading your notebooks…</div>
  {:else if !shown.length}
    <div class="empty">{query.trim() && byState.length ? `No ${shownWords} tasks match “${query.trim()}”.` : emptyText}</div>
  {:else}
    {#each groups as g (g.kind + ':' + g.id)}
      <section class="grp" id={taskGroupDomId(g)}>
        <h3>
          {#if (g.kind === 'project' || g.kind === 'person') && g.id}
            <button type="button" class="tag-link" title="Open {g.id}: its pages and tasks"
              on:click={() => openLibraryView({ kind: 'tag', tag: g.id })}><TagChip tag={g.id} /></button>
          {:else}{groupLabel(g)}{/if}
          <span class="c">{g.rows.length} {plural(g.rows.length, 'task')}</span>
        </h3>
        <div class="rows">
          {#each g.rows as row (row.key)}
            <TaskRow {row} hideProject={g.kind === 'project'} hidePeople={g.kind === 'person'} />
          {/each}
        </div>
      </section>
    {/each}
    {#if $taskGroupBy === 'project' && groups.length && !groups[groups.length - 1].id}
      <p class="note">“{NO_PROJECT}”: tag a page with its project number (Library, the reader’s tag strip) and its tasks move under it.</p>
    {:else if $taskGroupBy === 'person' && groups.length && !groups[groups.length - 1].id}
      <p class="note">“{NO_PERSON}”: a task is a person’s when its page carries their Person tag and the task sits in a block that names them (or the page names them nowhere). A task in two people’s blocks is listed under both.</p>
    {/if}
  {/if}
</div>

<style>
  .tv { flex: 1; overflow-y: auto; padding: 18px 24px 24px; }
  /* Sticky (v3.12.0): the chips, search and Group by stay in reach while the list scrolls. The
     negative margin pulls it over .tv's top padding so rows don't show above it. */
  .tv-head {
    position: sticky;
    top: -18px;
    z-index: 2;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
    margin: -18px -24px 16px;
    padding: 18px 24px 10px;
    background: var(--page);
    border-bottom: 1px solid transparent;
  }
  .tv-head.stuck { border-bottom-color: var(--rule); box-shadow: none; }
  .tv-head h2 { margin: 0; font-size: 18px; font-weight: 600; color: var(--text); }
  .grow { flex: 1; }
  .tag-link { padding: 0; border: none; background: none; font: inherit; cursor: pointer; border-radius: var(--radius); }
  .tag-link:hover :global(.tg) { text-decoration: underline; filter: brightness(0.95); }
  .tag-link:focus-visible { outline: 2px solid var(--link); outline-offset: 1px; }
  .c { font-variant-numeric: tabular-nums; color: var(--text-soft); font-weight: 400; }
  .q { flex: 0 1 320px; min-width: 160px; font: inherit; font-size: 12px; padding: 5px 9px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); }
  .q:focus { outline: none; border-color: var(--link); }
  .sel { font-size: 12px; color: var(--text-soft); display: inline-flex; align-items: center; gap: 6px; }
  .sel select { font: inherit; font-size: 12px; padding: 3px 6px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); }

  /* scroll-margin: a jump from the left panel lands below the sticky head. */
  .grp { margin-bottom: 16px; max-width: 980px; scroll-margin-top: 64px; }
  .grp h3 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 6px;
    font-family: var(--font-head); font-size: 16px;
    font-weight: 600;
    color: var(--text);
  }
  .grp h3 .c { text-transform: none; letter-spacing: 0; }
  .rows { background: var(--paper); border: 1px solid var(--rule); border-radius: var(--radius); overflow: hidden; }
  .tv-filter {
    display: flex; align-items: center; gap: 10px; max-width: 980px; margin: 0 0 14px; padding: 6px 12px;
    border: 1px solid color-mix(in srgb, var(--attention) 35%, transparent); border-radius: var(--radius); background: var(--attention-fill); color: var(--attention); font-size: 12px;
  }
  .tv-filter button {
    padding: 2px 10px; border: 1px solid var(--attention); border-radius: 0; background: var(--paper); color: var(--attention);
    font: inherit; font-size: 12px; cursor: pointer;
  }
  .tv-filter button:hover { border-color: var(--attention); }
  .empty { padding: 40px 12px; text-align: center; color: var(--text-soft); font-size: 13px; }
  .note { max-width: 980px; font-size: 12px; color: var(--text-soft); margin: 4px 0 0; }
</style>
