<!--
  PageSelector.svelte - Compact multi-select page/book filter with checkboxes
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { pages } from '$stores';
  import { unloadPageFromCanvas, describePageUnload } from '$stores/canvas.js';
  import { BOOK_KEY_FRAGMENT, compareBookKeys } from '$lib/volumes.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { notebookName, pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { pageTags } from '$stores/tags.js';
  import { pageIdFromCanvasKey } from '$lib/canvas-page-targets.js';

  const PAGE_KEY_RE = new RegExp(`S(\\d+)\\/O(\\d+)\\/B(${BOOK_KEY_FRAGMENT})\\/P(\\d+)`);

  const dispatch = createEventDispatcher();

  // The chip's tooltip names the page's tags, read-only (v3.19.0); the
  // toolbar's Tags button edits them.
  // The tooltip's raw key is "B388v2/P12" (v3.32.0), never section / owner.
  function chipTitle(key, book, page, tagsMap) {
    const id = pageIdFromCanvasKey(key);
    const tags = (id && tagsMap[id]) || [];
    return `${pageKeyLabel(book, page)}\n${tags.length ? `Tags: ${tags.join(', ')}` : 'No tags'}`;
  }
  
  // Selected page keys (Set for efficient lookup)
  export let selectedPages = new Set();
  
  // Derive page options from the pages store
  $: pageOptions = Array.from($pages.keys());
  
  // Track which pages have been seen to auto-add new pages
  let previousPageOptions = [];
  
  // Auto-add new pages to selection when they appear
  $: {
    // On first load, select all pages
    if (pageOptions.length > 0 && previousPageOptions.length === 0) {
      selectedPages = new Set(pageOptions);
      dispatch('change', { selectedPages: new Set(pageOptions) });
      previousPageOptions = [...pageOptions];
    } 
    // On subsequent updates, add any new pages that weren't previously tracked
    else if (pageOptions.length > previousPageOptions.length) {
      const newPages = pageOptions.filter(p => !previousPageOptions.includes(p));
      if (newPages.length > 0) {
        selectedPages = new Set([...selectedPages, ...newPages]);
        dispatch('change', { selectedPages: new Set([...selectedPages]) });
        previousPageOptions = [...pageOptions];
      }
    }
    // Handle case where pages are removed (e.g., strokes cleared)
    else if (pageOptions.length < previousPageOptions.length) {
      // Clean up selectedPages to only include pages that still exist
      const validPages = pageOptions.filter(p => selectedPages.has(p));
      selectedPages = new Set(validPages);
      dispatch('change', { selectedPages: new Set(validPages) });
      previousPageOptions = [...pageOptions];
    }
  }
  
  // Group pages by book for better organization
  $: pagesByBook = (() => {
    const grouped = new Map();
    pageOptions.forEach(pageKey => {
      // Parse page key: S{section}/O{owner}/B{bookKey}/P{page}
      // The book portion may carry a volume suffix ("388v2"); a `\d+` here left
      // every volume page out of the canvas filter entirely.
      const match = pageKey.match(PAGE_KEY_RE);
      if (match) {
        const [, section, owner, book, page] = match;
        const bookKey = `B${book}`;
        if (!grouped.has(bookKey)) {
          // The notebook's name is drawn from `$bookAliases` in the markup (v3.32.0).
          grouped.set(bookKey, {
            section,
            owner,
            book,
            pages: []
          });
        }
        grouped.get(bookKey).pages.push({
          key: pageKey,
          page: parseInt(page),
          label: `P${page}`
        });
      }
    });
    
    // Sort pages within each book
    grouped.forEach(bookData => {
      bookData.pages.sort((a, b) => a.page - b.page);
    });
    
    return grouped;
  })();

  // NCode book, then volume — so "B388 v2" sits next to "B388", not after "B3880".
  $: sortedBooks = Array.from(pagesByBook.entries())
    .sort(([, a], [, b]) => compareBookKeys(a.book, b.book));

  // Check if all pages in a book are selected
  function isBookFullySelected(bookKey) {
    const bookData = pagesByBook.get(bookKey);
    if (!bookData) return false;
    return bookData.pages.every(p => selectedPages.has(p.key));
  }
  
  // Check if some (but not all) pages in a book are selected
  function isBookPartiallySelected(bookKey) {
    const bookData = pagesByBook.get(bookKey);
    if (!bookData) return false;
    const selectedCount = bookData.pages.filter(p => selectedPages.has(p.key)).length;
    return selectedCount > 0 && selectedCount < bookData.pages.length;
  }
  
  // Toggle a single page
  function togglePage(pageKey) {
    const newSelected = new Set(selectedPages);
    if (newSelected.has(pageKey)) {
      newSelected.delete(pageKey);
    } else {
      newSelected.add(pageKey);
    }
    selectedPages = newSelected;
    dispatch('change', { selectedPages: newSelected });
  }
  
  // Toggle all pages in a book
  function toggleBook(bookKey) {
    const bookData = pagesByBook.get(bookKey);
    if (!bookData) return;
    
    const newSelected = new Set(selectedPages);
    const allSelected = isBookFullySelected(bookKey);
    
    bookData.pages.forEach(p => {
      if (allSelected) {
        newSelected.delete(p.key);
      } else {
        newSelected.add(p.key);
      }
    });
    
    selectedPages = newSelected;
    dispatch('change', { selectedPages: newSelected });
  }
  
  /**
   * Take a page off the canvas. Confirms first when that page holds work the
   * canvas is the only copy of — new strokes, point edits, sketch flags,
   * pending deletions or an untranscribed-to-disk transcript.
   */
  function handleUnload(book, page) {
    const state = describePageUnload(book, page);
    const name = pageLabel(book, page, $bookAliases);

    if (state.hasUnsaved) {
      const lost = [];
      if (state.additions) lost.push(`${state.additions} unsaved stroke(s)`);
      if (state.edits) lost.push(`${state.edits} point edit(s)`);
      if (state.modifications) lost.push(`${state.modifications} Pressure ink change(s)`);
      if (state.deletions) lost.push(`${state.deletions} pending deletion(s)`);
      if (state.retimes) lost.push(`${state.retimes} time change(s)`);
      if (state.transcription) lost.push('an unsaved transcription');

      const ok = confirm(
        `${name} has unsaved work:\n\n  • ${lost.join('\n  • ')}\n\n` +
        `Removing it from the canvas discards that. Anything already saved to ` +
        `your data folder is not affected.\n\nRemove it anyway?`
      );
      if (!ok) return;
    }

    const removed = unloadPageFromCanvas(book, page);
    if (removed > 0) dispatch('unloaded', { book, page });
  }

  // Select all pages
  function selectAll() {
    const newSelected = new Set(pageOptions);
    selectedPages = newSelected;
    dispatch('change', { selectedPages: newSelected });
  }
  
  // Clear all selections (hide all)
  function clearAll() {
    selectedPages = new Set();
    dispatch('change', { selectedPages: new Set() });
  }
  
  // Count selected pages
  $: selectedCount = selectedPages.size;
  $: totalCount = pageOptions.length;
  $: showingAll = selectedCount === totalCount && totalCount > 0;
  
  // Color palette matching canvas-renderer.js
  const pageColors = [
    'rgba(233, 69, 96, 0.8)',   // Red
    'rgba(75, 192, 192, 0.8)',  // Teal
    'rgba(255, 205, 86, 0.8)',  // Yellow
    'rgba(153, 102, 255, 0.8)', // Purple
    'rgba(255, 159, 64, 0.8)',  // Orange
    'rgba(54, 162, 235, 0.8)',  // Blue
    'rgba(255, 99, 132, 0.8)',  // Pink
    'rgba(76, 175, 80, 0.8)',   // Green
    'rgba(121, 85, 72, 0.8)',   // Brown
    'rgba(158, 158, 158, 0.8)', // Gray
  ];
  
  /**
   * Get color for a book ID (matching canvas-renderer.js logic)
   * @param {string} bookId - Book ID
   * @returns {string} RGBA color string
   */
  function getBookColor(bookId) {
    // Simple hash to get consistent color
    let hash = 0;
    const str = String(bookId);
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const colorIndex = Math.abs(hash) % pageColors.length;
    return pageColors[colorIndex];
  }
