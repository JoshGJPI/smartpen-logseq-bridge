<!--
  TasksCard.svelte — the Library home's way into Tasks (v3.4.0): counts by
  state and the three most recently written open tasks. Shown once the
  library has any task. Opens Library › Tasks. Counts only the notebooks
  the type filter keeps (v4.13.0, stores/tasks.js visibleTaskRows).
-->
<script>
  import { openLibraryView } from '$stores';
  import { visibleTaskRows, taskCountsStore } from '$stores/tasks.js';
  import { latestTaskRows } from '$lib/tasks.js';
  import { plural } from '$lib/plural.js';
  import TaskGlyph from './TaskGlyph.svelte';

  $: c = $taskCountsStore;
  $: latest = latestTaskRows($visibleTaskRows, 'open', 3);

  const open = () => openLibraryView({ kind: 'tasks' });
</script>

{#if c.all}
  <button type="button" class="tc" on:click={open} title="Open Tasks">
    <span class="tc-head">
      <span class="tc-title">Tasks</span>
      <span class="tc-n"><TaskGlyph state="todo" size={12} decorative /><b>{c.open}</b> TODO</span>
      {#if c.waiting}<span class="tc-n wait"><TaskGlyph state="waiting" size={12} decorative /><b>{c.waiting}</b> WAITING</span>{/if}
      <span class="tc-n done"><TaskGlyph state="done" size={12} decorative /><b>{c.done}</b> DONE</span>
      {#if c.cancelled}<span class="tc-n cancel"><TaskGlyph state="cancelled" size={12} decorative /><b>{c.cancelled}</b> CANCELLED</span>{/if}
      <span class="grow"></span>
      <span class="tc-go">View all {c.all} {plural(c.all, 'task')} →</span>
    </span>
    {#if latest.length}
      <span class="tc-list">
        {#each latest as r (r.key)}
          <span class="tc-item"><TaskGlyph state={r.state} size={13} decorative /><span class="tc-text">{r.text}</span></span>
        {/each}
      </span>
    {/if}
  </button>
{/if}

<style>
  .tc {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
    max-width: 980px;
    margin: 0 0 20px;
    padding: 10px 14px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    text-align: left;
    font: inherit;
    cursor: pointer;
  }
  .tc:hover { border-color: var(--link); }
  .tc-head { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
  .tc-title { font-size: 13px; font-weight: 600; color: var(--text); }
  .tc-n { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--text-soft); }
  .tc-n b { color: var(--attention); font-weight: 700; }
  .tc-n.wait b { color: var(--waiting); }
  .tc-n.done b { color: var(--success); }
  .tc-n.cancel b { color: var(--text-soft); }
  .grow { flex: 1; }
  .tc-go { font-size: 12px; color: var(--link); }
  .tc-list { display: flex; flex-direction: column; gap: 3px; }
  .tc-item { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--text); min-width: 0; }
  .tc-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
