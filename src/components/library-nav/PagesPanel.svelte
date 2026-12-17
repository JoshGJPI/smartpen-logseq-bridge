<!--
  PagesPanel.svelte — the Library's left panel while a page or a notebook's page grid is open (Field Book slice 4): the
  notebook's name (a menu of every notebook), its counts with Relink all…, Go to page, and its pages newest first with
  what each is about. With no page or notebook open, the Contents tree shows instead (LibraryNav).

  Rows come from what the scan, the capture-date index and the tags already hold (lib/viewer/pages-panel.js): no page is
  read. They don't depend on the open page, so turning pages re-marks two rows and recomputes none; rows out of sight
  are skipped by the browser (`content-visibility`), which keeps a notebook of several hundred pages quick.
-->
<script>
  import { afterUpdate, onMount, tick } from 'svelte';
  import {
    pagesByBook, bookIds, bookAliases, savedPages, isScanning, viewerSelection, libraryNotebook, readerPages,
    openPageInLibrary, openNotebookInLibrary, openLibraryView
  } from '$stores';
  import { dataFolderReady } from '$stores/settings.js';
  import { timelineIndex } from '$stores/timeline.js';
  import { libraryPageDates, ensureTimelineLoaded } from '$stores/library.js';
  import { pageTags, tagInfo } from '$stores/tags.js';
  import { bookTypes, bookTypeFilter } from '$stores/book-types.js';
  import { matchesTypeFilter } from '$lib/book-types.js';
  import { readerActions, focusMode } from '$stores/focus-mode.js';
  import { scanLocalPages } from '$lib/storage/scan.js';
  import { buildContents } from '$lib/library-contents.js';
  import { pagePanelRows } from '$lib/viewer/pages-panel.js';
  import { notebookName } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import RelinkOldDialog from '../dialog/RelinkOldDialog.svelte';
  import GoToPage from '../viewer/GoToPage.svelte';
  import Icon from '../ui/Icon.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import NotebookSwitcher from './NotebookSwitcher.svelte';

  let listEl;
  let relinkOpen = false;

  $: sel = $viewerSelection;
  $: book = sel ? String(sel.book) : $libraryNotebook;
  // The type filter applies as on the home; the open notebook stays listed whatever its type.
  $: notebooks = buildContents($pagesByBook,
    $bookIds.filter((b) => matchesTypeFilter(b, $bookTypeFilter, $bookTypes) || String(b) === book),
    (b) => notebookName(b, $bookAliases), $timelineIndex);
  $: current = notebooks.find((b) => String(b.book) === book) || null;
  $: rows = pagePanelRows($pagesByBook[book], book, { timeline: $timelineIndex, dates: $libraryPageDates, pageTags: $pageTags, info: $tagInfo });

  // Both pages of a spread (readerPages, set by BookViewer); the selection alone before the reader has reported.
  $: shown = new Set(!sel ? [] : $readerPages.length ? $readerPages : [String(sel.pageId)]);

  const statusOf = (r) => (!r.transcribed ? 'not transcribed' : r.toRelink ? 'transcribed, to relink' : 'transcribed');
  const titleOf = (r) => `P${r.pageId} · ${r.strokes.toLocaleString()} ${plural(r.strokes, 'stroke')} · ${statusOf(r)}`
    + r.projects.map((p) => ` · ${p.label}${p.name ? ` ${p.name}` : ''}`).join('');

  // Twice: the rows around it get their real heights only once they are near the view.
  function show(block) {
    const go = () => listEl?.querySelector('[aria-current]')?.scrollIntoView({ block });
    go();
    requestAnimationFrame(() => requestAnimationFrame(go));
  }
  onMount(async () => {
    if ($dataFolderReady && $savedPages.length === 0 && !$isScanning) scanLocalPages();
    ensureTimelineLoaded();
    await tick();
    show('center');
  });
  // Turned through in focus mode, where the panel is hidden and can't scroll.
  let wasFocus = false;
  $: {
    if (wasFocus && !$focusMode) tick().then(() => show('nearest'));
    wasFocus = $focusMode;
  }
  // A page opened elsewhere (a page turn, Go to, Back) comes into view; the list isn't moved otherwise.
  $: openKey = sel ? `${sel.book}/${sel.pageId}` : book;
  let seenKey = null;
  afterUpdate(() => {
    if (openKey === seenKey) return;
    const first = seenKey === null;
    const otherBook = !first && seenKey.split('/')[0] !== book;
    seenKey = openKey;
    if (!first) show(otherBook ? 'center' : 'nearest');
  });
</script>

