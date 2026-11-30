<!--
  PageSelector.svelte — the bottom bar's Pages ▾ (v4.0.0, V4-18 / V4-22; was
  the always-open "Filter:" list). A menu of the canvas's pages by notebook:
  a tick shows or hides a page (stores/canvas-pages.js shownPages, shared with
  the On canvas tab), ✕ removes it from the canvas (asks first when it holds
  unsaved work, stores/canvas.js confirmAndUnloadPage), and Close all pages
  takes everything off (closeAllPages, asks when anything is unsaved).
  Saved data is never touched. The canvas re-lays out when its page count drops.
-->
<script>
  import { pages } from '$stores/strokes.js';
  import { shownPages, togglePageShown, setPagesShown, showAllPages } from '$stores/canvas-pages.js';
  import { confirmAndUnloadPage, closeAllPages } from '$stores/canvas.js';
  import { compareBookKeys } from '$lib/volumes.js';
  import { parseCanvasKey } from '$lib/canvas-pages.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { notebookName, pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { pageTags } from '$stores/tags.js';

  let open = false;
  let wrapper;

  $: keys = Array.from($pages.keys());
  $: books = groupByBook(keys);
  $: shownCount = keys.filter((k) => $shownPages.has(k)).length;

  function groupByBook(list) {
    const map = new Map();
    for (const key of list) {
      const p = parseCanvasKey(key);
      if (!p) continue;
      if (!map.has(p.book)) map.set(p.book, { book: p.book, pages: [] });
      map.get(p.book).pages.push({ key, page: p.page });
    }
    for (const b of map.values()) b.pages.sort((a, z) => a.page - z.page);
    return [...map.values()].sort((a, z) => compareBookKeys(a.book, z.book));
  }

  // The chip's tooltip: raw key and the page's tags, read-only.
  function chipTitle(book, page, tagsMap) {
    const tags = tagsMap[`${book}/${page}`] || [];
    return `${pageKeyLabel(book, page)}\n${tags.length ? `Tags: ${tags.join(', ')}` : 'No tags'}`;
  }

  async function unload(book, page) {
    await confirmAndUnloadPage(book, page);
  }

  async function closeAll() {
    open = false;
    await closeAllPages();
  }

  function onWindowClick(e) {
    if (open && wrapper && !wrapper.contains(e.target)) open = false;
  }

  function onWindowKey(e) {
    if (!open || e.key !== 'Escape' || e.isComposing) return;
    e.preventDefault();
    open = false;
  }
</script>

<svelte:window on:click={onWindowClick} on:keydown|capture={onWindowKey} />

<div class="pg" bind:this={wrapper}>
  <button
    class="pg-btn"
    class:active={open}
    on:click|stopPropagation={() => (open = !open)}
    disabled={keys.length === 0}
    title="Show, hide or remove the pages on the canvas"
    aria-haspopup="true"
    aria-expanded={open}
  >Pages {shownCount === keys.length ? `(${keys.length})` : `(${shownCount} of ${keys.length})`} ▾</button>

  {#if open}
    <div class="pg-menu" role="menu" aria-label="Pages on the canvas">
      <div class="pg-head">
        <span>Show</span>
        <button class="pg-mini" on:click={() => showAllPages(true, keys)} disabled={shownCount === keys.length}>All</button>
        <button class="pg-mini" on:click={() => showAllPages(false, keys)} disabled={shownCount === 0}>None</button>
      </div>
      <div class="pg-list">
        {#each books as b (b.book)}
          {@const all = b.pages.every((p) => $shownPages.has(p.key))}
          {@const some = b.pages.some((p) => $shownPages.has(p.key))}
          <label class="pg-book" title="Show or hide every page of {notebookName(b.book, $bookAliases)}">
            <input type="checkbox" checked={all} indeterminate={some && !all}
              on:change={() => setPagesShown(b.pages.map((p) => p.key), !all)} />
            {notebookName(b.book, $bookAliases)}
          </label>
          <div class="pg-pages">
            {#each b.pages as p (p.key)}
              <span class="pg-chip">
                <label title={chipTitle(b.book, p.page, $pageTags)}>
                  <input type="checkbox" checked={$shownPages.has(p.key)} on:change={() => togglePageShown(p.key)} />
                  P{p.page}
                </label>
                <button class="pg-x" on:click|stopPropagation={() => unload(b.book, p.page)}
                  title="Remove {pageLabel(b.book, p.page, $bookAliases)} from the canvas (saved data is not deleted)"
                  aria-label="Remove {pageLabel(b.book, p.page, $bookAliases)} from the canvas">✕</button>
              </span>
            {/each}
          </div>
        {/each}
      </div>
      <button class="pg-close" on:click={closeAll} title="Take every page off the canvas (asks when anything is unsaved; saved pages are untouched)">
        Close all pages
      </button>
    </div>
  {/if}
</div>

<style>
  .pg { position: relative; flex-shrink: 0; }
  .pg-btn {
    padding: 6px 10px;
    font-size: 0.75rem;
    font-family: inherit;
    border: 1px solid var(--border);
    background: var(--bg-secondary);
    color: var(--text-primary);
    border-radius: 4px;
    cursor: pointer;
    white-space: nowrap;
  }
  .pg-btn:hover:not(:disabled), .pg-btn.active { border-color: var(--accent); background: var(--bg-tertiary); }
  .pg-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  /* Opens upward: the bar sits at the bottom of the canvas panel. */
  .pg-menu {
    position: absolute;
    bottom: calc(100% + 6px);
    left: 0;
    z-index: 200;
    min-width: 240px;
    max-width: 380px;
    padding: 6px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
  }
  .pg-head { display: flex; align-items: center; gap: 6px; padding: 2px 4px 6px; font-size: 0.7rem; color: var(--text-secondary); }
  .pg-head span { margin-right: auto; }
  .pg-mini {
    padding: 2px 8px;
    font-size: 0.68rem;
    font-family: inherit;
    border: 1px solid var(--border);
    border-radius: 3px;
    background: var(--bg-tertiary);
    color: var(--text-primary);
    cursor: pointer;
  }
  .pg-mini:disabled { opacity: 0.45; cursor: not-allowed; }
  .pg-list { max-height: 260px; overflow-y: auto; }
  .pg-book { display: flex; align-items: center; gap: 5px; padding: 4px; font-size: 0.75rem; font-weight: 600; cursor: pointer; }
  .pg-pages { display: flex; flex-wrap: wrap; gap: 3px; padding: 0 4px 6px 22px; }
  .pg-chip { display: inline-flex; align-items: center; background: var(--bg-tertiary); border-radius: 3px; font-size: 0.7rem; }
  .pg-chip label { display: flex; align-items: center; gap: 3px; padding: 2px 4px; cursor: pointer; }
  .pg-x { padding: 1px 5px 2px 2px; background: none; border: none; color: var(--text-secondary); font-size: 0.62rem; cursor: pointer; }
  .pg-x:hover { color: var(--destructive); }
  .pg-close {
    display: block;
    width: 100%;
    margin-top: 4px;
    padding: 7px 9px;
    text-align: left;
    font-size: 0.75rem;
    font-family: inherit;
    background: transparent;
    border: none;
    border-top: 1px solid var(--border);
    color: var(--text-primary);
    cursor: pointer;
  }
  .pg-close:hover { background: var(--bg-tertiary); color: var(--destructive); }
</style>
