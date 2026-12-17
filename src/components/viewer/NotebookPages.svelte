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
  import MarginPage from '../ui/MarginPage.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import Icon from '../ui/Icon.svelte';
  import { bookTypes } from '$stores/book-types.js';
  import { bookTypeOf } from '$lib/book-types.js';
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
  $: type = bookTypeOf(book, $bookTypes);
  $: transcribed = tiles.filter((t) => t.transcribed).length;
  $: firsts = tiles.map((t) => t.first).filter(Boolean).sort();
  $: lasts = tiles.map((t) => t.last).filter(Boolean).sort();
  $: range = writtenRange(firsts[0], lasts[lasts.length - 1]);
  $: toRelink = toRelinkCount(records, book, $timelineIndex);
  let relinkOpen = false;

  onMount(ensureTimelineLoaded);
</script>

<div class="np"><MarginPage margin={48}><div class="np-in">
  <div class="np-head">
    <h2>{name}</h2>
    {#if vol}<span class="np-vol">{vol}</span>{/if}
    <span class="np-sum">
      {[type, `${tiles.length} ${plural(tiles.length, 'page')}`, `${transcribed} transcribed`, range].filter(Boolean).join(' · ')}
      {#if toRelink}
        <span class="np-torelink" title="Transcribed pages whose lines aren’t linked to their ink yet"><Icon name="refresh" size={14} />{toRelink} to relink</span>
        <button type="button" class="np-relink" on:click={() => (relinkOpen = true)}
          title="Link these pages' lines to their ink, keeping the text (preview first)">Relink all…</button>
      {/if}
    </span>
    {#if tiles.length > 1}
      <span class="np-sort">
        <Segmented label="Sort pages" items={PAGE_SORT_ORDERS} value={$notebookPageSort} onChange={setNotebookPageSort} />
      </span>
    {/if}
  </div>

  <PageGrid {tiles} origin={{ kind: 'notebook', book }} filterKey="nb:{book}" {onOpen} />
</div></MarginPage></div>

<RelinkOldDialog bind:open={relinkOpen} {book} />

<style>
.np { flex: 1; min-height: 0; overflow-y: auto; }
  .np-in { padding: 16px 24px 32px calc(var(--margin-col) + 24px); }
  .np-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 14px; margin-bottom: 10px; }
  h2 { font-size: 23px; font-weight: 600; line-height: 36px; }
  .np-vol { font-family: var(--font-head); font-size: 18px; font-weight: 600; }
  .np-sum { font-size: 13.5px; color: var(--text-soft); }
  .np-torelink { display: inline-flex; align-items: center; gap: 5px; margin: 0 6px 0 12px; color: var(--attention); vertical-align: bottom; }
  .np-relink { padding: 0; border: none; background: none; color: var(--link); font-size: 13.5px; cursor: pointer; }
  .np-relink:hover { text-decoration: underline; }
  .np-sort { margin-left: auto; }
</style>
