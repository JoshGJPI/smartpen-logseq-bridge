<!--
  TagPages.svelte — the pages under one tag, or the Untagged pages, across
  every notebook (v3.1.0 page tags; mockup 5): what a tag card, the Untagged
  card and a Tags search result open. The same PageGrid as a notebook's pages,
  with each label naming its notebook. Records come from the scan and the
  tag index (stores), never from reading a page.

  Sort (v3.11.0): Page order (notebook, then page; the default) or Last written
  (each page's latest stroke, newest first), kept per viewer (tagPageSort). It
  orders the grid only: the reader still turns through in notebook order.

  Tasks (v3.12.0): a tag's page lists its tasks to the right of the grid
  (TagTasksPanel, with the Tasks view's state chips); below it when narrow.

  People and projects (v3.23.0, docs/TRANSCRIPT-STRUCTURE-SPEC.md D.2): every
  tag's page shows the one Tasks panel, picked by block scope (v3.31.0, V4-12;
  a Person page's Open items folded into it); a tag's page lists its Blocks
  (TagBlocksList) under the grid; a Person's page ends with the pages that name
  them without the tag (MentionedPages, Tag page by click only). Print… prints
  the tag's pages through the usual Print dialog (stores/print.js).

  Sketches (v3.24.0): a tag's page shows a Sketches strip (TagSketches).

  PRELIMINARY (v4.6.0, docs/PRELIMINARY-TAG-PLAN.html): the placeholder project's page shows
  To assign (PreliminaryAssignList, a project box per block) in place of Blocks.

  Details (v4.7.0): under the heading, the tag's Manage tags details (name,
  aliases, client, …) with Edit details… in place (TagPageDetails); Merge into…
  beside Print… (TagMergeButton, the same merge as Manage tags, then the merged-into tag's page).

  Notebook type filter (v4.7.1): with a type filter on (Work only, …) every list on
  the page (Tasks, Blocks, Sketches, Mentioned, Pages) leaves out the other
  notebooks' pages, as the Library home does; the summary says how many are hidden.

  Order (v4.0.0, V4-26), the same for every tag type: Tasks and Blocks side by side
  (what a tag's page is for: a person's page reads like a standing meeting), then
  three folding groups, Sketches, Mentioned, not tagged (people) and Pages. Which
  groups are shut is remembered per tag type (stores/tags.js tagPageGroups,
  lib/tag-page-groups.js). The Untagged view is its pages only.
-->
<script>
  import { onMount } from 'svelte';
  import { savedPages, searchRecords, libraryPageDates, ensureTimelineLoaded, tagPageSort, setTagPageSort } from '$stores';
  import { pageTags, tagIndex, tagInfo, tagPageGroups, toggleTagPageGroupFor } from '$stores/tags.js';
  import { tagPageGroupOpen } from '$lib/tag-page-groups.js';
  import { recordsForKeys, untaggedRecords, tagTypeOf, projectKind, sortTagPageTiles, TAG_PAGE_SORT_ORDERS, isPlaceholderProject } from '$lib/tags.js';
  import { openPrintDialog } from '$stores/print.js';
  import { bookTypes, bookTypeFilter, setBookTypeFilter } from '$stores/book-types.js';
  import { inTypeFilter, typeFilterLabel } from '$lib/book-types.js';

  const TYPE_HEADINGS = { person: 'Person', topic: 'Topic' };
  import { pageTiles } from '$lib/library-home.js';
  import { plural } from '$lib/plural.js';
  import TagChip from './TagChip.svelte';
  import PageGrid from './PageGrid.svelte';
  import TagTasksPanel from './TagTasksPanel.svelte';
  import TagBlocksList from './TagBlocksList.svelte';
  import PreliminaryAssignList from './PreliminaryAssignList.svelte';
  import MentionedPages from './MentionedPages.svelte';
  import TagSketches from './TagSketches.svelte';
  import FoldHeading from './FoldHeading.svelte';
  import TagPageDetails from './TagPageDetails.svelte';
  import TagMergeButton from './TagMergeButton.svelte';

  /** `{ kind: 'tag', tag }` or `{ kind: 'untagged' }` */
  export let view;
  /** (record) => void */
  export let onOpen = () => {};

  $: allRecords = view.kind === 'tag'
    ? recordsForKeys($tagIndex.get(view.tag) || [], $searchRecords)
    : untaggedRecords($savedPages, $pageTags);
  // The type filter (Work only, …) leaves the other notebooks' pages out of every list here.
  $: records = inTypeFilter(allRecords, $bookTypeFilter, $bookTypes);
  $: hidden = allRecords.length - records.length;
  $: tiles = sortTagPageTiles(pageTiles(records, null, $libraryPageDates), $tagPageSort);
  $: notebooks = new Set(records.map((r) => String(r.book))).size;
  $: type = view.kind === 'tag' ? tagTypeOf(view.tag, $tagInfo) : null;

  // Folding groups: remembered per tag type; the Untagged view has none.
  $: isOpen = (group) => tagPageGroupOpen($tagPageGroups, type, group);
  $: toggler = (group) => (type ? () => toggleTagPageGroupFor(type, group) : null);

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));
  function print() {
    openPrintDialog(records.map((r) => ({ book: String(r.book), pageId: idOf(r) })));
  }

  onMount(ensureTimelineLoaded);
