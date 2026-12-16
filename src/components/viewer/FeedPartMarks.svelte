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
    font: inherit; font-size: 12px; color: var(--text-soft); background: none; border: 1px solid transparent;
    border-radius: 0; padding: 0 5px; line-height: 16px; cursor: pointer;
  }
  .fpm-more:hover { background: var(--hover); border-color: var(--rule); }
  .fpm-open {
    font-size: 12px; color: var(--attention); background: var(--attention-fill); border: 1px solid color-mix(in srgb, var(--attention) 35%, transparent);
    border-radius: 0; padding: 0 6px; line-height: 16px; white-space: nowrap;
  }
</style>