</script>

<div class="page-selector">
  <div class="selector-header">
    <span class="label">Show:</span>
    <span class="count">
      {#if showingAll}
        All ({totalCount})
      {:else}
        {selectedCount}/{totalCount}
      {/if}
    </span>
    <button class="mini-btn" on:click={selectAll} title="Select all (show all)">All</button>
    <button class="mini-btn" on:click={clearAll} title="Clear all (hide all)">None</button>
  </div>
  
  {#if pageOptions.length === 0}
    <div class="empty-message">No pages</div>
  {:else}
    <div class="books-container">
      {#each sortedBooks as [bookKey, bookData] (bookKey)}
        <div class="book-group">
          <label class="book-header" title="Show or hide every page of {notebookName(bookData.book, $bookAliases)}">
            <input
              type="checkbox"
              checked={isBookFullySelected(bookKey)}
              indeterminate={isBookPartiallySelected(bookKey)}
              on:change={() => toggleBook(bookKey)}
            />
            <span class="book-label" style="color: {getBookColor(bookData.book)}">{notebookName(bookData.book, $bookAliases)}</span>
          </label>
          
          <div class="pages-list">
            {#each bookData.pages as pageInfo (pageInfo.key)}
              <span class="page-chip">
                <label class="page-checkbox" title={chipTitle(pageInfo.key, bookData.book, pageInfo.page, $pageTags)}>
                  <input
                    type="checkbox"
                    checked={selectedPages.has(pageInfo.key)}
                    on:change={() => togglePage(pageInfo.key)}
                  />
                  <span class="page-label">{pageInfo.label}</span>
                </label>
                <!-- The checkbox hides a page; this takes it off the canvas
                     entirely. Saved data is untouched either way. -->
                <button
                  class="page-unload"
                  on:click|stopPropagation={() => handleUnload(bookData.book, pageInfo.page)}
                  title="Remove {pageLabel(bookData.book, pageInfo.page, $bookAliases)} from the canvas (saved data is not deleted)"
                  aria-label="Remove {pageLabel(bookData.book, pageInfo.page, $bookAliases)} from the canvas"
                >
                  ✕
                </button>
              </span>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .page-selector {
    background: var(--bg-tertiary);
    border-radius: 6px;
    padding: 8px;
    min-width: 0;
  }
  
  .selector-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
  }
  
  .label {
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--text-secondary);
  }
  
  .count {
    font-size: 0.7rem;
    color: var(--text-secondary);
    margin-right: auto;
  }
  
  .mini-btn {
    padding: 2px 6px;
    font-size: 0.65rem;
    border: 1px solid var(--border);
    border-radius: 3px;
    background: var(--bg-secondary);
    color: var(--text-secondary);
    cursor: pointer;
    transition: all 0.15s;
  }
  
  .mini-btn:hover {
    background: var(--bg-primary);
    border-color: var(--accent);
    color: var(--accent);
  }
  
  .empty-message {
    font-size: 0.75rem;
    color: var(--text-secondary);
    text-align: center;
  }
  
  .books-container {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-height: 80px;
    overflow-y: auto;
  }
  
  .book-group {
    background: var(--bg-secondary);
    border-radius: 4px;
    padding: 4px 6px;
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  
  .book-header {
    display: flex;
    align-items: center;
    gap: 3px;
    cursor: pointer;
  }
  
  .book-header input[type="checkbox"] {
    width: 12px;
    height: 12px;
    cursor: pointer;
    accent-color: var(--accent);
  }
  
  .book-label {
    font-size: 0.75rem;
    font-weight: 600;
    /* Color is set dynamically via inline style */
  }
  
  .pages-list {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
  }
  
  /* Chip = the visibility checkbox plus an unload button. The ✕ only appears
     on hover: hiding a page is routine, taking it off the canvas is not, and a
     permanently visible ✕ next to every page invites a misclick. */
  .page-chip {
    display: inline-flex;
    align-items: center;
    background: var(--bg-tertiary);
    border-radius: 3px;
    transition: background 0.15s;
  }

  .page-chip:hover {
    background: var(--bg-primary);
  }

  .page-checkbox {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 2px 4px;
    cursor: pointer;
  }

  .page-unload {
    display: none;
    padding: 1px 4px 2px 1px;
    background: none;
    border: none;
    color: var(--text-secondary);
    font-size: 0.62rem;
    line-height: 1;
    cursor: pointer;
    border-radius: 3px;
  }

  .page-chip:hover .page-unload,
  .page-unload:focus-visible {
    display: inline-block;
  }

  .page-unload:hover {
    color: var(--error);
  }
  
  .page-checkbox input[type="checkbox"] {
    width: 10px;
    height: 10px;
    cursor: pointer;
    accent-color: var(--accent);
  }
  
  .page-label {
    font-size: 0.7rem;
    color: var(--text-primary);
  }
</style>
