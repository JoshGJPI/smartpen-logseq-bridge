<!--
  FeedPartMarks.svelte: a Timeline page's tags and open tasks, in its sitting's heading row (earlier review G15 / T15).
  Reads the page's tags from `pageTags`. Projects lead, each by its number OR its name, never both (v5.1.0: View ▾'s
  Projects choice, stores/project-label.js; the other is in the tooltip); a chip opens that tag's page (openLibraryView, v4.0.3). "3 open" (TODO + WAITING, the page's) is a button that opens the tasks under
  the heading (FeedTasks, shown by FeedPart). Shows nothing for an untagged page with no open task.
-->
<script>
  import { pageTags, tagInfo } from '$stores/tags.js';
  import { openLibraryView } from '$stores/viewer.js';
  import { timelineProjectLabel } from '$stores/project-label.js';
  import { tagKey, tagLabel, tagTypeOf } from '$lib/tags.js';
  import { projectChipText } from '$lib/project-label.js';
  import TagChip from '../tags/TagChip.svelte';
  import TaskGlyph from '../tasks/TaskGlyph.svelte';
  import Icon from '../ui/Icon.svelte';

  export let book;
  export let pageId;
  /** lib/feed-tasks.js entryTasks(), and what opens and closes its list (`listId`, for aria-controls). */
  export let tasks = { open: 0, expanded: false };
  export let listId = '';
  export let onToggleTasks = () => {};

  const MAX_TAGS = 3;
  let expanded = false;

  // Projects first, otherwise the page's own order.
  function leadWithProjects(list, info) {
    const isProject = (t) => tagTypeOf(t, info) === 'project';
    return [...list.filter(isProject), ...list.filter((t) => !isProject(t))];
  }

  $: tags = leadWithProjects($pageTags[tagKey(book, pageId)] || [], $tagInfo);
  $: openTitle = (t) => {
    const p = projectChipText(t, $tagInfo, $timelineProjectLabel);
    return p ? `Open ${p.title}` : `Open ${tagLabel(t, $tagInfo)}'s page`;
  };
</script>

{#each expanded ? tags : tags.slice(0, MAX_TAGS) as t (t)}
  <span class="fpm-tag"><TagChip tag={t} projectLabel={$timelineProjectLabel} onOpen={() => openLibraryView({ kind: 'tag', tag: t })} title={openTitle(t)} /></span>
{/each}
{#if tags.length > MAX_TAGS}
  <button type="button" class="fpm-more" aria-expanded={expanded}
    title={expanded ? 'Show fewer tags' : 'Show all ' + tags.length + ' tags on this page'}
    on:click={() => (expanded = !expanded)}>{expanded ? 'Show less' : '+' + (tags.length - MAX_TAGS)}</button>
{/if}
{#if tasks.open || tasks.expanded}
  <button type="button" class="fpm-open" aria-expanded={tasks.expanded} aria-controls={tasks.expanded ? listId : null} on:click={onToggleTasks}
    title={tasks.expanded ? 'Hide the tasks' : 'Show the open tasks on this page (TODO and WAITING), to check them off here'}
    ><TaskGlyph state="todo" size={12} decorative /> {tasks.open || 'None'} open <Icon name={tasks.expanded ? 'down' : 'forward'} size={14} /></button>
{/if}

<style>
  .fpm-tag { display: inline-flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; }
  .fpm-more { font: inherit; font-size: 12.5px; color: var(--link); background: none; border: none; border-radius: var(--radius); padding: 0 2px; cursor: pointer; }
  .fpm-more:hover { text-decoration: underline; }
  .fpm-open {
    display: inline-flex; align-items: center; gap: 5px; margin: 0 -5px; padding: 3px 5px; border: none; border-radius: var(--radius);
    background: none; font: inherit; font-size: 13px; color: var(--text); white-space: nowrap; cursor: pointer;
  }
  .fpm-open:hover { background: var(--hover); }
</style>
