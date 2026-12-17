<!--
  LibraryHomeHead.svelte — the heading of the Library home's last section: the Notebooks | Tags tabs (Group by, v3.1.0), a
  summary, the sort for that grouping, the Suggestions (n) entry when there are unreviewed project numbers, Manage tags
  (v3.2.0; with Tags only since v3.14.0) and a ⋯ menu with Rescan (v3.14.0; also in Settings → Data folder). With Tags,
  Cards | List (v3.11.0, the list was "Pills") picks the tag display. Choices persist per viewer (stores/library.js). The
  notebook Type picker (v3.15.0) shows with Notebooks once any notebook has a type; it is the same filter as the Timeline's.

  Field Book slice 6: it was the page's first row, two sections above the cards it sorts; it now sits on them.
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
  import TextTabs from '../ui/TextTabs.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';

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
    ? `${$tagCardList.length} ${plural($tagCardList.length, 'tag')}, ${$untaggedSummary.pageCount} of ${totalPages} ${plural(totalPages, 'page')} untagged`
    : `${notebookCount} ${plural(notebookCount, 'notebook')}, ${shownPages} ${plural(shownPages, 'page')}`;

  const GROUPS = [{ id: 'book', label: 'Notebooks' }, { id: 'tag', label: 'Tags' }];
  const TAG_VIEWS = [
    { id: 'cards', label: 'Cards', title: 'Tags as cards with page thumbnails' },
    { id: 'pills', label: 'List', title: 'Tags as a compact list: name, open tasks, pages and notebooks' }
  ];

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
  <div class="line">
    <h2 class="sr">{byTag ? 'Tags' : 'Notebooks'}</h2>
    {#if notebookCount || (!byTag && $bookTypeFilter)}
      <TextTabs kind="tabs" size="panel" label="Group by" items={GROUPS} value={byTag ? 'tag' : 'book'}
        onSelect={(id) => { if (id !== (byTag ? 'tag' : 'book')) setLibraryGroupBy(id); }} />
      <span class="sum">{summary}</span>
    {/if}
    <span class="grow"></span>
    {#if $isScanning}<span class="sum" role="status">Scanning…</span>{/if}
    {#if $suggestionCount > 0}
      <button type="button" class="sug" on:click={() => openLibraryView({ kind: 'suggestions' })} title="Project numbers found in transcripts, to tag or dismiss">
        Suggestions <b>{$suggestionCount}</b>
      </button>
    {/if}
    {#if $dataFolderReady && byTag}
      <TextButton tone="link" on:click={() => openLibraryView({ kind: 'tags' })} title="Rename, merge or delete tags; bring back dismissed suggestions">Manage tags</TextButton>
    {/if}
    <OverflowMenu quiet items={moreItems} label="More for the Library" />
  </div>
  {#if notebookCount || (!byTag && $bookTypeFilter)}
    <div class="line tools">
      <Segmented label={byTag ? 'Sort tags' : 'Sort notebooks'} items={orders} value={current} onChange={sortBy} />
      {#if byTag}
        <Segmented label="Show tags as" items={TAG_VIEWS} value={$libraryTagView} onChange={setLibraryTagView} />
      {:else}
        <BookTypeFilterSelect label="" />
      {/if}
    </div>
  {/if}
</div>

<style>
  .lh-head { margin-left: calc(var(--margin-col) + 3px); padding: 14px 18px 0 21px; }
  .line { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 16px; }
  .line:first-child { border-bottom: 1px solid var(--rule); margin: 0 -18px 0 -21px; padding: 0 18px 0 21px; }
  .tools { padding-top: 10px; margin-left: -12px; }
  .sum { font-size: 13.5px; color: var(--text-soft); }
  .grow { flex: 1; }
  .sug {
    display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border: 1px solid var(--attention);
    border-radius: var(--radius); background: var(--attention-fill); color: var(--attention); font-size: 13px; cursor: pointer;
  }
  .sug:hover { text-decoration: underline; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
