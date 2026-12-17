<!--
  StrokeList.svelte - the Editor's "On canvas" tab (v4.0.0, V4-22; tab id
  `strokes`, the label is LeftPanel's). Under each notebook's name, one row per page on the canvas
  (StrokePageCard): show / hide tick (the same shownPages store as the bottom
  bar's Pages), what it is about, unsaved counts, tags, Load missing strokes and Remove from
  canvas ✕. A row opens to its strokes; clicking one selects it.
-->
<script>
  import { strokes } from '$stores/strokes.js';
  import { selectionCount } from '$stores/selection.js';
  import { pendingChanges } from '$stores/pending-changes.js';
  import { shownPages, showAllPages } from '$stores/canvas-pages.js';
  import { pageTags } from '$stores/tags.js';
  import { canvasPageRows } from '$lib/canvas-pages.js';
  import { plural } from '$lib/plural.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { log } from '$stores/ui.js';
  import { pageLabel, notebookName } from '$utils/formatting.js';
  import { savedPages } from '$stores/saved-pages.js';
  import { pageTitleFromText } from '$lib/viewer/pages-panel.js';
  import { getPage } from '$lib/storage/local-store.js';
  import { importStrokesFromFolder } from '$lib/storage/load-page.js';
  import StrokePageCard from './StrokePageCard.svelte';

  $: rows = canvasPageRows($strokes, { changes: $pendingChanges, shown: $shownPages, tags: $pageTags });
  $: shownCount = rows.filter((r) => r.shown).length;
  $: keys = rows.map((r) => r.key);

  // What each saved page is about (its first transcript line, as in the Library's Pages panel), from the scan records.
  $: records = new Map($savedPages.map((r) => [`${r.book}/${r.pageId ?? r.page}`, r]));
  $: titles = new Map(rows.map((r) => [r.key, pageTitleFromText(records.get(r.pageId)?.transcriptionText)]));

  let loadingAll = false;

  // Load missing strokes for every page on the canvas, one page at a time
  // (the same import as each card's button).
  async function loadAllMissing() {
    loadingAll = true;
    let imported = 0;
    let unsaved = 0;
    try {
      for (const row of rows) {
        const name = pageLabel(row.book, row.page, $bookAliases);
        try {
          const doc = await getPage(row.book, row.page);
          if (!doc) { unsaved++; continue; }
          const res = await importStrokesFromFolder({ book: row.book, page: row.page, pageDoc: doc });
          if (res?.success) imported += res.imported || 0;
        } catch (e) {
          log(`${name}: could not load missing strokes (${e?.message || e})`, 'error');
        }
      }
      log(
        imported
          ? `Loaded ${imported} missing ${plural(imported, 'stroke')}`
          : 'Every saved stroke is already on the canvas',
        'info'
      );
      if (unsaved) log(`${unsaved} ${plural(unsaved, 'page')} not saved in the data folder yet`, 'info');
    } finally {
      loadingAll = false;
    }
  }
</script>

<div class="oc">
  {#if rows.length === 0}
    <p class="oc-empty">Nothing on the canvas. Load a day from the Timeline, or a page from the Library or the Pages tab.</p>
  {:else}
    <div class="oc-head">
      <span>
        {rows.length} {plural(rows.length, 'page')} · {$strokes.length} {plural($strokes.length, 'stroke')}{$selectionCount ? ` · ${$selectionCount} selected` : ''}
      </span>
      <button class="oc-load" on:click={loadAllMissing} disabled={!$dataFolderReady || loadingAll}
        title={$dataFolderReady ? 'Add the saved strokes every page on the canvas is missing' : 'Pick a data folder first'}>
        {loadingAll ? 'Loading…' : 'Load all missing'}
      </button>
      <span class="oc-show">
        Show
        <button on:click={() => showAllPages(true, keys)} disabled={shownCount === rows.length}>all</button>
        <button on:click={() => showAllPages(false, keys)} disabled={shownCount === 0}>none</button>
      </span>
    </div>
    <div class="oc-rows">
      {#each rows as row, i (row.key)}
        {#if row.book !== rows[i - 1]?.book}<h3 class="oc-book">{notebookName(row.book, $bookAliases)}</h3>{/if}
        <StrokePageCard {row} title={titles.get(row.key)} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .oc { display: flex; flex-direction: column; gap: 6px; height: 100%; min-height: 0; }
  .oc-empty { margin: 16px 8px; font-size: 13px; color: var(--text-soft); text-align: center; }
  .oc-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 2px 8px; font-size: 13px; color: var(--text-soft); }
  .oc-head button { white-space: nowrap; }
  .oc-show { display: flex; align-items: center; gap: 2px; }
  .oc-load,
  .oc-show button {
    padding: 3px 6px;
    font-size: 13px;
    border: none;
    border-radius: var(--radius);
    background: none;
    color: var(--link);
    cursor: pointer;
  }
  .oc-head button:hover:not(:disabled) { background: var(--hover); }
  .oc-head button:disabled { color: var(--text-soft); opacity: 0.6; cursor: default; }
  .oc-book { margin: 0; padding: 12px 0 4px; font-size: 15px; font-weight: 600; }
  .oc-book:first-child { padding-top: 2px; }
  /* Edge to edge, so the rules cross the panel (LeftPanel pads 14px). */
  .oc-rows { display: flex; flex-direction: column; margin: 0 -14px; padding: 0 14px; overflow-y: auto; min-height: 0; }
</style>
