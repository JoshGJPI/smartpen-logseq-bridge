<!--
  BookAccordion.svelte - Collapsible book section with pages
-->
<script>
  import Icon from '../ui/Icon.svelte';
  import { debug } from '$lib/debug.js';
  import { get } from 'svelte/store';
  import { bookAliases, log, batchMode, startBatchMode, endBatchMode } from '$stores';
  import { getBookColor, notebookName } from '$utils/formatting.js';
  import { importStrokesFromFolder } from '$lib/storage/load-page.js';
  import PageCard from './PageCard.svelte';
  
  export let bookId; // Book number
  export let pages;  // Array of page data objects
  
  let expanded = false;
  let importingAll = false;
  let importProgress = { current: 0, total: 0, currentPage: 0, totalPages: 0 };
  
  // Get book color
  $: bookColor = getBookColor(bookId, 1.0); // Full opacity for text
  
  // Format book name parts
  $: bookAlias = $bookAliases[bookId];
  $: bookIdText = `B${bookId}`;
  $: name = notebookName(bookId, $bookAliases);
  
  function toggleExpanded() {
    expanded = !expanded;
  }
  
  async function handleImportAll() {
    importingAll = true;
    const totalPages = pages.length;
    importProgress = { current: 0, total: 0, currentPage: 0, totalPages };
    
    let successCount = 0;
    let failCount = 0;
    // The canvas waits for the last page, then draws and fits them all once (not while a pen import has it waiting).
    const batch = !get(batchMode);
    if (batch) startBatchMode();
    
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      importProgress.currentPage = i + 1;
      
      try {
        const result = await importStrokesFromFolder(page, (current, total) => {
          importProgress = { 
            current, 
            total, 
            currentPage: i + 1, 
            totalPages 
          };
        });
        
        if (result.success) {
          successCount++;
        } else {
          failCount++;
        }
      } catch (error) {
        debug(`Failed to import page ${page.page}:`, error);
        failCount++;
      }
    }
    
    if (batch) endBatchMode();
    importingAll = false;
    importProgress = { current: 0, total: 0, currentPage: 0, totalPages: 0 };
    
    debug(`Import complete: ${successCount} successful, ${failCount} failed`);
    if (failCount > 0) {
      log(`Load all ${name}: ${failCount} of ${totalPages} page(s) could not be opened in the Editor`, 'warning');
    }
  }
</script>

<div class="book-accordion">
  <button 
    class="book-header" 
    class:expanded
    on:click={toggleExpanded}
  >
    <span class="book-icon"><Icon name="book" size={17} /></span>
    <!-- The notebook's name (Vol N when needed); the raw key only in the tooltip (v3.32.0). -->
    <span class="book-title" title={bookIdText}>
      {#if bookAlias}
        {name}
      {:else}
        <span class="book-id" style="color: {bookColor}">{name}</span>
      {/if}
    </span>
    <button 
      class="page-count-btn"
      on:click|stopPropagation={handleImportAll}
      disabled={importingAll || pages.length === 0}
      title="Open all {pages.length} {pages.length === 1 ? 'page' : 'pages'} of this notebook in the Editor"
    >
      {#if importingAll}
        {#if importProgress.totalPages > 0}
          {importProgress.currentPage}/{importProgress.totalPages}
          {#if importProgress.total > 0}
            ({importProgress.current}/{importProgress.total})
          {/if}
        {:else}
          Loading…
        {/if}
      {:else}
        Load all…
      {/if}
    </button>
    <span class="toggle-icon"><Icon name={expanded ? 'down' : 'forward'} size={15} /></span>
  </button>
  
  {#if expanded}
    <div class="book-content">
      {#each pages as page (page.pageName)}
        <PageCard {page} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .book-accordion { border-bottom: 1px solid var(--rule); }
  .book-accordion:first-child { border-top: 1px solid var(--rule); }

  .book-header {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 9px 2px;
    background: none;
    border: none;
    color: var(--text);
    cursor: pointer;
    text-align: left;
  }
  .book-header:hover { background: var(--hover); }
  .book-header:focus-visible { outline-offset: -2px; }
  .book-icon, .toggle-icon { color: var(--text-soft); }
  .book-title { flex: 1; min-width: 0; font-family: var(--font-head); font-size: 16px; font-weight: 600; }
  .book-id { font-weight: 700; }

  .page-count-btn {
    padding: 3px 6px;
    border: none;
    border-radius: var(--radius);
    background: none;
    color: var(--link);
    font-size: 13px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }
  .page-count-btn:hover:not(:disabled) { background: var(--select); }
  .page-count-btn:disabled { color: var(--text-soft); cursor: default; }

  .book-content { padding: 0 0 8px 2px; border-top: 1px solid var(--rule-soft); }
</style>
