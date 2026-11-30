<!--
  DestinationSwitch.svelte: the header's "where" switch (v4.0.0, V4-23; was inline in App.svelte):
  Library · Timeline · Editor · Tasks N. Every route goes through navigateTo (stores/viewer.js), which
  asks before dropping unsaved transcript edits. Clicking Library while in the Library goes home
  (`onHome`, App's BookViewer). Tasks (TasksButton) is a destination like the others rather than an
  action pill; while it shows, Library isn't the one lit. Ctrl 1 / 2 / 3 (App.svelte) match the order.
-->
<script>
  import { destination, navigateTo, libraryView, viewerSelection } from '$stores';
  import { DESTINATIONS, DESTINATION_LABELS } from '$lib/navigation.js';
  import TasksButton from '../tasks/TasksButton.svelte';

  /** Library home (App passes BookViewer's goHome). */
  export let onHome = () => {};

  $: tasksHere = $destination === 'library' && !$viewerSelection && $libraryView?.kind === 'tasks';
</script>

<div class="view-switch" role="group" aria-label="Destination">
  {#each DESTINATIONS as dest, i (dest)}
    {@const on = $destination === dest && !(dest === 'library' && tasksHere)}
    {@const home = dest === 'library' && $destination === 'library'}
    <button
      class="view-switch-btn"
      class:active={on}
      aria-pressed={on}
      on:click={() => (home ? onHome() : navigateTo(dest))}
      title={home ? 'Library home (Ctrl 1)' : `${DESTINATION_LABELS[dest]} (Ctrl ${i + 1})`}
    >{DESTINATION_LABELS[dest]}</button>
  {/each}
  <TasksButton />
</div>

<style>
  .view-switch {
    display: inline-flex; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px;
    padding: 3px; gap: 2px;
  }
  .view-switch-btn {
    padding: 4px 14px; border: none; border-radius: 6px; background: transparent; color: var(--text-secondary);
    font-size: 0.85rem; font-weight: 500; cursor: pointer; transition: all 0.15s;
  }
  .view-switch-btn:hover { color: var(--text-primary); }
  .view-switch-btn.active { background: var(--selected-bg); color: white; box-shadow: inset 0 -2px 0 var(--selected-line); }
</style>
