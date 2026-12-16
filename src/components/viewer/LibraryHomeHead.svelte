<!--
  LibraryHomeHead.svelte — the Library home's header row: title and summary,
  Group by Notebook | Tag (v3.1.0), the sort chips for that grouping, the
  Suggestions (n) entry when there are unreviewed project numbers, Manage
  tags (v3.2.0, the tag manager as a Library view; shown in Tag grouping only since
  v3.14.0) and a ⋯ menu with Rescan (v3.14.0; also in Settings → Data folder). In
  Tag grouping, Cards | Pills (v3.11.0) picks the tag display. Choices persist per viewer
  (stores/library.js). The notebook Type picker (v3.15.0) shows in Notebook grouping
  once any notebook has a type; it is the same filter as the Timeline's book filter.
-->
<script>
  import {
    savedPages, isScanning, librarySort, setLibrarySort, libraryGroupBy, setLibraryGroupBy,
    libraryTagSort, setLibraryTagSort, tagCardList, untaggedSummary, libraryTagView, setLibraryTagView,
    notebookCardList
  } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import { suggestionCount, ensureSuggestionScan } from '$stores/tag-suggestions.js';
  import { openLibraryView } from '$stores/viewer.js';
  import { rescanLibrary } from '$lib/storage/rescan.js';
  import OverflowMenu from './OverflowMenu.svelte';
  import BookTypeFilterSelect from '../books/BookTypeFilterSelect.svelte';
  import { bookTypeFilter } from '$stores/book-types.js';
  import { SORT_ORDERS } from '$lib/library-home.js';
  import { TAG_SORT_ORDERS } from '$lib/tags.js';
  import { plural } from '$lib/plural.js';

  /** How many notebooks there are (0 hides the controls). */
  export let notebookCount = 0;

  $: byTag = $libraryGroupBy === 'tag';
  $: orders = byTag ? TAG_SORT_ORDERS : SORT_ORDERS;
  $: current = byTag ? $libraryTagSort : $librarySort;
  $: totalPages = $savedPages.length;
  // With a type filter the notebook summary counts that type's pages only.
  $: shownPages = $bookTypeFilter ? $notebookCardList.reduce((n, c) => n + c.pageCount, 0) : totalPages;
  // The suggestion pass reads stored transcripts only; it reruns after a scan.
  $: if ($savedPages && !$isScanning) ensureSuggestionScan();
  $: summary = byTag
    ? `${$tagCardList.length} ${plural($tagCardList.length, 'tag')} · ${$untaggedSummary.pageCount} of ${totalPages} ${plural(totalPages, 'page')} untagged`
    : `${notebookCount} ${plural(notebookCount, 'notebook')} · ${shownPages} ${plural(shownPages, 'page')}`;

  function sortBy(id) {
    if (byTag) setLibraryTagSort(id);
    else setLibrarySort(id);
  }

  $: moreItems = [{
    label: $isScanning ? 'Scanning…' : 'Rescan data folder',
    title: 'Read every page in the data folder again (after copying pages in from elsewhere)',
    disabled: $isScanning || !$dataFolderReady,
    onSelect: rescanLibrary
  }];
</script>

<div class="lh-head">
  <h2>Library</h2>
  {#if notebookCount || (!byTag && $bookTypeFilter)}
    <span class="lh-sum">{summary}</span>
    <span class="seg" role="group" aria-label="Group by">
      <button type="button" class:on={!byTag} aria-pressed={!byTag} on:click={() => setLibraryGroupBy('book')}>Notebook</button>
      <button type="button" class:on={byTag} aria-pressed={byTag} on:click={() => setLibraryGroupBy('tag')}>Tag</button>
    </span>
    <div class="lh-sort" role="group" aria-label={byTag ? 'Sort tags' : 'Sort notebooks'}>
      {#each orders as o (o.id)}
        <button type="button" class="chip" class:on={current === o.id} aria-pressed={current === o.id} on:click={() => sortBy(o.id)}>{o.label}</button>
      {/each}
    </div>
    {#if !byTag}
      <BookTypeFilterSelect label="" />
    {/if}
    {#if byTag}
      <span class="seg" role="group" aria-label="Show tags as">
        <button type="button" class:on={$libraryTagView === 'cards'} aria-pressed={$libraryTagView === 'cards'}
          title="Tags as cards with page thumbnails" on:click={() => setLibraryTagView('cards')}>Cards</button>
        <button type="button" class:on={$libraryTagView === 'pills'} aria-pressed={$libraryTagView === 'pills'}
          title="Tags as compact pills: name, pages and notebooks" on:click={() => setLibraryTagView('pills')}>Pills</button>
      </span>
    {/if}
  {/if}
  <span class="grow"></span>
  {#if $suggestionCount > 0}
    <button class="lh-sug" on:click={() => openLibraryView({ kind: 'suggestions' })} title="Project numbers found in transcripts, to tag or dismiss">
      Suggestions <span class="badge">{$suggestionCount}</span>
    </button>
  {/if}
  {#if $dataFolderReady && byTag}
    <button class="lh-rescan" on:click={() => openLibraryView({ kind: 'tags' })} title="Rename, merge or delete tags; bring back dismissed suggestions">
      Manage tags
    </button>
  {/if}
  {#if $isScanning}<span class="lh-sum">Scanning…</span>{/if}
  <OverflowMenu items={moreItems} label="More for the Library" />
</div>

<style>
  .lh-head { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 14px; margin-bottom: 16px; }
  .lh-head h2 {
    margin: 0;
    font-family: var(--font-head); font-size: 16px;
    font-weight: 600;
    color: var(--text);
  }
  .lh-sum { font-size: 13px; color: var(--text-soft); }
  .grow { flex: 1; }

  .seg { display: inline-flex; }
  .seg button { padding: 4px 12px; color: var(--text-soft); font-size: 12px; cursor: pointer; background: none; border: none; border-bottom: 2px solid var(--rule); }
  .seg button.on { background: none; color: var(--text); font-weight: 600; border-bottom-color: var(--text); }

  .lh-sort { display: flex; }
  .chip {
    padding: 4px 11px;
    border: none;
    border-bottom: 2px solid var(--rule);
    background: none;
    color: var(--text-soft);
    font-size: 12px;
    cursor: pointer;
  }
  .chip:hover { color: var(--text); }
  .chip.on { border-bottom-color: var(--text); color: var(--text); font-weight: 600; }

  .lh-rescan {
    padding: 5px 12px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    cursor: pointer;
    font-size: 12px;
    color: var(--text-soft);
  }
  .lh-rescan:hover:not(:disabled) { background: var(--hover); }
  .lh-sug {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border: 1px solid var(--attention);
    border-radius: var(--radius);
    background: var(--attention-fill);
    color: var(--attention);
    font-size: 12px;
    cursor: pointer;
  }
  .lh-sug:hover { background: var(--attention-fill); }
  .badge { padding: 0 6px; border-radius: var(--radius); background: var(--attention); color: var(--paper); font-size: 12px; font-weight: 600; }
  .lh-rescan:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
