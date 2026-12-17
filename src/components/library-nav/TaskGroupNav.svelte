<!--
  TaskGroupNav.svelte — jump to one of the groups the Tasks view is showing (v3.14.0): project, person, day written or
  notebook, as Group by says, each with its task count; a click scrolls the view to that group. Reads the same store as
  the view (shownTaskGroups), so the chips, the find box and the strip change both.

  Field Book: `row` is the short line under the Tasks view's controls, one line until "All 23" opens it. Without it, the
  list in the left panel.
-->
<script>
  import { bookAliases } from '$stores';
  import { tagInfo } from '$stores/tags.js';
  import { shownTaskGroups, taskGroupBy } from '$stores/tasks.js';
  import { taskGroupDomId, TASK_GROUPS } from '$lib/tasks.js';
  import { isProjectLike } from '$lib/tags.js';
  import { taskGroupLabel } from '../tasks/task-group-label.js';

  export let row = false;

  let all = false;
  let boxH = 0;
  let listH = 0;

  $: groups = $shownTaskGroups;
  $: heading = (TASK_GROUPS.find((g) => g.id === $taskGroupBy) || TASK_GROUPS[0]).label;
  $: label = (g) => taskGroupLabel(g, { info: $tagInfo, aliases: $bookAliases, short: true });
  $: cut = listH > boxH + 2;

  function jump(g) {
    document.getElementById(taskGroupDomId(g))?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
</script>

{#if row}
  {#if groups.length > 1}
    <nav class="jump" aria-label="Go to a group">
      <div class="box" class:all bind:clientHeight={boxH}>
        <div class="list" bind:clientHeight={listH}>
          {#each groups as g (g.kind + ':' + g.id)}
            <button type="button" class="go" on:click={() => jump(g)} title="Scroll to {label(g)}"
              ><span class:num={g.kind === 'project' && isProjectLike(g.id)}>{label(g)}</span><span class="n">{g.rows.length}</span></button>
          {/each}
        </div>
      </div>
      {#if all || cut}
        <button type="button" class="go more" aria-expanded={all} on:click={() => (all = !all)}>{all ? 'One line' : `All ${groups.length}`}</button>
      {/if}
    </nav>
  {/if}
{:else}
  <div class="tgn">
    <p class="h">By {heading.toLowerCase()} · tasks shown</p>
    {#each groups as g (g.kind + ':' + g.id)}
      <button type="button" class="row" class:none={!g.id} on:click={() => jump(g)} title="Scroll to {label(g)}">
        <span class="name" class:mono={g.kind === 'project' && g.id}>{label(g)}</span>
        <span class="n">{g.rows.length}</span>
      </button>
    {:else}
      <p class="note">No tasks in the states shown.</p>
    {/each}
  </div>
{/if}

<style>
  .jump { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
  .box { flex: 0 1 auto; min-width: 0; height: 26px; overflow: hidden; }
  .box.all { height: auto; max-height: 30vh; overflow-y: auto; }
  .list { display: flex; flex-wrap: wrap; gap: 0 18px; }
  .go {
    display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0; border: none; background: none;
    color: var(--link); font-size: 13px; white-space: nowrap; cursor: pointer;
  }
  .go:hover { text-decoration: underline; }
  .go:focus-visible { outline-offset: -2px; }
  .go .num { font-family: var(--font-mono); font-weight: 600; padding-top: 2px; }
  .go.more { flex: none; }

  .tgn { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; }
  .h { margin: 0 0 6px; font-size: 12px; color: var(--text-soft); }
  .row {
    display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px; border: none; border-bottom: 1px solid var(--rule);
    background: none; color: var(--text); font-size: 13.5px; text-align: left; cursor: pointer;
  }
  .row:hover { background: var(--hover); }
  .row:focus-visible { outline: 2px solid var(--link); outline-offset: -2px; }
  .row.none .name { color: var(--text-soft); font-style: italic; }
  .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mono { font-family: var(--font-mono); font-size: 13px; }
  .n { font-size: 12px; color: var(--text-soft); font-variant-numeric: tabular-nums; }
  .note { margin: 0; font-size: 13.5px; color: var(--text-soft); }
</style>
