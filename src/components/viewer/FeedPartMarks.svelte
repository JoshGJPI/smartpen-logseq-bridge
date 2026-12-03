<!--
  FeedPartMarks.svelte — a Timeline card page's tags and open tasks (deferred past Wave 3, earlier
  review G15 / T15). Reads the page's tags from `pageTags` and its open count (TODO + WAITING) from
  the scan record's task summary, so it reads no page. A tag pill opens that tag's page (openLibraryView, v4.0.3). Shows nothing for an untagged page with no
  open task.
-->
<script>
  import { pageTags, tagInfo } from '$stores/tags.js';
  import { savedPages } from '$stores/saved-pages.js';
  import { openLibraryView } from '$stores/viewer.js';
  import { tagKey, tagLabel } from '$lib/tags.js';
  import { recordOpenTasks } from '$lib/tasks.js';
  import TagChip from '../tags/TagChip.svelte';

  export let book;
  export let pageId;

  const MAX_TAGS = 3;
  let expanded = false;

  $: tags = $pageTags[tagKey(book, pageId)] || [];
  $: record = $savedPages.find((r) => String(r.book) === String(book) && String(r.pageId ?? r.page) === String(pageId));
  $: open = recordOpenTasks(record);
</script>

{#if tags.length || open}
  <div class="fpm">
    {#each expanded ? tags : tags.slice(0, MAX_TAGS) as t (t)}<TagChip tag={t} onOpen={() => openLibraryView({ kind: 'tag', tag: t })} title="Open {tagLabel(t, $tagInfo)}'s page" />{/each}
    {#if tags.length > MAX_TAGS}
      <button type="button" class="fpm-more" aria-expanded={expanded}
        title={expanded ? 'Show fewer tags' : 'Show all ' + tags.length + ' tags on this page'}
        on:click|stopPropagation={() => (expanded = !expanded)}>{expanded ? 'Show less' : '+' + (tags.length - MAX_TAGS)}</button>
    {/if}
    {#if open}
      <span class="fpm-open" title="Open tasks on this page (TODO and WAITING)">☐ {open} open</span>
    {/if}
  </div>
{/if}

<style>
  .fpm { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 3px; }
  .fpm-more {
    font: inherit; font-size: 11px; color: #62626e; background: none; border: 1px solid transparent;
    border-radius: 9px; padding: 0 5px; line-height: 16px; cursor: pointer;
  }
  .fpm-more:hover { background: #f0f0f4; border-color: #d8d8e0; }
  .fpm-open {
    font-size: 11px; color: #8a5a00; background: #fff6e0; border: 1px solid #f0d9a8;
    border-radius: 9px; padding: 0 6px; line-height: 16px; white-space: nowrap;
  }
</style>