</script>

<div class="tp">
  <div class="tp-head">
    {#if view.kind === 'tag'}
      <h2>{projectKind(view.tag) === 'job' ? 'Job' : projectKind(view.tag) === 'proposal' ? 'Proposal' : isPlaceholderProject(view.tag) ? 'Preliminary' : TYPE_HEADINGS[tagTypeOf(view.tag, $tagInfo)]}</h2>
      <TagChip tag={view.tag} />
    {:else}
      <h2>Untagged pages</h2>
    {/if}
    <span class="tp-sum">{records.length} {plural(records.length, 'page')} · {notebooks} {plural(notebooks, 'notebook')}</span>
    {#if $bookTypeFilter}
      <span class="tp-filter" title="The notebook type filter leaves other notebooks' pages out of this page">
        {typeFilterLabel($bookTypeFilter)} notebooks only{#if hidden} · {hidden} {plural(hidden, 'page')} hidden{/if}
        <button type="button" on:click={() => setBookTypeFilter(null)} title="Show every notebook type">Show all</button>
      </span>
    {/if}
    {#if view.kind === 'tag'}
      <span class="tp-acts">
        <TagMergeButton tag={view.tag} />
        {#if records.length}
          <button type="button" class="tp-print" on:click={print} title="Print this tag's pages to PDF">Print…</button>
        {/if}
      </span>
    {/if}
    {#if records.length > 1}
      <div class="tp-sort" role="group" aria-label="Sort pages">
        {#each TAG_PAGE_SORT_ORDERS as o (o.id)}
          <button type="button" class:on={$tagPageSort === o.id} aria-pressed={$tagPageSort === o.id}
            title={o.title} on:click={() => setTagPageSort(o.id)}>{o.label}</button>
        {/each}
      </div>
    {/if}
  </div>

  {#if view.kind === 'tag'}
    <TagPageDetails tag={view.tag} />
    <div class="tp-lead">
      <TagTasksPanel tag={view.tag} />
      {#if isPlaceholderProject(view.tag)}
        <PreliminaryAssignList />
      {:else}
        <TagBlocksList tag={view.tag} {records} />
      {/if}
    </div>
    <TagSketches tag={view.tag} {records} open={isOpen('sketches')} onToggle={toggler('sketches')} />
    {#if type === 'person'}
      <MentionedPages tag={view.tag} {onOpen} open={isOpen('mentioned')} onToggle={toggler('mentioned')} />
    {/if}
    <section class="tp-pages">
      <FoldHeading label="Pages" count={`${records.length} ${plural(records.length, 'page')}`}
        open={isOpen('pages')} onToggle={toggler('pages')} />
    </section>
  {/if}
  {#if view.kind !== 'tag' || isOpen('pages')}
  <div class="tp-grid">
  <PageGrid
    {tiles}
    showNotebook
    origin={view.kind === 'tag' ? { kind: 'tag', tag: view.tag } : { kind: 'untagged' }}
    filterKey={view.kind === 'tag' ? `tag:${view.tag}` : 'untagged'}
    {onOpen}
    hideTag={view.kind === 'tag' ? view.tag : null}
    emptyText={hidden && !records.length
      ? `No ${typeFilterLabel($bookTypeFilter)} notebook page here.`
      : view.kind === 'tag' ? 'No page carries this tag any more.' : 'Every page has a tag.'}
  />
  </div>
  {/if}
</div>

<style>
  .tp { flex: 1; overflow-y: auto; padding: 18px 24px 24px; }
  .tp-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; margin-bottom: 16px; }
  .tp-head h2 { margin: 0; font-size: 18px; font-weight: 600; color: var(--text); }
  .tp-head :global(.tg) { font-size: 14px; padding: 2px 10px; }
  /* Tasks and Blocks side by side, Blocks below Tasks when narrow. */
  .tp-lead { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 20px 24px; }
  .tp-lead :global(.tb) { flex: 999 1 420px; min-width: 0; margin-top: 0; }
  .tp-pages { margin-top: 22px; }
  .tp-grid { min-width: 0; }
  .tp-sum { font-size: 13px; color: var(--text-soft); }
  .tp-filter { font-size: 12px; color: var(--attention); background: var(--attention-fill); border: 1px solid color-mix(in srgb, var(--attention) 35%, transparent); border-radius: var(--radius); padding: 1px 8px; }
  .tp-filter button { margin-left: 4px; padding: 0; border: none; background: none; color: var(--link); font-size: 12px; cursor: pointer; }
  .tp-filter button:hover { text-decoration: underline; }
  .tp-acts { margin-left: auto; display: flex; gap: 6px; }
  .tp-acts + .tp-sort { margin-left: 0; }
  .tp-print { padding: 3px 10px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text-soft); font-size: 12px; cursor: pointer; }
  .tp-print:hover { background: var(--hover); color: var(--text); }
  .tp-sort { margin-left: auto; display: flex; }
  .tp-sort button {
    padding: 3px 10px;
    color: var(--text-soft);
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
    background: none;
    border: none;
    border-bottom: 2px solid var(--rule);
  }
  .tp-sort button:hover:not(.on) { background: var(--hover); color: var(--text); }
  .tp-sort button.on { background: none; color: var(--text); font-weight: 600; border-bottom-color: var(--text); }
</style>
