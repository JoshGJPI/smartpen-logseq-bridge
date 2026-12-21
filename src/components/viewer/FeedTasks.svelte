<!--
  FeedTasks.svelte: a Timeline entry's open tasks, under its heading once its "3 open" is clicked (Field Book slice 7).
  The rows are TaskRow's, so the box, the ⋯ menu and Undo are the Tasks view's; a tick stays here and the row stays too,
  struck through, until the list is closed (lib/feed-tasks.js).
-->
<script>
  import { viewerDirtyPages } from '$stores';
  import { openTaskLine } from '$stores/tasks.js';
  import { TASK_DRAFT_LOCK } from '$lib/tasks.js';
  import TaskRow from '../tasks/TaskRow.svelte';
  import { timelineProjectLabel } from '$stores/project-label.js';

  export let id;
  export let book;
  export let pageId;
  /** entryTasks().rows */
  export let rows = [];
  /** (row) => void: open the task's page at its line */
  export let onOpen = openTaskLine;
</script>

<div class="ft" {id} role="group" aria-label="Open tasks on this page">
  {#if $viewerDirtyPages.has(`${book}:${pageId}`)}<p>{TASK_DRAFT_LOCK}</p>{/if}
  {#each rows as row (row.key)}<TaskRow {row} entry projectLabel={$timelineProjectLabel} onOpenPage={onOpen} />{:else}<p>No tasks left here.</p>{/each}
</div>

<style>
  /* One grid for all the rows (TaskRow's .entry is a subgrid), so the text starts at one place after the numbers. */
  .ft {
    display: grid; grid-template-columns: auto auto minmax(0, 1fr) auto; margin: 0 0 14px;
    border-top: 1px solid var(--rule);
  }
  p { grid-column: 1 / -1; margin: 0; padding: 7px 0; font-size: 13px; color: var(--text-soft); }
</style>
