<!--
  TasksView.svelte — Library › Tasks (v3.4.0): every transcript line with a TODO / DONE / WAITING / CANCELLED state,
  across notebooks, shown by state (toggle chips with counts, v3.12.0: TaskStateChips) and grouped by project (at first),
  person (v3.23.0: the Person tags whose blocks hold the task), date written or notebook. Tasks have no deadlines, so
  nothing here is due or late. The find box takes `person:tom` (lib/tasks.js searchTaskRows). Sort (v4.2.0) orders each
  group by the day written or by the date written in the task's line (stores/date-refs.js).

  Field Book: the strip of open tasks by day written (TaskDateStrip; a click shows only that day's, with a chip to clear
  it), the controls, a short row that jumps to a group (library-nav/TaskGroupNav `row`), then the groups on a MarginPage:
  the count left of the red line, the project NUMBER as the prominent item, its name beside it only when it has one, its
  tasks by state, and the way to its page (v3.12.0), which lists the same tasks beside its pages. The strip, the controls
  and the jump row stay put; only the groups scroll.

  The notebook type filter (Work only, …) applies here as everywhere (v4.13.0): a notice under the controls says how many
  tasks of the shown states it hides, with Show all tasks (session-only, lapses when the filter changes;
  stores/tasks.js visibleTaskRows).

  Rows come from the scan (stores/tasks.js), never from reading a page. A tick writes that one line of its PageDoc
  (lib/viewer/task-state.js); the toast (the shared toast, AppToast) offers Undo.
-->
<script>
  import { onMount } from 'svelte';
  import { savedPages, isScanning, bookAliases, ensureTimelineLoaded, openLibraryView } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import {
    taskRows, visibleTaskRows, taskCountsStore, taskStatesShown, taskGroupBy, setTaskGroupBy, taskQuery, shownTaskGroups,
    foundTaskRows, taskDays, taskSort, setTaskSort, tasksShownAllFor, showAllTaskNotebooks, filterTaskNotebooks
  } from '$stores/tasks.js';
  import { bookTypeFilter } from '$stores/book-types.js';
  import { tagInfo } from '$stores/tags.js';
  import { typeFilterLabel } from '$lib/book-types.js';
  import { scanLocalPages } from '$lib/storage/scan.js';
  import { rowsInStates, stateLabel, stateCountText, taskGroupDomId, TASK_GROUPS, TASK_SORTS, NO_PERSON } from '$lib/tasks.js';
  import { isPlaceholderProject } from '$lib/tags.js';
  import { dayRangeText } from '$lib/task-strip.js';
  import { dayKey } from '$lib/timeline.js';
  import { plural } from '$lib/plural.js';
  import { taskGroupLabel } from './task-group-label.js';
  import TaskRow from './TaskRow.svelte';
  import TaskStateChips from './TaskStateChips.svelte';
  import TaskDateStrip from './TaskDateStrip.svelte';
  import TaskGroupNav from '../library-nav/TaskGroupNav.svelte';
  import TagChip from '../tags/TagChip.svelte';
  import MarginPage from '../ui/MarginPage.svelte';
  import MarginRow from '../ui/MarginRow.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import Icon from '../ui/Icon.svelte';

  // The groups come from the store (v3.14.0) so the jump row lists the same ones.
  $: query = $taskQuery;
  $: byState = rowsInStates($visibleTaskRows, $taskStatesShown);
  // Tasks of the shown states that the notebook type filter leaves out (Show all tasks brings them in).
  $: hidden = $taskRows === $visibleTaskRows ? 0 : rowsInStates($taskRows, $taskStatesShown).length - byState.length;
  $: shownAll = !!$bookTypeFilter && $tasksShownAllFor === $bookTypeFilter;
  $: filterName = typeFilterLabel($bookTypeFilter);
  $: groups = $shownTaskGroups;
  $: lastGroup = groups[groups.length - 1];
  $: counts = $taskCountsStore;
  $: days = $taskDays ? dayRangeText($taskDays.from, $taskDays.to, dayKey(Date.now())) : '';
  $: label = (g) => taskGroupLabel(g, { info: $tagInfo, aliases: $bookAliases });
  /** A project's name, only when its details have one. */
  $: nameOf = (g) => (g.kind === 'project' && g.id && $tagInfo[g.id]?.name) || '';

  const isTagGroup = (g) => (g.kind === 'project' || g.kind === 'person') && !!g.id;
  const openTag = (g) => openLibraryView({ kind: 'tag', tag: g.id });
  const openWords = (g) => (isPlaceholderProject(g.id) ? 'Assign a project' : g.kind === 'person' ? 'Open person' : 'Open project');

  $: shownWords = $taskStatesShown.map(stateLabel).join(' / ');
  $: emptyText = !$taskRows.length
    ? 'No tasks yet. Boxes you draw (▢) become tasks when a page is transcribed.'
    : !$visibleTaskRows.length
      ? `No tasks in ${filterName} notebooks.`
    : !$taskStatesShown.length
      ? 'Every status is turned off. Pick one above to see its tasks.'
      : `No ${shownWords} tasks.`;

  // Other groups or other days are another list: start it at the top.
  let listEl;
  $: toTop($taskGroupBy, $taskDays);
  function toTop() {
    if (listEl) listEl.scrollTo(0, 0);
  }

  onMount(() => {
    if ($dataFolderReady && $savedPages.length === 0 && !$isScanning) scanLocalPages();
    ensureTimelineLoaded();
  });
