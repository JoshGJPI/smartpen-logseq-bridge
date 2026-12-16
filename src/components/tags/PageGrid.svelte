<!--
  PageGrid.svelte — a Library page grid over any list of pages (v3.1.0 page
  tags; mockups 3 and 5): one notebook's pages (NotebookPages), a tag's pages
  or the Untagged pages (TagPages).

  Above the tiles, the tag filter row (TagFilterRow: tags in THIS grid, Any |
  All) and Select. Select mode ticks pages (shift-click ticks a range in the
  order shown) and brings up the bulk bar (BulkTagBar). The filter is kept per
  grid for the session (`gridFilters`, v3.2.0), so coming back from the reader
  finds it as it was; selection is per visit. Opening a page is the caller's
  (onOpen → BookViewer's guarded openFromGrid) and carries the pages shown as
  a reading sequence (buildSequence), so the reader can turn through them in
  Tag order. Tiles read tags from the store; thumbnails load only on screen
  (PageThumb).
-->
<script>
  import { pageTags } from '$stores/tags.js';
  import { bookAliases, savedPages, isScanning, gridFilters, setGridFilter } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import { pendingSuggestions, ensureSuggestionScan } from '$stores/tag-suggestions.js';
  import { notebookName } from '$utils/formatting.js';
  import { recordTagKey, filterByTags, filterChoices, rankFilterChoices } from '$lib/tags.js';
  import { buildSequence } from '$lib/viewer/reading-order.js';
  import { plural } from '$lib/plural.js';
  import { modalOpen } from '$lib/left-panel.js';
  import TagFilterRow from './TagFilterRow.svelte';
  import BulkTagBar from './BulkTagBar.svelte';
  import PageTile from './PageTile.svelte';

  /** `pageTiles()` entries: `{ record, pageId, first, last, days, transcribed }` */
  export let tiles = [];
  /** Name each page's notebook on its label (a grid across notebooks). */
  export let showNotebook = false;
  /** Where these pages come from (a SequenceOrigin): `{ kind: 'notebook', book }`, `{ kind: 'tag', tag }`, `{ kind: 'untagged' }`. */
  export let origin = null;
  /** Session key for this grid's filter in `gridFilters`. */
  export let filterKey = '';
  /** (record, sequence) => void: sequence is null when Tag order would equal Book order. */
  export let onOpen = () => {};
  export let emptyText = 'No pages.';
  /** A tag's own page (v3.14.0): every page has this tag, so it is left out of the
      filter and off the tiles, which then show what else each page is tagged. */
  export let hideTag = null;

  const NO_FILTER = { chosen: [], mode: 'any' };
  let selecting = false;
  let selected = new Set();
  let anchor = null;

  // Amber dots need the suggestion pass (stored transcripts only, cached).
  $: if ($savedPages && !$isScanning) ensureSuggestionScan();

  $: items = tiles.map((t) => {
    const key = recordTagKey(t.record);
    const all = $pageTags[key] || [];
    return { ...t, key, tags: hideTag ? all.filter((x) => x !== hideTag) : all };
  });
  $: filter = (filterKey && $gridFilters[filterKey]) || NO_FILTER;
  $: chosen = filter.chosen;
  $: mode = filter.mode;
  // A chosen tag that no page here carries any more drops out of the filter
  // (not while the grid is empty: a scan in progress is not a retag).
  $: if (items.length && chosen.some((c) => !items.some((it) => it.tags.includes(c)))) {
    setFilter(chosen.filter((c) => items.some((it) => it.tags.includes(c))), mode);
  }
  $: shown = filterByTags(items, chosen, mode);
  $: choices = rankFilterChoices(filterChoices(items, chosen, mode), items);
  $: hasTags = items.some((it) => it.tags.length);
  $: selectedKeys = shown.filter((it) => selected.has(it.key)).map((it) => it.key);

  // `$:` so a names bump (a new Vol 2 relabels Vol 1) redraws the markup that calls it (v3.32.0).
  $: nameOf = (book) => notebookName(book, $bookAliases);

  function setFilter(nextChosen, nextMode) {
    setGridFilter(filterKey, { chosen: nextChosen, mode: nextMode });
  }

  function toggleTag(tag) {
    setFilter(chosen.includes(tag) ? chosen.filter((t) => t !== tag) : [...chosen, tag], mode);
  }

  function click(e, i) {
    const it = shown[i];
    if (!selecting) {
      return onOpen(it.record, buildSequence({ records: shown.map((s) => s.record), origin, chosen, mode }));
    }
    const next = new Set(selected);
    if (e.shiftKey && anchor != null && shown[anchor]) {
      const [a, b] = [Math.min(anchor, i), Math.max(anchor, i)];
      for (let k = a; k <= b; k++) next.add(shown[k].key);
    } else {
      if (next.has(it.key)) next.delete(it.key);
      else next.add(it.key);
      anchor = i;
    }
    selected = next;
  }

  function setSelecting(on) {
    selecting = on;
    selected = new Set();
    anchor = null;
  }

  function onKey(e) {
    if (e.key === 'Escape' && selecting && !e.defaultPrevented && !modalOpen()) {
      e.preventDefault();
      setSelecting(false);
    }
  }
</script>

<svelte:window on:keydown={onKey} />

<div class="pg">
  {#if items.length}
    <div class="pg-bar">
      {#if hasTags || chosen.length}
        <div class="pg-filter">
          <TagFilterRow {choices} {chosen} {mode} label={hideTag ? 'Also tagged' : 'Filter'} onToggle={toggleTag} onMode={(m) => setFilter(chosen, m)} onClear={() => setFilter([], mode)} />
        </div>
      {:else}
        <span class="grow"></span>
      {/if}
      {#if chosen.length}<span class="pg-count">{shown.length} of {items.length} {plural(items.length, 'page')}</span>{/if}
      <button type="button" class="pg-sel" class:on={selecting} aria-pressed={selecting} disabled={!$dataFolderReady} on:click={() => setSelecting(!selecting)}>
        {selecting ? `Selecting ${selectedKeys.length} · Done` : '✓ Select pages'}
      </button>
    </div>
  {/if}

  {#if shown.length}
    <div class="pg-grid">
      {#each shown as it, i (it.key)}
        <PageTile
          tile={it}
          notebook={showNotebook ? nameOf(it.record.book) : ''}
          {hideTag}
          {selecting}
          selected={selected.has(it.key)}
          pending={!!$pendingSuggestions.get(it.key)}
          onClick={(e) => click(e, i)}
        />
      {/each}
    </div>
  {:else}
    <p class="pg-empty">{items.length ? 'No page here has all of these tags.' : emptyText}</p>
  {/if}

  {#if selecting}
    <BulkTagBar
      keys={selectedKeys}
      disabled={!$dataFolderReady}
      onSelectAll={() => (selected = new Set(shown.map((it) => it.key)))}
      onDone={() => setSelecting(false)}
    />
  {/if}
</div>

<style>
  .pg { display: flex; flex-direction: column; min-width: 0; }
  .pg-bar { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 12px; }
  .pg-filter { flex: 1; min-width: 0; }
  .grow { flex: 1; }
  .pg-count { align-self: center; font-size: 12px; color: var(--text-soft); white-space: nowrap; }
  .pg-sel {
    flex-shrink: 0;
    padding: 5px 12px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text-soft);
    font-size: 12px;
    cursor: pointer;
  }
  .pg-sel:hover:not(:disabled) { background: var(--hover); }
  .pg-sel.on { border-color: var(--link); color: var(--link); background: var(--select); }
  .pg-sel:disabled { opacity: 0.5; cursor: default; }
  .pg-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 12px;
  }
  .pg-empty { margin: 30px 0; text-align: center; color: var(--text-soft); font-size: 13px; }
</style>
