<!--
  TaskStateChips.svelte — the TODO / WAITING / DONE / CANCELLED chips (v3.12.0; labelled with the
  markers since v3.31.0, V4-12): each chip shows or hides its tasks on its own, so TODO and WAITING can be read
  together. One choice (`taskStatesShown`), shared by the Tasks view and a tag's
  page. `counts` is the taskCounts() of the rows in view.

  v3.14.0: the All chip is gone (it toggled back to the default when everything
  was on, which was hard to predict). A Reset link appears only while the choice
  differs from TODO + WAITING ("Open only", v3.31.0), and a state with no tasks is dimmed (kept in
  place, so the chips don't shift as counts change). Each chip leads with its
  state's glyph (TaskGlyph, the one icon set, v4.0.0).
-->
<script>
  import { taskStatesShown, toggleTaskState, resetTaskStates } from '$stores/tasks.js';
  import { TASK_STATE_CHIPS, isDefaultShown } from '$lib/tasks.js';
  import TaskGlyph from './TaskGlyph.svelte';

  /** `{ open, waiting, done, cancelled, all }` */
  export let counts;
  /** Smaller chips (the tag page's panel). */
  export let compact = false;

  $: shown = new Set($taskStatesShown);
  $: changed = !isDefaultShown($taskStatesShown);
</script>

<div class="chips" class:compact role="group" aria-label="Show tasks that are">
  {#each TASK_STATE_CHIPS as c (c.id)}
    <button type="button" class="ch {c.id}" class:on={shown.has(c.state)} class:zero={!counts[c.id]} aria-pressed={shown.has(c.state)}
      title="{shown.has(c.state) ? 'Hide' : 'Show'} {c.label} tasks"
      on:click={() => toggleTaskState(c.state)}><TaskGlyph state={c.state} size={12} decorative /> {c.label} <span class="c">{counts[c.id]}</span></button>
  {/each}
  {#if changed}
    <button type="button" class="reset" title="Show the open tasks only: TODO and WAITING" on:click={resetTaskStates}>Open only</button>
  {/if}
</div>

<style>
  .chips { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
  .ch {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 11px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text-soft);
    font-size: 12px;
    cursor: pointer;
  }
  .compact .ch { padding: 2px 8px; font-size: 12px; }
  .ch:hover { border-color: var(--rule); color: var(--text); }
  .ch.on { background: var(--select); border-color: var(--link); color: var(--link); font-weight: 600; }
  .ch.waiting.on { background: var(--waiting-fill); border-color: var(--waiting); color: var(--waiting); }
  .ch.done.on { background: var(--success-fill); border-color: var(--success); color: var(--success); }
  .ch.cancelled.on { background: var(--hover); border-color: var(--rule); color: var(--text-soft); }
  .ch.zero:not(.on) { border-color: var(--rule-soft); background: none; }
  .c { font-variant-numeric: tabular-nums; color: var(--text-soft); font-weight: 400; }
  .reset { padding: 2px 4px; border: none; background: none; color: var(--link); font-size: 12px; cursor: pointer; text-decoration: underline; }
  .compact .reset { font-size: 12px; }
</style>
