<!--
  TagTasksPanel.svelte — a tag's tasks, beside its pages in the Library (v3.12.0). Since v3.31.0
  (V4-12) ONE panel for every tag type, with one rule: tasks inside the tag's blocks on the pages that
  carry it (lib/tasks.js tagTaskRows, the same block scope as the Blocks list below), plus, for a
  project, the rows the Tasks view groups under it (its project hint). A person's WAITING tasks that
  name them on other pages are listed apart (they were the Person page's "Open items" before).

  The state chips are the Tasks view's (TaskStateChips, one shared choice; TODO + WAITING at first).
  Copy agenda copies the open ones (TODO, WAITING) as indented markdown, grouped under their project,
  to the clipboard only. Rows are the same TaskRow: tick, ⋯ menu and the page link, so task state
  still has one write path (stores/tasks.js changeTask). Built from the scan, never from a page read.
  Only tasks in notebooks the type filter keeps (v4.7.1).
-->
<script>
  import { log, savedPages } from '$stores';
  import { taskRows, taskStatesShown } from '$stores/tasks.js';
  import { pageTags, tagInfo, tagBlocks } from '$stores/tags.js';
  import { scopeLines } from '$stores/tag-scope.js';
  import { tagTaskRows, rowsInStates, taskCounts, agendaMarkdown } from '$lib/tasks.js';
  import { tagLabel, tagTypeOf } from '$lib/tags.js';
  import { copyMarkdown } from '$lib/clipboard.js';
  import TaskRow from '../tasks/TaskRow.svelte';
  import FoldHeading from './FoldHeading.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import { bookTypes, bookTypeFilter } from '$stores/book-types.js';
  import { inTypeFilter } from '$lib/book-types.js';
  import TaskStateChips from '../tasks/TaskStateChips.svelte';

  export let tag;

  $: picked = tagTaskRows(inTypeFilter($taskRows, $bookTypeFilter, $bookTypes), tag, {
    records: $savedPages, pageTags: $pageTags, info: $tagInfo, blocks: $tagBlocks, scopeLines: $scopeLines
  });
  $: all = picked.rows;
  $: named = picked.named;
  $: counts = taskCounts(all);
  $: shown = rowsInStates(all, $taskStatesShown);
  $: project = tagTypeOf(tag, $tagInfo) === 'project';
  $: person = tagTypeOf(tag, $tagInfo) === 'person';
  $: name = tagLabel(tag, $tagInfo);
  $: open = [...all, ...named].filter((r) => r.state === 'todo' || r.state === 'waiting');

  function copy() {
    copyMarkdown(agendaMarkdown(open), `the open tasks for ${name}`, log);
  }
</script>

{#if all.length || named.length}
  <aside class="tt" aria-label="Tasks for {name}">
    <FoldHeading label="Tasks" count={String(all.length)}>
      <TextButton tone="link" disabled={!open.length} on:click={copy}
        title="Copy the open tasks (TODO, WAITING) as a markdown list, grouped by project, for a meeting or a LogSeq page">Copy agenda</TextButton>
    </FoldHeading>
    <div class="chips"><TaskStateChips {counts} compact /></div>
    {#if shown.length}
      <div class="rows">
        {#each shown as row (row.key)}
          <TaskRow {row} hideProject={project} hidePeople={person} />
        {/each}
      </div>
    {:else if all.length}
      <p class="empty">
        {$taskStatesShown.length ? `No tasks in ${name}’s blocks in the states shown.` : 'Every status is turned off.'}
      </p>
    {/if}
    {#if named.length}
      <h4>WAITING that name {name} <span class="n">{named.length}</span></h4>
      <div class="rows">
        {#each named as row (row.key)}
          <TaskRow {row} />
        {/each}
      </div>
    {/if}
  </aside>
{/if}

<style>
  .tt { flex: 1 1 350px; max-width: 480px; min-width: 0; }
  .chips { margin-left: -8px; padding: 5px 0; }
  h4 { padding: 12px 0 4px; border-bottom: 1px solid var(--rule); font-size: 13.5px; font-weight: 600; }
  .n { color: var(--text-soft); font-weight: 400; }
  .rows { border-top: 1px solid var(--rule); }
  .rows :global(.row) { padding-left: 2px; padding-right: 2px; border-top: none; border-bottom: 1px solid var(--rule); }
  h4 + .rows { border-top: none; }
  .empty { padding: 14px 0; border-top: 1px solid var(--rule); color: var(--text-soft); font-size: 13px; }
</style>
