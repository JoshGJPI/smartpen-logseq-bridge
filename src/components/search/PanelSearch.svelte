<!--
  PanelSearch.svelte — the left panel's Search tab (v4.1.0): every page the header search matches,
  kept open beside the page, in any destination. Replaces Transcripts → Search (the Editor's only).

  Same query language and the same index as the header (runSearch over stores/search-context.js),
  pages only and uncapped (`limits: { pages: Infinity }`), ranked best match first (words matched, then
  whole words, then most recent; a date-only query lists that day's pages by ink, a facet-only one the
  newest first). Opened by the header's "See all" row / Ctrl Enter with its text, Ctrl+Shift+F in the
  Editor and the Transcripts tab's link; ✕ closes the tab (stores/ui.js closePanelSearch).

  A card opens the page in the reader with its line lit (openPageInLibrary, so the discard prompt is
  asked); Open in Editor loads it onto the canvas (load-into-editor.js). The page open in the reader is
  marked. Nothing here reads a page except the thumbnails on screen.
-->
<script>
  import { onDestroy, onMount, tick } from 'svelte';
  import {
    panelSearch, panelSearchFocus, closePanelSearch, openPageInLibrary, focusReaderLine,
    viewerSelection, canvasPageKeys, bookAliases, searchDates, globalSearchIndex, ensureTimelineLoaded
  } from '$stores';
  import { searchContext } from '$stores/search-context.js';
  import { parseSearchQuery } from '$lib/search-query.js';
  import { runSearch, snippetHtml } from '$lib/global-search.js';
  import { writtenRange, pageKeyOf } from '$lib/library-home.js';
  import { loadPageIntoEditor } from '$lib/viewer/load-into-editor.js';
  import { plural } from '$lib/plural.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import PageThumb from '../viewer/PageThumb.svelte';

  const DEBOUNCE_MS = 150;
  const FACETS = ['person:', 'topic:', 'project:', 'is:job', 'has:sketch'];
  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

  let input;
  let query = parseSearchQuery($panelSearch.text);
  let timer;
  let loadingKey = null;

  $: schedule($panelSearch.text);
  function schedule(t) {
    clearTimeout(timer);
    timer = setTimeout(() => (query = parseSearchQuery(t)), DEBOUNCE_MS);
  }
  $: results = runSearch(query, { ...$searchContext, limits: { pages: Infinity } });
  $: pages = results.pages;
  $: typed = $panelSearch.text.trim() !== '';
  $: settled = parseSearchQuery($panelSearch.text).raw === query.raw;
  $: openKey = $viewerSelection ? pageKeyOf($viewerSelection.book, $viewerSelection.pageId) : null;
  $: orderNote = query.tokens.length ? 'best match first' : query.days.length ? 'most ink first' : 'newest first';

  let lastFocus = $panelSearchFocus;
  $: if ($panelSearchFocus !== lastFocus) {
    lastFocus = $panelSearchFocus;
    focusInput();
  }
  async function focusInput() {
    await tick();
    input?.focus();
    input?.select();
  }

  onMount(() => { ensureTimelineLoaded(); focusInput(); });
  onDestroy(() => clearTimeout(timer));

  function written(r) {
    const d = $searchDates.get(pageKeyOf(r.book, idOf(r)));
    return d ? writtenRange(d.first, d.last) : '';
  }

  async function openPage(r) {
    const pageId = idOf(r);
    if ((await openPageInLibrary(r.book, pageId)) === 'cancelled') return;
    if (query.tokens.length) focusReaderLine(r.book, pageId, query.tokens);
  }

  async function openInEditor(r) {
    loadingKey = pageKeyOf(r.book, idOf(r));
    try { await loadPageIntoEditor(r); } finally { loadingKey = null; }
  }

  function insertFacet(f) {
    panelSearch.update((s) => ({ ...s, text: f }));
    tick().then(() => { input.focus(); input.setSelectionRange(f.length, f.length); });
  }

  function onKey(e) {
    if (e.key === 'Escape' && $panelSearch.text) {
      e.preventDefault();
      panelSearch.update((s) => ({ ...s, text: '' }));
    } else if (e.key === 'Enter' && pages.length) {
      e.preventDefault();
      if (e.shiftKey) openInEditor(pages[0].record); else openPage(pages[0].record);
    }
  }
</script>

<div class="ps">
  <div class="ps-bar">
    <div class="ps-field">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
      </svg>
      <input
        bind:this={input}
        bind:value={$panelSearch.text}
        type="text"
        placeholder="Search notes, tags, dates…"
        aria-label="Search pages"
        on:keydown={onKey}
      />
      {#if typed}
        <button class="ps-icon" title="Clear (Esc)" aria-label="Clear the search"
          on:click={() => { panelSearch.update((s) => ({ ...s, text: '' })); input.focus(); }}>✕</button>
      {/if}
    </div>
    <button class="ps-close" title="Close the Search tab" aria-label="Close the Search tab" on:click={closePanelSearch}>Close</button>
  </div>

  {#if !typed}
    <p class="ps-hint">
      Search the transcripts of {$globalSearchIndex.length} {plural($globalSearchIndex.length, 'page')}, a date
      (<b>Oct 14</b>, <b>yesterday</b>) or a tag. Filters:
      {#each FACETS as f (f)}<button type="button" class="ps-facet" on:click={() => insertFacet(f)}>{f}</button>{/each}
      <br /><b>Enter</b> opens the first page · <b>Shift+Enter</b> opens it in the Editor
    </p>
  {:else if !pages.length}
    <p class="ps-hint">{settled ? `No pages match “${$panelSearch.text.trim()}”.` : 'Searching…'}</p>
  {:else}
    <div class="ps-count">{results.pagesTotal} {plural(results.pagesTotal, 'page')} · {orderNote}</div>
    <div class="ps-list" role="list">
      {#each pages as p (p.key)}
        {@const r = p.record}
        {@const onCanvas = $canvasPageKeys.has(`B${r.book}/P${idOf(r)}`)}
        <div class="ps-card" class:open={p.key === openKey} role="listitem">
          <button type="button" class="ps-main" title="Open in the Library ({pageKeyLabel(r.book, idOf(r))})" on:click={() => openPage(r)}>
            <span class="ps-thumb"><PageThumb book={r.book} pageId={idOf(r)} height="58px" /></span>
            <span class="ps-text">
              <span class="ps-title">{pageLabel(r.book, idOf(r), $bookAliases)}{#if written(r)}<span class="ps-when">{written(r)}</span>{/if}</span>
              {#if p.snippet}<span class="ps-snip">{@html snippetHtml(p.snippet, query)}</span>{/if}
            </span>
          </button>
          <button type="button" class="ps-act" disabled={onCanvas || loadingKey === p.key}
            title={onCanvas ? 'This page is already on the canvas' : 'Open this page on the Editor\'s canvas'}
            on:click={() => openInEditor(r)}>{onCanvas ? '✓ On canvas' : 'Open in Editor'}</button>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .ps { display: flex; flex-direction: column; flex: 1; min-height: 0; gap: 8px; }
  .ps-bar { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .ps-field {
    flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; padding: 5px 9px;
    border: 1px solid var(--border); border-radius: 6px; background: var(--bg-secondary); color: var(--text-secondary);
  }
  .ps-field:focus-within { border-color: var(--accent); }
  .ps-field input { flex: 1; min-width: 0; border: none; background: transparent; color: var(--text-primary); font-size: 0.82rem; outline: none; }
  .ps-field input::placeholder { color: var(--text-secondary); }
  .ps-icon, .ps-close { border: none; background: none; color: var(--text-secondary); cursor: pointer; font-size: 0.78rem; padding: 2px 4px; }
  .ps-icon:hover, .ps-close:hover { color: var(--text-primary); }
  .ps-hint { margin: 6px 2px; font-size: 0.78rem; line-height: 1.6; color: var(--text-secondary); }
  .ps-hint b { color: var(--text-primary); font-weight: 600; }
  .ps-facet { margin: 0 4px 0 0; padding: 0 6px; border: 1px solid var(--border); border-radius: 4px; background: transparent; color: var(--text-primary); font: inherit; font-size: 0.72rem; cursor: pointer; }
  .ps-count { font-size: 0.7rem; color: var(--text-secondary); flex-shrink: 0; }
  .ps-list { display: flex; flex-direction: column; gap: 6px; overflow-y: auto; min-height: 0; flex: 1; padding-right: 2px; }
  .ps-card { border: 1px solid var(--border); border-radius: 6px; padding: 6px; }
  .ps-card.open { border-color: var(--selected-line, #4a7cf7); box-shadow: inset 2px 0 0 var(--selected-line, #4a7cf7); }
  .ps-main { display: flex; gap: 9px; width: 100%; padding: 0; border: none; background: transparent; color: var(--text-primary); text-align: left; cursor: pointer; }
  .ps-main:hover .ps-title { text-decoration: underline; }
  .ps-thumb { flex: 0 0 44px; border-radius: 3px; overflow: hidden; }
  .ps-thumb :global(.thumb) { padding: 2px; }
  .ps-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .ps-title { display: flex; align-items: baseline; gap: 7px; font-size: 0.8rem; font-weight: 600; }
  .ps-when { font-size: 0.7rem; font-weight: 400; color: var(--text-secondary); white-space: nowrap; }
  .ps-snip { font-size: 0.76rem; line-height: 1.4; color: var(--text-secondary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .ps-snip :global(mark) { background: rgba(253, 224, 71, 0.3); color: var(--text-primary); border-radius: 2px; }
  .ps-act { margin: 5px 0 0 53px; padding: 2px 8px; border: 1px solid var(--border); border-radius: 5px; background: transparent; color: var(--text-secondary); font-size: 0.7rem; cursor: pointer; }
  .ps-act:hover:not(:disabled) { color: var(--text-primary); border-color: var(--text-secondary); }
  .ps-act:disabled { opacity: 0.6; cursor: default; }
</style>
