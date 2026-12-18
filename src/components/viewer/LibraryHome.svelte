<!--
  LibraryHome.svelte — the Library with no notebook or page open (reading-first
  package E): Recently opened, the open tasks written last (LibraryHomeTasks), then one card per notebook (NotebookCard),
  sorted Last written / Name / Most pages. With Tags (Group by, v3.1.0) the cards are tags instead (TagCardGrid). The last
  section's heading, with the choices that act on it, is LibraryHomeHead.

  Field Book slice 6: a ruled page (ui/MarginPage with a narrow margin, which holds the task boxes and fold carets), the
  same sections in the same order.

  The cards' numbers come from the metadata-only scan, the tags, the tasks and the capture-date
  index (stores/library.js, lib/library-facts.js); the only page reads are the thumbnails on screen
  (PageThumb → lib/viewer/thumbs.js, which keeps out of the reader's cache).
-->
<script>
  import { onMount } from 'svelte';
  import {
    savedPages, pagesByBook, bookAliases, isScanning, recentViews,
    notebookCardList, libraryPageDates, librarySort, libraryGroupBy, ensureTimelineLoaded
  } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import { scanLocalPages } from '$lib/storage/scan.js';
  import { notebookName, pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { bookTypeFilter, setBookTypeFilter } from '$stores/book-types.js';
  import { typeFilterLabel } from '$lib/book-types.js';
  import { sortNotebooks, recentRecords, shortDay } from '$lib/library-home.js';
  import { notebookFacts } from '$lib/library-facts.js';
  import { isProjectLike } from '$lib/tags.js';
  import { pageTags } from '$stores/tags.js';
  import { visibleTaskRows } from '$stores/tasks.js';
  import MarginPage from '../ui/MarginPage.svelte';
  import TagChip from '../tags/TagChip.svelte';
  import NotebookCard from './NotebookCard.svelte';
  import PageThumb from './PageThumb.svelte';
  import LibraryHomeHead from './LibraryHomeHead.svelte';
  import TagCardGrid from '../tags/TagCardGrid.svelte';
  import LibraryHomeTasks from './LibraryHomeTasks.svelte';

  /** (record) => void: open a page in the reader. */
  export let onOpen = () => {};
  /** (book) => void: open a notebook's page grid. */
  export let onOpenNotebook = () => {};

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

  $: cards = sortNotebooks($notebookCardList, $librarySort);
  $: recent = recentRecords($recentViews, $pagesByBook);
  // What each notebook holds, all cards in one pass over the scan records and task rows (no page read).
  $: facts = $libraryGroupBy === 'tag' ? null : notebookFacts($pagesByBook, $pageTags, $visibleTaskRows, $libraryPageDates);
  // `$:` so a tag or a rescan redraws the markup that calls them.
  $: projectOf = (r) => ($pageTags[`${r.book}/${idOf(r)}`] || []).find(isProjectLike) || null;
  $: dayOf = (r) => shortDay($libraryPageDates.get(`${r.book}/${idOf(r)}`)?.last);

  $: aliasFor = aliasesNamer($bookAliases);
  function aliasesNamer(aliases) {
    return (book) => notebookName(book, aliases);
  }

  onMount(() => {
    if ($dataFolderReady && $savedPages.length === 0 && !$isScanning) scanLocalPages();
    ensureTimelineLoaded();
  });
</script>

<div class="lh"><MarginPage margin={48}>
  {#if !$dataFolderReady}
    <LibraryHomeHead notebookCount={0} />
    <div class="lh-msg">
      <p>No data folder yet.</p>
      <p class="sub">Choose the folder your pages are saved in (Settings → Data Folder) to read your notebooks here.</p>
    </div>
  {:else if cards.length === 0}
    <LibraryHomeHead notebookCount={0} />
    <div class="lh-msg">
      {#if $isScanning}
        Reading your notebooks…
      {:else if $bookTypeFilter && $savedPages.length}
        <p>No notebooks of type “{typeFilterLabel($bookTypeFilter)}”.</p>
        <p class="sub"><button type="button" class="lh-link" on:click={() => setBookTypeFilter(null)}>Show all types</button></p>
      {:else}
        <p>No notebooks to read yet.</p>
        <p class="sub">Pages you write and save appear here, one card per notebook.</p>
      {/if}
    </div>
  {:else}
    {#if recent.length}
      <section class="lh-recent" aria-labelledby="lh-recent-h">
        <div class="lh-h"><h2 id="lh-recent-h">Recently opened</h2></div>
        <div class="lh-row">
          {#each recent as r (`${r.book}/${idOf(r)}`)}
            {@const project = projectOf(r)}
            <button type="button" class="rp" on:click={() => onOpen(r)} title="{pageLabel(r.book, idOf(r), $bookAliases)} ({pageKeyLabel(r.book, idOf(r))})">
              <PageThumb book={r.book} pageId={idOf(r)} height="88px" />
              <span class="rp-label">
                <span class="rp-top"><span class="rp-page">P{idOf(r)}</span><span class="rp-day">{dayOf(r)}</span></span>
                <span class="rp-book">{aliasFor(r.book)}</span>
                {#if project}<span class="rp-tag"><TagChip tag={project} /></span>{/if}
              </span>
            </button>
          {/each}
        </div>
      </section>
    {/if}

    <LibraryHomeTasks />

    <LibraryHomeHead notebookCount={cards.length} />
    {#if $libraryGroupBy === 'tag'}
      <TagCardGrid />
    {:else}
      <div class="lh-grid">
        {#each cards as card (card.book)}
          <NotebookCard {card} facts={facts?.get(String(card.book))} onOpen={onOpenNotebook} />
        {/each}
      </div>
    {/if}
  {/if}
</MarginPage></div>

<style>
  .lh { flex: 1; min-height: 0; overflow-y: auto; }
  .lh > :global(.margin-page) { padding-bottom: 32px; }

  .lh-msg { color: var(--text-soft); font-size: 14px; padding: 40px 24px 40px calc(var(--margin-col) + 24px); }
  .lh-msg p { margin: 0; }
  .lh-msg .sub { font-size: 13px; margin-top: 6px; }
  .lh-link { border: none; background: none; padding: 0; color: var(--link); font-size: 13px; cursor: pointer; }
  .lh-link:hover { text-decoration: underline; }

  /* Everything starts on one edge, 24 px right of the red line; a section's rule runs from the line. */
  .lh-h { margin-left: calc(var(--margin-col) + 3px); padding: 14px 24px 5px 21px; border-bottom: 1px solid var(--rule); }
  h2 { font-size: 18px; font-weight: 600; line-height: 26px; }

  .lh-row { display: flex; gap: 12px; overflow-x: auto; padding: 12px 24px 10px calc(var(--margin-col) + 24px); }
  .rp {
    flex: 0 0 128px; min-width: 0; display: flex; flex-direction: column; padding: 0; border: 1px solid var(--rule);
    background: var(--paper); overflow: hidden; cursor: pointer; text-align: left;
  }
  .rp:hover { border-color: var(--link); }
  .rp-label { display: flex; flex-direction: column; gap: 2px; padding: 5px 8px 7px; border-top: 1px solid var(--rule-soft); font-size: 12.5px; color: var(--text); min-width: 0; }
  .rp-top { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; white-space: nowrap; }
  .rp-page { font-family: var(--font-mono); font-size: 13.5px; font-weight: 700; }
  .rp-day { font-size: 12px; color: var(--text-soft); }
  .rp-book { color: var(--text-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rp-tag { display: flex; min-width: 0; margin-top: 1px; }

  .lh-grid {
    display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 18px;
    padding: 16px 24px 0 calc(var(--margin-col) + 24px);
  }
</style>
