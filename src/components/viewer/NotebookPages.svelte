<!--
  NotebookPages.svelte — one notebook's pages as thumbnails (reading-first
  package E): what a notebook card, a Notebook search result and the
  breadcrumb's notebook crumb open. The tiles, tag filter and select mode are
  the shared PageGrid (v3.1.0). "Go to page…" is the pane toolbar's
  (BookViewer goToPage, resolveGoToPage), as in the reader.

  A volume ("390v2") is its own notebook with its own pages; suffixed pages
  (P151b) sit after their integer page. Thumbnails load only when on screen
  (PageThumb).

  Sort (v3.10.0): Last written (last written day, newest first; the default), Page ↑
  or Page ↓ (lib/library-home.js sortPageTiles), kept per viewer. It orders the
  grid only: the reader still turns through the notebook in page order.

  v4.0.0 (V4-21): the summary says "✓ 40 transcribed · ↻ 12 to relink · Relink all…"
  (lib/library-contents.js toRelinkCount); Relink all… opens Relink old transcripts
  scoped to this notebook (RelinkOldDialog `book`).
-->
<script>
  import { onMount } from 'svelte';
  import {
    pagesByBook, bookAliases, libraryPageDates, ensureTimelineLoaded, notebookPageSort, setNotebookPageSort
  } from '$stores';
  import { notebookName, volumeLabel } from '$utils/formatting.js';
  import { pageTiles, writtenRange, sortPageTiles, PAGE_SORT_ORDERS } from '$lib/library-home.js';
  import { plural } from '$lib/plural.js';
  import PageGrid from '../tags/PageGrid.svelte';
  import { timelineIndex } from '$stores/timeline.js';
  import { toRelinkCount } from '$lib/library-contents.js';
  import RelinkOldDialog from '../dialog/RelinkOldDialog.svelte';

  /** Book key. */
  export let book;
  /** (record) => void */
  export let onOpen = () => {};

  $: records = $pagesByBook[book] || [];
  $: tiles = sortPageTiles(pageTiles(records, book, $libraryPageDates), $notebookPageSort);
  // The volume shows as a chip, so the name leaves it off (v3.32.0; Vol 1 too when there's a Vol 2).
  $: name = notebookName(book, $bookAliases, { volume: false });
  $: vol = $bookAliases && volumeLabel(book); // read again when the names (and known volumes) change
  $: transcribed = tiles.filter((t) => t.transcribed).length;
  $: firsts = tiles.map((t) => t.first).filter(Boolean).sort();
  $: lasts = tiles.map((t) => t.last).filter(Boolean).sort();
  $: range = writtenRange(firsts[0], lasts[lasts.length - 1]);
  $: toRelink = toRelinkCount(records, book, $timelineIndex);
  let relinkOpen = false;

  onMount(ensureTimelineLoaded);
</script>

<div class="np">
  <div class="np-head">
    <h2>{name}</h2>
    {#if vol}<span class="np-vol">{vol}</span>{/if}
    <span class="np-sum">
      {[`${tiles.length} ${plural(tiles.length, 'page')}`, `✓ ${transcribed} transcribed`, range].filter(Boolean).join(' · ')}
      {#if toRelink}
        · <span title="Transcribed pages whose lines aren’t linked to their ink yet">↻ {toRelink} to relink</span> ·
        <button type="button" class="np-relink" on:click={() => (relinkOpen = true)}
          title="Link these pages' lines to their ink, keeping the text (preview first)">Relink all…</button>
      {/if}
    </span>
    {#if tiles.length > 1}
      <div class="np-sort" role="group" aria-label="Sort pages">
        {#each PAGE_SORT_ORDERS as o (o.id)}
          <button type="button" class:on={$notebookPageSort === o.id} aria-pressed={$notebookPageSort === o.id}
            title={o.title} on:click={() => setNotebookPageSort(o.id)}>{o.label}</button>
        {/each}
      </div>
    {/if}
  </div>

  <PageGrid {tiles} origin={{ kind: 'notebook', book }} filterKey="nb:{book}" {onOpen} />
</div>

<RelinkOldDialog bind:open={relinkOpen} {book} />

<style>
  .np { flex: 1; overflow-y: auto; padding: 18px 24px 24px; }
  .np-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px 12px; margin-bottom: 16px; }
  .np-head h2 { margin: 0; font-size: 18px; font-weight: 600; color: var(--text); }
  .np-vol {
    padding: 1px 7px;
    border-radius: 0;
    background: var(--select);
    color: var(--link);
    font-size: 12px;
    font-weight: 600;
  }
  .np-sum { font-size: 13px; color: var(--text-soft); }
  .np-relink { padding: 0; border: none; background: none; color: var(--link); font-size: 13px; cursor: pointer; }
  .np-relink:hover { text-decoration: underline; }
  .np-sort { margin-left: auto; display: flex; }
  .np-sort button {
    padding: 3px 10px;
    color: var(--text-soft);
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
    background: none;
    border: none;
    border-bottom: 2px solid var(--rule);
  }
  .np-sort button:hover:not(.on) { background: var(--hover); color: var(--text); }
  .np-sort button.on { background: none; color: var(--text); font-weight: 600; border-bottom-color: var(--text); }

</style>
