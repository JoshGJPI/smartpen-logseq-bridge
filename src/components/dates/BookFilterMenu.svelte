<!--
  BookFilterMenu.svelte — which notebooks the date features count.

  One shared filter (`timelineExcludedBooks`): the Timeline's strip, tallies and
  feed, and every date load into the Editor read through it, so what the feed
  shows is what a load brings in. In the Timeline's head.

  Each row shows the book's strokes inside the selected range, so it's clear
  which books a change would actually affect. "Only" narrows to one book in a
  click — the common case of "just my meeting notes".

  The Type picker (v3.15.0, BookTypeFilterSelect) narrows the rows to one
  notebook type; it is the same filter as the Library home's.

  The tag column (v3.25.0, TagFilterColumn) narrows further to pages with any
  ticked tag, and lists only tags found in the notebooks left in.

  v4.0.0 (TL-03): a "Reset all" footer clears notebooks, type and tags at once
  (clearTimelineFilters, the chips' Clear filters), and "Only" shows faintly on
  every row instead of appearing only on hover.
-->
<script>
  import { tick } from 'svelte';
  import TextButton from '../ui/TextButton.svelte';
  import {
    timelineBooks, timelineExcludedBooks, setBookIncluded, includeAllBooks, includeOnlyBook
  } from '$stores/timeline.js';
  import { bookAliases } from '$stores';
  import { notebookName } from '$utils/formatting.js';
  import { bookTypeFilter, bookTypeNames } from '$stores/book-types.js';
  import { typeFilterLabel } from '$lib/book-types.js';
  import BookTypeFilterSelect from '../books/BookTypeFilterSelect.svelte';
  import TagFilterColumn from './TagFilterColumn.svelte';
  import { timelineTagFilter, timelineScoping, timelineFiltering, clearTimelineFilters } from '$stores/timeline.js';
  import { tagInfo } from '$stores/tags.js';
  import { tagLabel } from '$lib/tags.js';
  import { timelineFilterChips } from '$stores/timeline.js';
  import { filterButtonLabel } from '$lib/timeline-filters.js';
  import { popoverBounds, horizontalShift, roomWidth } from '$lib/menu-placement.js';

  let open = false;
  let root;
  let menu;
  /** Sideways nudge (px) that keeps the open menu inside its pane (and the window). */
  let shift = 0;
  /** Width cap (px) when the pane is narrower than the menu; null = the stylesheet's. */
  let maxWidth = null;

  async function toggle() {
    open = !open;
    shift = 0;
    maxWidth = null;
    if (!open) return;
    await tick();
    place();
  }

  /** Fit the open menu inside the area its pane shows (lib/menu-placement.js): cap, then nudge. */
  async function place() {
    if (!open || !menu) return;
    const bounds = popoverBounds(root);
    const room = roomWidth(bounds);
    maxWidth = room > 0 && menu.offsetWidth > room ? room : null;
    shift = 0;
    await tick();
    shift = horizontalShift(menu?.getBoundingClientRect(), bounds);
  }

  $: books = $timelineBooks;
  $: excluded = $timelineExcludedBooks;
  $: includedCount = books.filter((b) => !excluded.has(b.book)).length;
  $: filtering = includedCount < books.length;
  $: booksLabel = !filtering ? 'All notebooks' : `${includedCount} of ${books.length} notebooks`;
  $: tagCount = $timelineTagFilter.size;
  $: tagsLabel = tagCount === 0 ? '' : tagCount === 1
    ? ` · ${tagLabel([...$timelineTagFilter][0], $tagInfo)}` : ` · ${tagCount} tags`;
  // "Filter (n)", n = the chips under the head (V4-11); the long form stays in the tooltip.
  $: label = filterButtonLabel($timelineFilterChips.length);
  $: longLabel = ($bookTypeFilter ? `${typeFilterLabel($bookTypeFilter)} · ${booksLabel}` : booksLabel) + tagsLabel;
  $: typed = !!$bookTypeFilter || $bookTypeNames.length > 0;

  function onWindowClick(event) {
    if (open && root && !root.contains(event.target)) open = false;
  }

  function onWindowKey(event) {
    if (open && event.key === 'Escape') { open = false; event.preventDefault(); }
  }
</script>

<svelte:window on:click={onWindowClick} on:keydown={onWindowKey} on:resize={place} />

<div class="bf" class:filtering={filtering || !!$bookTypeFilter || tagCount > 0} bind:this={root}>
  <TextButton caret aria-haspopup="true" aria-expanded={open} on:click={toggle} disabled={books.length === 0 && !typed} title={longLabel}>
    <span class="bf-label">{label}{#if $timelineScoping > 0}<span class="bf-busy" title="Reading tagged pages to count only their tagged blocks">, narrowing…</span>{/if}</span>
  </TextButton>

  {#if open}
    <div class="bf-menu" role="group" aria-label="Notebooks and tags to include" bind:this={menu}
      style={`${shift ? `transform: translateX(${shift}px);` : ''}${maxWidth ? `max-width: ${maxWidth}px;` : ''}`}>
      {#if typed}
        <div class="bf-type"><BookTypeFilterSelect theme="light" label="Notebook type" /></div>
      {/if}
      <div class="bf-cols">
      <div class="bf-books">
      <div class="bf-top">
        <span>Include notebooks</span>
        <button type="button" class="bf-link" on:click={includeAllBooks} disabled={!filtering}>All</button>
      </div>
      {#each books as b (b.book)}
        <div class="bf-row" class:quiet={b.inRange === 0}>
          <label>
            <input type="checkbox" checked={!excluded.has(b.book)}
              on:change={(e) => setBookIncluded(b.book, e.currentTarget.checked)} />
            <span class="bf-name">{notebookName(b.book, $bookAliases)}</span>
          </label>
          <em title="Strokes in the selected range">{b.inRange ? b.inRange.toLocaleString() : '—'}</em>
          <button type="button" class="bf-link only" on:click={() => includeOnlyBook(b.book)}
            title="Show only this notebook">Only</button>
        </div>
      {/each}
      {#if books.length === 0}
        <p class="bf-note">No notebooks of this type.</p>
      {/if}
      </div>
      <TagFilterColumn />
      </div>
      <p class="bf-note">Notebook counts are strokes, tag counts pages, in the selected range. Ticked tags show only the blocks under them, on pages with any of them. Applies to the Timeline and to loads into the Editor. The notebooks left out are kept from last time.</p>
      <div class="bf-foot">
        <button type="button" class="bf-reset" on:click={clearTimelineFilters}
          disabled={!$timelineFiltering} title="Every notebook, every type, no tag">Reset all</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .bf { position: relative; }

  .filtering .bf-label { color: var(--link); font-weight: 600; }
  .bf-busy { font-weight: 400; }

  .bf-menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 20;
    width: 520px;
    max-width: calc(100vw - 32px);
    padding: 8px 0;
    background: var(--paper);
    border: 1px solid var(--rule);
    color: var(--text);
    box-shadow: var(--shadow-menu);
  }

  .bf-cols { display: grid; grid-template-columns: 1fr 1fr; max-height: 340px; }
  .bf-books { overflow-y: auto; min-height: 0; }
  .bf-cols > :global(.tf) { border-left: 1px solid var(--rule); max-height: 340px; }

  .bf-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2px 12px 6px;
    font-size: 12px;
  }

  .bf-type { padding: 0 12px 8px; margin-bottom: 6px; border-bottom: 1px solid var(--rule); }

  .bf-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 12px;
    font-size: 13px;
  }

  .bf-row label {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
    cursor: pointer;
  }

  .bf-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bf-row em { font-style: normal; font-size: 12px; font-variant-numeric: tabular-nums; }
  .bf-row.quiet .bf-name { color: var(--text-soft); }

  .bf-link {
    background: none;
    border: none;
    padding: 0 2px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .bf-link:disabled { opacity: 0.4; cursor: default; }
  /* Faint until the row is pointed at, so it can be found without hovering (TL-03). */
  .bf-link.only { color: var(--text-soft); }
  .bf-row:hover .bf-link.only,
  .bf-row:focus-within .bf-link.only,
  .bf-link.only:focus-visible { color: var(--link); }

  .bf-foot { display: flex; justify-content: flex-end; padding: 8px 12px 2px; margin-top: 6px; border-top: 1px solid var(--rule); }
  .bf-reset { padding: 3px 12px; border-radius: var(--radius); font-size: 12px; font-weight: 600; cursor: pointer; }
  .bf-reset:disabled { opacity: 0.45; cursor: default; }
  .bf-reset { background: var(--paper); border: 1px solid var(--rule); color: var(--link); }
  .bf-reset:hover:not(:disabled) { background: var(--hover); }

  .bf-note { margin: 6px 12px 0; font-size: 12px; line-height: 1.4; }

  .bf-top, .bf-row em, .bf-note { color: var(--text-soft); }
  .bf-row:hover { background: var(--page); }
  .bf-link, .bf-cols :global(.bf-link) { color: var(--link); }
  .bf-cols :global(.bf-top) { color: var(--text-soft); }
</style>
