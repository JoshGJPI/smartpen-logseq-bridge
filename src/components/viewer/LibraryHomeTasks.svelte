<!--
  LibraryHomeTasks.svelte: the Library home's way into Tasks (Field Book slice 6, in place of tasks/TasksCard, v3.4.0):
  how many tasks are in each state, and the three open ones written last as the Tasks view's own ruled rows
  (tasks/TaskRow `ruled`), the box left of the red line. So a task can be ticked and its page opened from here, through
  the same one write path. The heading and "All tasks" open Library › Tasks. Shown once the library has any task; counts only the
  notebooks the type filter keeps (stores/tasks.js visibleTaskRows). Nothing here reads a page.
-->
<script>
  import { openLibraryView } from '$stores';
  import { visibleTaskRows, taskCountsStore } from '$stores/tasks.js';
  import { latestTaskRows } from '$lib/tasks.js';
  import { plural } from '$lib/plural.js';
  import TaskGlyph from '../tasks/TaskGlyph.svelte';
  import TaskRow from '../tasks/TaskRow.svelte';
  import TextButton from '../ui/TextButton.svelte';

  $: c = $taskCountsStore;
  // Each with its own project's number only (a page can carry several), so a row stays one line.
  $: latest = latestTaskRows($visibleTaskRows, 'open', 3).map((r) => ({ ...r, projects: r.project ? [r.project] : [] }));
  $: states = [
    { id: 'todo', label: 'TODO', n: c.open },
    { id: 'waiting', label: 'WAITING', n: c.waiting },
    { id: 'done', label: 'DONE', n: c.done },
    { id: 'cancelled', label: 'CANCELLED', n: c.cancelled }
  ].filter((s) => s.n || s.id === 'todo' || s.id === 'done');

  const open = () => openLibraryView({ kind: 'tasks' });
</script>

{#if c.all}
  <section aria-labelledby="lh-tasks-h">
    <div class="head">
      <h2 id="lh-tasks-h"><button type="button" on:click={open} title="Open Tasks">Tasks</button></h2>
      {#each states as s (s.id)}
        <span class="n"><TaskGlyph state={s.id} size={13} decorative /><b>{s.n}</b> {s.label}</span>
      {/each}
      <span class="grow"></span>
      <TextButton tone="link" on:click={open} title="Open Tasks">All {c.all} {plural(c.all, 'task')}</TextButton>
    </div>
    {#each latest as row (row.key)}<TaskRow {row} ruled hidePeople />{/each}
  </section>
{/if}

<style>
  section { container: task-rows / inline-size; }
  .head {
    display: flex; align-items: center; flex-wrap: wrap; gap: 2px 14px; margin-left: calc(var(--margin-col) + 3px);
    padding: 12px 18px 4px 21px; border-bottom: 1px solid var(--rule);
  }
  h2 { font-size: 18px; font-weight: 600; line-height: 26px; }
  h2 button { padding: 0; border: none; background: none; color: inherit; font: inherit; cursor: pointer; }
  h2 button:hover { text-decoration: underline; text-underline-offset: 4px; }
  .n { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; color: var(--text-soft); }
  .n b { color: var(--text); font-variant-numeric: tabular-nums; }
  .grow { flex: 1; }
</style>
