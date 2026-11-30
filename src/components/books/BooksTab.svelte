<!--
  BooksTab.svelte — notebook identity in one place.

  Replaces the two settings-dropdown sections (BookAliasManager, VolumeSettings)
  that each rebuilt the book list separately. They answer the same question —
  *which physical notebook is this?* — so they belong in one row per notebook.

  Names are per BOOK KEY, not per NCode book: "388" and "388v2" are two physical
  notebooks that happen to share a paper design, and can be called completely
  unrelated things. `formatBookName()` falls back to the parent's name with a
  volume suffix only while a volume has no name of its own.

  Volume rows come from `volumesForBook()`, which includes the *active* volume
  whether or not it has pages yet. That is deliberate: the old alias manager
  listed only books with pages on disk, so a fresh notebook could not be named
  until after it had been written in.

  Each row also carries the notebook's type (v3.15.0, BookTypeField), which the
  Library home and the book filter can show one of.

  v4.0.0: each notebook is a BookCard (headed by its name, Start Vol N… with a confirm); this file
  builds the list.
-->
<script>
  import { knownBookIds, bookAliases, savedPages } from '$stores';
  import { volumeRegistry, volumesForBook } from '$stores/volumes.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { makeBookKey, ncodeBookOf } from '$lib/volumes.js';
  import { notebookName } from '$utils/formatting.js';
  import BookCard from './BookCard.svelte';

  // Pages per book key, from the metadata-only scan — no strokes are read.
  $: pageCounts = $savedPages.reduce((acc, p) => {
    acc[p.book] = (acc[p.book] || 0) + 1;
    return acc;
  }, {});

  // One card per NCode book. Volumes of a book are separate keys in
  // knownBookIds but share a physical-notebook identity here.
  $: ncodeBooks = [...new Set(
      Array.from($knownBookIds)
        .map(ncodeBookOf)
        .filter(b => b != null)
    )].sort((a, b) => a - b);

  // Built as a reactive statement rather than called from the template so it
  // recomputes when the registry changes — a function body referencing the
  // store does not register a dependency.
  $: books = ncodeBooks.map(ncodeBook => {
    const active = activeFrom($volumeRegistry, ncodeBook);
    const volumes = volumesForBook(ncodeBook, [...$knownBookIds]);
    const rows = volumes.map(volume => {
      const key = makeBookKey(ncodeBook, volume);
      return {
        key,
        volume,
        pages: pageCounts[key] || 0,
        ownAlias: $bookAliases[key] || '',
        displayName: notebookName(key, $bookAliases, { volume: false }),
        isActive: volume === active
      };
    });
    return {
      ncodeBook,
      active,
      rows,
      nextVolume: Math.max(...volumes) + 1,
      totalPages: rows.reduce((n, r) => n + r.pages, 0)
    };
  });

  function activeFrom(registry, ncodeBook) {
    const v = registry?.active?.[String(ncodeBook)];
    return Number.isInteger(v) && v >= 1 ? v : 1;
  }
</script>

<div class="books-tab">
  {#if books.length === 0}
    <div class="empty-state">
      <p class="empty-title">No notebooks yet</p>
      <p>
        Import strokes from your pen, or scan your data folder, and your notebooks
        will appear here to be named.
      </p>
    </div>
  {:else}
    <p class="intro">
      Name your notebooks, give each a type (Work, Personal, …) to filter by, and
      choose which volume new strokes are saved to.
      {#if !$dataFolderReady}
        <span class="warning">⚠️ Set a data folder to keep these settings between sessions.</span>
      {/if}
    </p>

    <div class="book-list">
      {#each books as book (book.ncodeBook)}
        <BookCard {book} />
      {/each}
    </div>

    <p class="footnote">
      Changing the capture volume only affects strokes written <em>after</em> the change.
      To move strokes already on the canvas, select them and use the
      volume menu above the canvas: that moves them properly rather
      than leaving a copy behind.
    </p>
  {/if}
</div>

<style>
  .books-tab {
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    flex: 1;
    gap: 12px;
  }
  .intro {
    margin: 0;
    font-size: 0.78rem;
    line-height: 1.5;
    color: var(--text-secondary);
  }
  .warning {
    display: block;
    margin-top: 4px;
    color: var(--warning);
  }
  .empty-state {
    padding: 30px 20px;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.82rem;
    line-height: 1.55;
  }
  .empty-title {
    margin: 0 0 6px;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .empty-state p:last-child {
    margin: 0;
  }
  .book-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .footnote {
    margin: 0;
    padding-top: 10px;
    border-top: 1px solid var(--border);
    font-size: 0.7rem;
    line-height: 1.5;
    color: var(--text-secondary);
  }
</style>