<div class="pp">
  <div class="pp-head">
    <NotebookSwitcher {notebooks} {book} name={current ? current.name : notebookName(book, $bookAliases)}
      onPick={(b) => openNotebookInLibrary(b)} onAll={() => openLibraryView(null)} />
  </div>
  {#if current}
    <p class="pp-counts">
      {current.pages.length} {plural(current.pages.length, 'page')} · {current.transcribed} transcribed{#if current.unlinked}&nbsp;·
        <span class="relink" title="Transcribed, lines not linked to their ink yet">{current.unlinked} to relink</span>
        <TextButton tone="link" title="Link these pages' lines to their ink, keeping the text (preview first)" on:click={() => (relinkOpen = true)}>Relink all…</TextButton>{/if}
    </p>
    <div class="pp-go"><GoToPage onGoTo={(text) => $readerActions?.goToPage(text) ?? false} /></div>
  {:else}
    <p class="pp-counts">{$isScanning ? 'Scanning the data folder…' : 'No saved pages in this notebook.'}</p>
  {/if}

  <div class="pp-list" bind:this={listEl}>
    {#each rows as r (r.pageId)}
      <button type="button" class="pp-row" class:here={shown.has(r.pageId)} aria-current={shown.has(r.pageId) ? 'page' : null}
        title={titleOf(r)} on:click={() => openPageInLibrary(book, r.pageId)}>
        <span class="pp-no">P{r.pageId}</span>
        <span class="pp-main">
          <span class="pp-title" class:none={!r.title}>{r.title || (r.transcribed ? 'No words' : 'Not transcribed')}</span>
          {#if r.written || r.projects.length}
            <span class="pp-meta">{r.written}{#each r.projects as p, i (p.tag)}{i || r.written ? ' · ' : ''}<span class="pp-job">{p.label}</span>{p.name && r.projects.length === 1 ? ` ${p.name}` : ''}{/each}</span>
          {/if}
          {#if r.counts}<span class="pp-meta">{r.counts}</span>{/if}
        </span>
        <span class="pp-mark">
          {#if r.toRelink}<span class="relink">Relink</span>
          {:else if r.transcribed}<span class="ok" role="img" aria-label="Transcribed"><Icon name="check" size={15} /></span>{/if}
        </span>
      </button>
    {/each}
  </div>
</div>

<RelinkOldDialog bind:open={relinkOpen} {book} />

<style>
  /* Edge to edge in the panel: the rows' rules and the open page's mark reach its sides (LeftPanel pads 16px). */
  .pp { flex: 1; min-height: 0; display: flex; flex-direction: column; margin: 0 -16px -12px; }
  .pp-head { padding: 0 10px; }
  .pp-counts { margin: 0; padding: 2px 16px 0; font-size: 13px; line-height: 1.7; color: var(--text-soft); }
  .pp-counts :global(.text-button) { padding: 0 2px; font-size: 13px; }
  .pp-go { padding: 8px 16px 12px; }
  .relink { color: var(--attention); font-size: 12.5px; font-weight: 600; }
  .pp-counts .relink { font-size: inherit; font-weight: 400; }

  .pp-list { flex: 1; min-height: 0; overflow-y: auto; border-top: 1px solid var(--rule); scrollbar-width: thin; }
  .pp-row {
    display: grid; grid-template-columns: minmax(38px, auto) minmax(0, 1fr) auto; gap: 0 10px; align-items: baseline;
    width: 100%; padding: 8px 14px 9px 16px; border: none; border-bottom: 1px solid var(--rule); background: none;
    color: var(--text); text-align: left; cursor: pointer;
    content-visibility: auto; contain-intrinsic-size: auto 72px;
    scroll-margin: 48px 0; /* a little of the next row too, and slack for heights not measured yet */
  }
  .pp-row:hover { background: var(--hover); }
  .pp-row.here { background: var(--select); box-shadow: inset 3px 0 0 var(--cover); }
  .pp-row:focus-visible { outline-offset: -2px; }
  .pp-no { font-family: var(--font-mono); font-size: 13px; color: var(--text-soft); }
  .here .pp-no { color: var(--text); font-weight: 600; }
  .pp-main { min-width: 0; display: block; }
  .pp-title, .pp-meta { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pp-title { font-size: 14px; line-height: 21px; }
  .here .pp-title { font-weight: 600; }
  .pp-title.none { color: var(--text-soft); font-weight: 400; }
  .pp-meta { font-size: 12.5px; line-height: 19px; color: var(--text-soft); }
  .pp-job { font-family: var(--font-mono); }
  .pp-mark { align-self: center; display: inline-flex; }
  .ok { color: var(--success); display: inline-flex; }
</style>
