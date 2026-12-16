<!--
  BookAccordion.svelte - Collapsible book section with pages
-->
<script>
  import Icon from '../ui/Icon.svelte';
  import { debug } from '$lib/debug.js';
  import { bookAliases, log } from '$stores';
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
        <span class="spinner">⏳</span>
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
  .book-accordion {
    margin-bottom: 12px;
  }
  
  .book-header {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 16px;
    background: var(--bg-secondary);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    color: var(--text-primary);
    cursor: pointer;
    text-align: left;
    transition: background-color 0.2s;
  }
  
  .book-header.expanded {
    border-radius: var(--radius) var(--radius) 0 0; /* Round only top corners when expanded */
    border-bottom: none; /* Remove bottom border when expanded */
  }
  
  .book-header:hover:not(.expanded) {
    background: var(--bg-tertiary);
  }
  
  .book-icon {
    font-size: 1.2rem;
  }
  
  .book-title {
    font-weight: 600;
    font-size: 1rem;
    flex: 1;
  }
  
  .book-id {
    font-weight: 700;
  }
  
  .page-count-btn {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    color: var(--text-tertiary);
    padding: 4px 10px;
    background: var(--bg-tertiary);
    border: 1px solid transparent;
    border-radius: 0;
    cursor: pointer;
    transition: background-color 0.2s;
    font-weight: 500;
  }
  
  .page-count-btn:hover:not(:disabled) {
    background: var(--link);
    color: var(--paper);
    border-color: var(--link);
    transform: translateY(-1px);
  }
  
  .page-count-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  
  .toggle-icon {
    font-size: 0.75rem;
    color: var(--text-secondary);
  }
  
  .spinner {
    animation: spin 1s linear infinite;
  }
  
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  
  .book-content {
    padding: 16px;
    margin-top: 0; /* No gap - connect to header */
    background: var(--bg-secondary);
    border: 2px solid color-mix(in srgb, var(--link) 40%, transparent); /* Blue tinted border */
    border-top: none; /* No top border - connects to header */
    border-radius: 0 0 var(--radius) var(--radius); /* Round only bottom corners */
  }
</style>
