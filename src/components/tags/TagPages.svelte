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
  the tag's pages through the usual Print dialog (stores/print.js); on a project's
  page (v5.1.0) only the project's blocks, oldest page first (lib/print/print-project.js),
  as Ink or Text, or the whole pages, from the dialog's Project blocks row.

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

  Field Book slice 6: a ruled page (ui/MarginPage, narrow margin for the fold carets). The tag leads at heading size, the
  number first and the project's name after it, as a group head in Tasks; then what kind of tag it is and its counts.
-->
<script>
  import { onMount } from 'svelte';
  import { savedPages, searchRecords, libraryPageDates, ensureTimelineLoaded, tagPageSort, setTagPageSort } from '$stores';
  import { pageTags, tagIndex, tagInfo, tagPageGroups, toggleTagPageGroupFor } from '$stores/tags.js';
  import { tagPageGroupOpen } from '$lib/tag-page-groups.js';
  import { recordsForKeys, untaggedRecords, tagTypeOf, projectKind, sortTagPageTiles, TAG_PAGE_SORT_ORDERS, isPlaceholderProject, isProjectTag, infoOf } from '$lib/tags.js';
  import { openPrintDialog } from '$stores/print.js';
  import { projectItems } from '$lib/print/print-project.js';
  import { bookTypes, bookTypeFilter, setBookTypeFilter } from '$stores/book-types.js';
  import { inTypeFilter, typeFilterLabel } from '$lib/book-types.js';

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
  import MarginPage from '../ui/MarginPage.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';

  const TYPE_WORDS = { person: 'Person', topic: 'Topic' };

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

  $: kind = view.kind !== 'tag' ? ''
    : isPlaceholderProject(view.tag) ? 'Placeholder project'
    : ({ job: 'Job', proposal: 'Proposal' })[projectKind(view.tag)] || TYPE_WORDS[type] || '';
  $: projectName = view.kind === 'tag' && isProjectTag(view.tag) ? infoOf($tagInfo, view.tag).name || '' : '';
  $: summary = `${kind ? `${kind}, ` : ''}${records.length} ${plural(records.length, 'page')} in ${notebooks} ${plural(notebooks, 'notebook')}`;

  // Folding groups: remembered per tag type; the Untagged view has none.
  $: isOpen = (group) => tagPageGroupOpen($tagPageGroups, type, group);
  $: toggler = (group) => (type ? () => toggleTagPageGroupFor(type, group) : null);

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));
  function print() {
    if (view.kind === 'tag' && isProjectTag(view.tag)) openPrintDialog(projectItems(records, view.tag, $libraryPageDates));
    else openPrintDialog(records.map((r) => ({ book: String(r.book), pageId: idOf(r) })));
  }

  onMount(ensureTimelineLoaded);
</script>

<div class="tp"><MarginPage margin={48}><div class="tp-in">
  <div class="tp-head">
    <h2>
      {#if view.kind === 'tag'}<TagChip tag={view.tag} size="heading" />{:else}Untagged pages{/if}
    </h2>
    {#if projectName}<span class="tp-name">{projectName}</span>{/if}
    <span class="tp-sum">{summary}</span>
    {#if $bookTypeFilter}
      <span class="tp-filter" title="The notebook type filter leaves other notebooks' pages out of this page">
        {typeFilterLabel($bookTypeFilter)} notebooks only{#if hidden}{' · '}{hidden} {plural(hidden, 'page')} hidden{/if}
        <button type="button" on:click={() => setBookTypeFilter(null)} title="Show every notebook type">Show all</button>
      </span>
    {/if}
    <span class="tp-acts">
      {#if records.length > 1}
        <Segmented label="Sort pages" items={TAG_PAGE_SORT_ORDERS} value={$tagPageSort} onChange={setTagPageSort} />
      {/if}
    </span>
  </div>

  {#if view.kind === 'tag'}
    <div class="tp-sub">
      <TagPageDetails tag={view.tag} />
      <span class="tp-acts">
        <TagMergeButton tag={view.tag} />
        {#if records.length}
          <TextButton on:click={print} title={isProjectTag(view.tag) ? "Print this project's blocks: its ink or its lines, page by page" : "Print this tag's pages to PDF"}>Print…</TextButton>
        {/if}
      </span>
    </div>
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
    <FoldHeading label="Pages" count={`${records.length} ${plural(records.length, 'page')}`}
      open={isOpen('pages')} onToggle={toggler('pages')} />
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
</div></MarginPage></div>

<style>
  .tp { flex: 1; min-height: 0; overflow-y: auto; }
  .tp-in { padding: 16px 24px 32px calc(var(--margin-col) + 24px); }
  .tp-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 14px; }
  h2 { min-width: 0; font-size: 23px; font-weight: 600; line-height: 36px; }
  .tp-name { font-size: 17px; font-weight: 600; }
  .tp-sum { font-size: 13.5px; color: var(--text-soft); }
  .tp-filter { padding: 2px 8px; border-radius: var(--radius); background: var(--attention-fill); color: var(--attention); font-size: 12.5px; }
  .tp-filter button { margin-left: 6px; padding: 0; border: none; background: none; color: inherit; font-size: 12.5px; font-weight: 600; text-decoration: underline; cursor: pointer; }
  .tp-acts { margin-left: auto; display: flex; align-items: center; gap: 4px 8px; }
  .tp-sub { display: flex; align-items: flex-start; gap: 4px 16px; }
  .tp-sub .tp-acts { flex: none; margin-right: -6px; }
  /* Tasks and Blocks side by side, Blocks below Tasks when narrow. */
  .tp-lead { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0 32px; }
  .tp-lead :global(.tb) { flex: 999 1 380px; min-width: 0; }
  .tp-grid { padding-top: 12px; }
</style>
