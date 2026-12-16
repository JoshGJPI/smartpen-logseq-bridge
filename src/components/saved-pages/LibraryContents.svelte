<!--
  LibraryContents.svelte — the Library's table of contents in the left panel
  (reading-first package C). Replaces the Pages tab beside the Library; the
  Pages tab itself (import, export, edit structure) stays with the Editor.

  Notebooks and their pages from the metadata-only scan, with the one set of
  status marks (v4.0.0, V4-21, lib/library-contents.js pageStatusMark): ✓
  transcribed, ↻ to relink (lines not linked to the ink, from the capture-date
  index's `linked`), no mark when not transcribed. "↻ 12 to relink · Relink all…"
  opens Relink old transcripts (RelinkOldDialog) scoped to that notebook, or to
  every notebook from the summary line. The open page (both pages of a spread) is highlighted, and a click opens the page
  in the Library (`openPageInLibrary`, which asks before dropping unsaved
  transcript edits). No page file is read here. Which notebooks are open is
  kept in a store, since this tab is unmounted when the panel collapses.

  The notebook type filter (v3.15.0) applies here as on the Library home; the
  open page's notebook stays listed whatever its type, so its highlight shows.
-->
<script>
  import { onMount, tick } from 'svelte';
  import {
    pagesByBook, bookIds, bookAliases, savedPages, isScanning, viewerSelection,
    openPageInLibrary, contentsOpenBooks, setContentsBookOpen, readerPages
  } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import { timelineIndex } from '$stores/timeline.js';
  import { scanLocalPages } from '$lib/storage/scan.js';
  import { buildContents, pageStatusMark } from '$lib/library-contents.js';
  import RelinkOldDialog from '../dialog/RelinkOldDialog.svelte';
  import { notebookName } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import { bookTypes, bookTypeFilter } from '$stores/book-types.js';
  import { matchesTypeFilter, typeFilterLabel } from '$lib/book-types.js';

  let listEl;
  /** Relink all…: the dialog, and the notebook it is scoped to (null = all). */
  let relinkOpen = false;
  let relinkBook = null;
  function relinkAll(book) {
    relinkBook = book;
    relinkOpen = true;
  }

  $: sel = $viewerSelection;
  $: shownBooks = $bookIds.filter((b) => matchesTypeFilter(b, $bookTypeFilter, $bookTypes) || (sel && String(sel.book) === String(b)));
  $: contents = buildContents($pagesByBook, shownBooks, (b) => notebookName(b, $bookAliases), $timelineIndex);
  $: totalPages = contents.reduce((n, b) => n + b.pages.length, 0);
  $: totalUnlinked = contents.reduce((n, b) => n + b.unlinked, 0);

  // Opening a page opens its notebook here, so the highlight is visible; the
  // notebook can still be folded afterwards.
  let lastSelKey = null;
  $: selKey = sel ? `${sel.book}/${sel.pageId}` : null;
  $: if (selKey !== lastSelKey) {
    lastSelKey = selKey;
    if (sel) setContentsBookOpen(sel.book, true);
  }

  // Both pages of a spread (readerPages, set by BookViewer); the selection
  // alone before the reader has reported.
  $: shown = $readerPages.length ? $readerPages : sel ? [sel.pageId] : [];
  $: isCurrent = (book, pageId) => !!sel && String(sel.book) === book && shown.includes(pageId);

  onMount(async () => {
    if ($dataFolderReady && $savedPages.length === 0 && !$isScanning) scanLocalPages();
    await tick();
    listEl?.querySelector('.page.current')?.scrollIntoView({ block: 'center' });
  });
</script>

<div class="contents">
  {#if !$dataFolderReady}
    <p class="note">Choose a data folder in Settings to see your notebooks.</p>
  {:else if $isScanning && contents.length === 0}
    <p class="note">Scanning the data folder…</p>
  {:else if contents.length === 0 && $bookTypeFilter && $bookIds.length}
    <p class="note">No notebooks of type “{typeFilterLabel($bookTypeFilter)}”.</p>
  {:else if contents.length === 0}
    <p class="note">No saved pages yet.</p>
  {:else}
    <p class="summary">
      {#if $bookTypeFilter}{typeFilterLabel($bookTypeFilter)} · {/if}{contents.length} {plural(contents.length, 'notebook')} · {totalPages} {plural(totalPages, 'page')}
      <span class="legend">
        <span title="Transcribed"><b class="mk">✓</b> transcribed</span>
        {#if totalUnlinked}
          · <span title="Transcribed, lines not linked to their ink yet"><b class="mk relink">↻</b> {totalUnlinked} to relink</span>
          · <button type="button" class="relink-all" on:click={() => relinkAll(null)}
            title="Link the lines of every page to relink to their ink (preview first)">Relink all…</button>
        {/if}
      </span>
    </p>
    <div class="list" bind:this={listEl}>
      {#each contents as b (b.book)}
        {@const open = $contentsOpenBooks.has(b.book)}
        <section class="book">
          <button type="button" class="book-head" aria-expanded={open} on:click={() => setContentsBookOpen(b.book)}>
            <span class="chev" class:open>▸</span>
            <span class="name" title={b.name}>{b.name}</span>
            <span class="count" title="{b.transcribed} transcribed, {b.unlinked} to relink">{b.pages.length} pp · {b.transcribed - b.unlinked} <b class="mk">✓</b></span>
          </button>
          {#if b.unlinked}
            <div class="book-relink">
              <b class="mk relink">↻</b> {b.unlinked} to relink ·
              <button type="button" class="relink-all" on:click={() => relinkAll(b.book)}
                title="Link these pages' lines to their ink, keeping the text (preview first)">Relink all…</button>
            </div>
          {/if}
          {#if open}
            <div class="pages">
              {#each b.pages as p (p.pageId)}
                <button
                  type="button"
                  class="page"
                  class:current={isCurrent(b.book, p.pageId)}
                  aria-current={isCurrent(b.book, p.pageId) ? 'page' : null}
                  title={`P${p.pageId} · ${p.strokeCount.toLocaleString()} ${plural(p.strokeCount, 'stroke')} · ${pageStatusMark(p.transcribed, p.unlinked).label}`}
                  on:click={() => openPageInLibrary(b.book, p.pageId)}
                >
                  P{p.pageId}
                  {#if p.transcribed}<b class="mk" class:relink={p.unlinked} aria-label={pageStatusMark(true, p.unlinked).label}>{pageStatusMark(true, p.unlinked).mark}</b>{/if}
                </button>
              {/each}
            </div>
          {/if}
        </section>
      {/each}
    </div>
  {/if}
</div>

<RelinkOldDialog bind:open={relinkOpen} book={relinkBook} />

<style>
  .contents {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .note,
  .summary {
    margin: 0;
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  .summary { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; white-space: nowrap; }
  .legend { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; font-size: 0.75rem; }

  /* The one set of status marks (V4-21): ✓ transcribed, ↻ to relink. */
  .mk { font-weight: 700; font-size: 0.8rem; color: var(--success); }
  .mk.relink { color: var(--link); }
  .relink-all {
    padding: 0; border: none; background: none; color: var(--accent);
    font-size: inherit; cursor: pointer; text-decoration: underline;
  }
  .book-relink { padding: 0 4px 6px 22px; font-size: 0.75rem; color: var(--text-secondary); }

  .list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding-right: 4px;
  }

  .list::-webkit-scrollbar { width: 8px; }
  .list::-webkit-scrollbar-track { background: var(--bg-tertiary); border-radius: var(--radius); }
  .list::-webkit-scrollbar-thumb { background: var(--text-soft); border-radius: var(--radius); }

  .book { border-bottom: 1px solid var(--border); }

  .book-head {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 8px 4px;
    border: none;
    background: none;
    color: var(--text-primary);
    font-size: 0.85rem;
    text-align: left;
    cursor: pointer;
  }

  .book-head:hover { background: var(--hover); }

  .chev { color: var(--text-secondary); font-size: 0.75rem; transition: transform 0.15s; }
  .chev.open { transform: rotate(90deg); }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }

  .count {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    color: var(--text-secondary);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .pages {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(62px, 1fr));
    gap: 4px;
    padding: 2px 4px 10px 20px;
  }

  .page {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    padding: 3px 7px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.78rem;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .page:hover { color: var(--text-primary); border-color: var(--selected-border); }

  .page.current {
    background: var(--selected-bg);
    border-color: var(--selected-line);
    color: var(--text);
    font-weight: 600;
    box-shadow: inset 0 -2px 0 var(--selected-line);
  }
</style>