</script>

<div class="tv">
  <h2 class="sr">Tasks</h2>
  <div class="tv-head"><MarginPage>
    {#if $dataFolderReady}<TaskDateStrip />{/if}
    <div class="tools">
      <div class="controls">
        <TaskStateChips {counts} />
        <label class="find"><Icon name="search" size={16} />
          <input type="search" placeholder="Find tasks" aria-label="Find tasks"
            title="Finds words in the task, its notebook, page, tags and dates; person:tom and project:5444-006 find by tag"
            bind:value={$taskQuery} on:keydown={(e) => { if (e.key === 'Escape' && $taskQuery) { $taskQuery = ''; e.preventDefault(); } }} />
        </label>
        <label class="sel first">Group by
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
        <div class="notice" role="status">
          {hidden} {plural(hidden, 'task')} in other notebooks {hidden === 1 ? 'is' : 'are'} hidden by the {filterName} filter.
          <button type="button" on:click={showAllTaskNotebooks} title="Show tasks from every notebook; the {filterName} filter stays on elsewhere">Show all tasks</button>
        </div>
      {:else if $dataFolderReady && shownAll}
        <div class="notice">
          Showing tasks from every notebook.
          <button type="button" on:click={filterTaskNotebooks} title="Show only {filterName} notebooks' tasks again">{filterName} only</button>
        </div>
      {/if}
      <div class="go-row">
        {#if days}
          <button type="button" class="day-chip" aria-label="Written {days}: show every day" title="Show tasks written on any day"
            on:click={() => taskDays.set(null)}>Written {days}<Icon name="close" size={14} /></button>
        {/if}
        {#if $dataFolderReady}<TaskGroupNav row />{/if}
      </div>
    </div>
  </MarginPage></div>

  <div class="tv-list" bind:this={listEl}><MarginPage>
    {#if !$dataFolderReady}
      <div class="empty">Choose the folder your pages are saved in (Settings → Data Folder) to see their tasks.</div>
    {:else if $isScanning && !$taskRows.length}
      <div class="empty">Reading your notebooks…</div>
    {:else if !groups.length && days && $foundTaskRows.length}
      <div class="empty">No {shownWords} tasks{query.trim() ? ` matching “${query.trim()}”` : ''} written {days}.
        <TextButton tone="link" on:click={() => taskDays.set(null)}>Show every day</TextButton></div>
    {:else if !groups.length}
      <div class="empty">{query.trim() && byState.length ? `No ${shownWords} tasks match “${query.trim()}”.` : emptyText}</div>
    {:else}
      {#each groups as g (g.kind + ':' + g.id)}
        <section class="grp" id={taskGroupDomId(g)} aria-label={label(g)}>
          <MarginRow align="center">
            <span slot="margin" class="count">{g.rows.length}<span class="sr"> {plural(g.rows.length, 'task')}</span></span>
            <div class="gh">
              <h3>
                {#if isTagGroup(g)}<TagChip tag={g.id} size="heading" onOpen={() => openTag(g)} title="Open {label(g)}: its pages and tasks" />
                {:else}{label(g)}{/if}
              </h3>
              {#if nameOf(g)}<span class="name">{nameOf(g)}</span>{/if}
              <span class="states">{stateCountText(g.rows)}</span>
              {#if isTagGroup(g)}
                <span class="grow"></span>
                <TextButton tone="link" aria-label="{openWords(g)}: {label(g)}" on:click={() => openTag(g)}>{openWords(g)}</TextButton>
              {/if}
            </div>
          </MarginRow>
          {#each g.rows as row (row.key)}
            <TaskRow {row} ruled hideProject={g.kind === 'project'} hidePeople={g.kind === 'person'} />
          {/each}
        </section>
      {/each}
      {#if $taskGroupBy === 'project' && !lastGroup.id}
        <p class="note">No project number: the page has no project tag, or its numbers belong to other notes on the page. To file a task, click it, then choose Tag this block… in the ⋯ menu of the line it sits under.</p>
      {:else if $taskGroupBy === 'person' && !lastGroup.id}
        <p class="note">“{NO_PERSON}”: a task is a person’s when its page carries their Person tag and the task sits in a block that names them (or the page names them nowhere). A task in two people’s blocks is listed under both.</p>
      {/if}
    {/if}
  </MarginPage></div>
</div>

<style>
  .tv { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--page); }
  .tv-head { flex: none; border-bottom: 1px solid var(--rule); }
  .tv-list { flex: 1; min-height: 0; overflow-y: auto; scrollbar-gutter: stable; }
  .tv-list :global(.margin-page) { padding-bottom: 32px; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .grow { flex: 1; }

  /* Everything right of the red line starts on one edge, 24 px past it. */
  .tools { display: flex; flex-direction: column; gap: 4px; padding: 8px 24px 6px calc(var(--margin-col) + 24px); }
  .controls { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 16px; margin-left: -10px; }
  .sel.first { margin-left: auto; }
  /* Always there, so picking a day or a filter that leaves one group doesn't move the list. */
  .go-row { display: flex; align-items: flex-start; gap: 18px; min-height: 26px; }
  .find { display: flex; align-items: center; gap: 6px; flex: 1 1 130px; min-width: 130px; max-width: 220px; color: var(--text-soft); border-bottom: 1px solid var(--text-soft); }
  .find:focus-within { border-bottom-color: var(--link); box-shadow: 0 1px 0 var(--link); }
  .find input { flex: 1; min-width: 0; padding: 4px 0; border: none; background: none; color: var(--text); font-size: 13.5px; }
  .find input:focus { outline: none; }
  .day-chip {
    display: inline-flex; align-items: center; gap: 6px; flex: none; height: 26px; padding: 0 8px 0 10px; border: none; border-radius: var(--radius);
    background: var(--link); color: var(--paper); font-size: 12.5px; font-weight: 600; white-space: nowrap; cursor: pointer;
  }
  .day-chip:hover { background: var(--link-hover); }
  .sel { display: inline-flex; align-items: center; gap: 4px; font-size: 13.5px; white-space: nowrap; }
  .sel select { padding: 4px 2px; border: none; border-radius: var(--radius); background: none; color: var(--text); font-size: 13.5px; font-weight: 600; cursor: pointer; }
  .sel select:hover { background: var(--hover); }
  .notice { display: flex; align-items: center; gap: 10px; align-self: flex-start; padding: 4px 10px; border-radius: var(--radius); background: var(--attention-fill); color: var(--attention); font-size: 12.5px; }
  .notice button { padding: 0; border: none; background: none; color: var(--attention); font-size: 12.5px; font-weight: 600; text-decoration: underline; cursor: pointer; }

  .grp { padding-top: 18px; }
  .count { position: relative; font-family: var(--font-head); font-size: 23px; font-weight: 700; font-variant-numeric: lining-nums; }
  .gh { display: flex; align-items: center; gap: 4px 14px; flex-wrap: wrap; padding: 2px 18px 5px 0; }
  .gh h3 { min-width: 0; font-size: 21px; font-weight: 600; line-height: 36px; }
  .name { font-size: 15px; }
  .states { font-size: 13.5px; color: var(--text-soft); }
  .empty { padding: 48px 24px 48px calc(var(--margin-col) + 24px); color: var(--text-soft); font-size: 15px; }
  .note { max-width: 980px; padding: 14px 24px 0 calc(var(--margin-col) + 24px); font-size: 12.5px; color: var(--text-soft); }
</style>
