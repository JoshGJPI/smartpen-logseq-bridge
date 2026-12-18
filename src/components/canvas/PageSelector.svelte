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
  import Icon from '../ui/Icon.svelte';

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

<div class="eb-pop" bind:this={wrapper}>
  <button
    class="eb-btn"
    class:on={open}
    on:click|stopPropagation={() => (open = !open)}
    disabled={keys.length === 0}
    title="Show, hide or remove the pages on the canvas"
    aria-haspopup="true"
    aria-expanded={open}
  >Pages {shownCount === keys.length ? `(${keys.length})` : `(${shownCount} of ${keys.length})`}<Icon name="down" size={14} /></button>

  {#if open}
    <div class="eb-menu up right pg-menu" role="menu" aria-label="Pages on the canvas">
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
                  aria-label="Remove {pageLabel(b.book, p.page, $bookAliases)} from the canvas"><Icon name="close" size={14} /></button>
              </span>
            {/each}
          </div>
        {/each}
      </div>
      <button class="eb-item pg-close" on:click={closeAll} title="Take every page off the canvas (asks when anything is unsaved; saved pages are untouched)">
        Close all pages
      </button>
    </div>
  {/if}
</div>

<style>
  .pg-menu { width: 360px; max-width: calc(100vw - 80px); }
  .pg-head { display: flex; align-items: center; gap: 4px; padding: 2px 4px 5px 9px; font-size: 12px; color: var(--text-soft); }
  .pg-head span { margin-right: auto; }
  .pg-mini { padding: 2px 8px; border: none; border-radius: var(--radius); background: none; color: var(--link); font-size: 12.5px; cursor: pointer; }
  .pg-mini:hover:not(:disabled) { background: var(--hover); }
  .pg-mini:disabled { color: var(--text-soft); opacity: 0.6; cursor: default; }
  /* Room for a few dozen sheets before it scrolls. */
  .pg-list { max-height: min(55vh, 460px); overflow-y: auto; }
  .pg-book { display: flex; align-items: center; gap: 7px; padding: 6px 9px 4px; border-top: 1px solid var(--rule-soft); font-size: 13px; font-weight: 600; cursor: pointer; }
  .pg-pages { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 0 4px; padding: 0 4px 7px 28px; }
  .pg-chip { display: inline-flex; align-items: center; font-family: var(--font-mono); font-size: 13px; }
  .pg-chip label { display: flex; align-items: center; gap: 5px; padding: 3px 0; cursor: pointer; }
  .pg-menu input { margin: 0; accent-color: var(--link); }
  .pg-x { display: inline-flex; padding: 4px; border: none; background: none; color: var(--text-soft); cursor: pointer; }
  .pg-x:hover { color: var(--destructive); }
  .pg-close { border-top: 1px solid var(--rule-soft); border-radius: 0; }
  .pg-close:hover { color: var(--destructive); }
</style>
