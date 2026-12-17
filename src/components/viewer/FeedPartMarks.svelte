<!--
  FeedPartMarks.svelte: a Timeline page's tags and open tasks, in its sitting's heading row (earlier review G15 / T15).
  Reads the page's tags from `pageTags` and its open count (TODO + WAITING) from the scan record's task summary, so it
  reads no page. The project number leads, with the project's name beside it; a chip opens that tag's page
  (openLibraryView, v4.0.3). Shows nothing for an untagged page with no open task.
-->
<script>
  import { pageTags, tagInfo } from '$stores/tags.js';
  import { savedPages } from '$stores/saved-pages.js';
  import { openLibraryView } from '$stores/viewer.js';
  import { tagKey, tagLabel, tagTypeOf, infoOf } from '$lib/tags.js';
  import { recordOpenTasks } from '$lib/tasks.js';
  import TagChip from '../tags/TagChip.svelte';
  import TaskGlyph from '../tasks/TaskGlyph.svelte';

  export let book;
  export let pageId;

  const MAX_TAGS = 3;
  let expanded = false;

  // Projects first, otherwise the page's own order.
  function leadWithProjects(list, info) {
    const isProject = (t) => tagTypeOf(t, info) === 'project';
    return [...list.filter(isProject), ...list.filter((t) => !isProject(t))];
  }

  $: tags = leadWithProjects($pageTags[tagKey(book, pageId)] || [], $tagInfo);
  $: record = $savedPages.find((r) => String(r.book) === String(book) && String(r.pageId ?? r.page) === String(pageId));
  $: open = recordOpenTasks(record);
  $: nameOf = (t) => (infoOf($tagInfo, t) || {}).name || '';
</script>

{#each expanded ? tags : tags.slice(0, MAX_TAGS) as t (t)}
  <span class="fpm-tag"><TagChip tag={t} onOpen={() => openLibraryView({ kind: 'tag', tag: t })} title="Open {tagLabel(t, $tagInfo)}'s page" />{#if nameOf(t)}<span class="fpm-name">{nameOf(t)}</span>{/if}</span>
{/each}
{#if tags.length > MAX_TAGS}
  <button type="button" class="fpm-more" aria-expanded={expanded}
    title={expanded ? 'Show fewer tags' : 'Show all ' + tags.length + ' tags on this page'}
    on:click={() => (expanded = !expanded)}>{expanded ? 'Show less' : '+' + (tags.length - MAX_TAGS)}</button>
{/if}
{#if open}
  <span class="fpm-open" title="Open tasks on this page (TODO and WAITING)"><TaskGlyph state="todo" size={12} decorative /> {open} open</span>
{/if}

<style>
  .fpm-tag { display: inline-flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; }
  .fpm-name { min-width: 0; font-size: 13px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fpm-more { font: inherit; font-size: 12.5px; color: var(--link); background: none; border: none; border-radius: var(--radius); padding: 0 2px; cursor: pointer; }
  .fpm-more:hover { text-decoration: underline; }
  .fpm-open { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; color: var(--text-soft); white-space: nowrap; }
</style>
