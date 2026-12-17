<!--
  PaneToolbar.svelte — one row over the reading pane (reading-first package C):
  where you are on the left, View ▾ on the right.

  Library:  Library › Notebook › P12–P13 of 48   ("Library" goes back to the notebook
            cards, "Notebook" to that notebook's page grid), then the reader's shared
            controls (the default slot: SpreadToolbar). On a page grid: Library › Notebook.
            A tag's pages, Untagged or the suggestions queue: Library › Tag: beam (v3.1.0).
            Tag order (v3.2.0): Library › Tag: beam › 3–4 of 9 ("Tag: beam" goes back to the
            grid the pages came from). The tag manager: Library › Manage tags.
  With a page open: Ink + text | Ink | Text (in View ▾ instead when the pane is narrow) and Focus (F).
  Timeline: Timeline                       (the range is in the feed's Range ▾)

  The Editor has no pane toolbar: none of the View options apply to it, and its
  canvas has its own toolbar. The crumb ellipsises before it can widen the
  page (App.svelte's `.canvas-section { min-width: 0 }` contract).
-->
<script>
  import ViewMenu from './ViewMenu.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import { readerActions } from '$stores/focus-mode.js';
  import { CONTENT_CHOICES } from '$lib/pane-toolbar.js';
  import {
    destination, viewerSelection, pagesByBook, bookAliases, backgroundsAvailable, libraryView,
    readingList, readingLabel
  } from '$stores';
  import { viewOptionsFor, pageCrumbParts } from '$lib/pane-toolbar.js';
  import { sequenceCrumb } from '$lib/viewer/reading-order.js';
  import { pageIdOf } from '$lib/viewer/page-reader.js';
  import { notebookName } from '$utils/formatting.js';

  export let contentMode = 'strokes';
  export let spread = true;
  export let hasSelection = false;
  /** Book key of the open page or page grid, else null. */
  export let openBook = null;
  export let onHome = () => {};
  /** (book) => void: that notebook's page grid. */
  export let onNotebook = () => {};
  /** Back to the grid Tag order's pages came from. */
  export let onSequence = () => {};
  export let onContent = (mode) => {};
  export let onToggleSpread = () => {};

  $: options = viewOptionsFor({
    destination: $destination,
    hasSelection,
    contentMode,
    backgroundsAvailable: $backgroundsAvailable
  });
  $: open = $destination === 'library' && openBook != null;
  $: bookLabel = open ? notebookName(openBook, $bookAliases) : '';
  $: pagesLabel = open && hasSelection && $viewerSelection ? pageCrumbParts($viewerSelection, $pagesByBook, spread) : null;
  // Tag order: where the open page sits among the tagged pages.
  $: tagOrder = open && hasSelection && $readingList.order === 'tag' && $viewerSelection;
  $: seqIndex = tagOrder
    ? $readingList.pages.findIndex((r) => String(r.book) === String($viewerSelection.book) && pageIdOf(r) === $viewerSelection.pageId)
    : -1;
  $: seqLabel = tagOrder ? sequenceCrumb(seqIndex, $readingList.pages.length, spread) : '';
  // A tag's pages, the Untagged pages or the suggestions queue (v3.1.0).
  $: viewLabel = !open && !hasSelection && $libraryView
    ? ({ tag: `Tag: ${$libraryView.tag}`, untagged: 'Untagged', suggestions: 'Suggestions', tags: 'Manage tags', tasks: 'Tasks' })[$libraryView.kind] || ''
    : '';

  function setSpread(on) {
    if (on !== spread) onToggleSpread();
  }
</script>

<div class="pane-toolbar">
<div class="pt-row">
  <nav class="crumbs" aria-label="Location">
    {#if $destination === 'library'}
      {#if seqLabel}
        <button type="button" class="crumb link" on:click={onHome} title="Back to the Library">Library</button>
        <span class="sep" aria-hidden="true">›</span>
        <button type="button" class="crumb link book" on:click={onSequence} title="Back to these pages">{$readingLabel}</button>
        <span class="sep" aria-hidden="true">›</span>
        <span class="crumb here">{seqLabel}</span>
      {:else if open}
        <button type="button" class="crumb link" on:click={onHome} title="Back to all notebooks">Library</button>
        <span class="sep" aria-hidden="true">›</span>
        {#if pagesLabel}
          <button type="button" class="crumb link book" on:click={() => onNotebook(openBook)} title="All pages of {bookLabel}">{bookLabel}</button>
        {:else}
          <span class="crumb here">{bookLabel}</span>
        {/if}
        {#if pagesLabel}
          <span class="sep" aria-hidden="true">›</span>
          <span class="crumb here page">{pagesLabel.names}</span>
          <span class="crumb where" title="Position in this notebook">{pagesLabel.where}</span>
        {/if}
      {:else if viewLabel}
        <button type="button" class="crumb link" on:click={onHome} title="Back to the Library">Library</button>
        <span class="sep" aria-hidden="true">›</span>
        <span class="crumb here">{viewLabel}</span>
      {:else}
        <span class="crumb here">Library</span>
      {/if}
    {:else}
      <span class="crumb here">Timeline</span>
    {/if}
  </nav>

  <slot />

  {#if options.includes('content')}
    <span class="pt-content"><Segmented label="Show" items={CONTENT_CHOICES} value={contentMode} onChange={onContent} /></span>
  {/if}
  {#if open && hasSelection}
    <TextButton title="Only the pages, as large as they fit (F)" on:click={() => $readerActions?.openFocus()}>Focus <kbd>F</kbd></TextButton>
  {/if}

  <ViewMenu {options} {contentMode} {spread} onContent={onContent} onSpread={setSpread} />
</div>
</div>

<style>
  .pane-toolbar {
    /* A size container, for the choice below; it makes a stacking context, kept over the pages so View ▾ is too. */
    container-type: inline-size;
    position: relative;
    z-index: 30;
    flex: none;
    padding: 8px 14px 8px 16px;
    min-width: 0;
    border-bottom: 1px solid var(--rule);
  }
  .pt-row { display: flex; align-items: center; gap: 12px; min-width: 0; }
  @container (max-width: 899px) { .pt-content { display: none; } }
  /* In the toolbar when there is room, so not twice. */
  @container (min-width: 900px) { .pane-toolbar :global(.vm-content) { display: none; } }

  .crumbs {
    flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 7px; overflow: hidden; white-space: nowrap; font-size: 14px;
  }
  .crumb { color: var(--text-soft); overflow: hidden; text-overflow: ellipsis; }
  .crumb.here { color: var(--text); font-weight: 600; }
  .crumb.page { word-spacing: -0.3em; font-family: var(--font-mono); }
  .crumb.where { margin-left: 4px; font-size: 13px; }
  .crumb.link { flex-shrink: 0; padding: 0; border: none; background: none; font: inherit; color: var(--link); cursor: pointer; }
  /* A long notebook name shrinks and ellipsises; "Library" never does. */
  .crumb.link.book { flex-shrink: 1; min-width: 0; }
  .crumb.link:hover { text-decoration: underline; }
  .sep { flex-shrink: 0; color: var(--text-soft); }
  kbd { font-size: 12px; color: var(--text-soft); }
</style>
