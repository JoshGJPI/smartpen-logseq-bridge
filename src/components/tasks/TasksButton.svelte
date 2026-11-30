<!--
  TasksButton.svelte: Tasks in the header's destination switch (v4.0.0, V4-23; was an action pill
  beside Print), with the open-task count. Opens Library › Tasks (openLibraryView, which asks first
  when that would drop an unsaved transcript draft). App places it last in the switch and styles the
  switch; this is lit (`here`) while the Tasks view is on screen.
-->
<script>
  import { openLibraryView, libraryView, destination, viewerSelection } from '$stores';
  import { openTaskCount, taskCountsStore } from '$stores/tasks.js';
  import { openTasksTitle } from '$lib/tasks.js';

  $: here = $destination === 'library' && !$viewerSelection && $libraryView && $libraryView.kind === 'tasks';
  // "15 open: 12 TODO · 3 WAITING" (V4-12): the badge counts both.
  $: title = openTasksTitle($taskCountsStore);
</script>

<button type="button" class="tasks-btn" class:here aria-pressed={here} {title} on:click={() => openLibraryView({ kind: 'tasks' })}>
  Tasks
  {#if $openTaskCount}<span class="badge">{$openTaskCount}</span>{/if}
</button>

<style>
  /* Matches App's .view-switch-btn: a destination, not an action. */
  .tasks-btn {
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 14px; border: none; border-radius: 6px;
    background: transparent; color: var(--text-secondary); font-size: 0.85rem; font-weight: 500;
    white-space: nowrap; cursor: pointer; transition: all 0.15s;
  }
  .tasks-btn:hover { color: var(--text-primary); }
  .tasks-btn.here { background: var(--selected-bg); color: white; box-shadow: inset 0 -2px 0 var(--selected-line); }
  .badge {
    min-width: 18px; padding: 0 6px; border-radius: 99px; background: #b45309; color: #fff;
    font-size: 11px; font-weight: 700; text-align: center; line-height: 17px;
  }
</style>
