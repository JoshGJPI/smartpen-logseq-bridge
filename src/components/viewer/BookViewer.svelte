<!--
  BookViewer.svelte — the Library pane: LibraryBrowse (the home, a notebook's
  or a tag's page grid, the tag manager, the Tasks view) when no page is open, otherwise the
  reader (ReaderSpread): one page, or a two-page spread, with the page tags
  strip beside it.

  The shared spread toolbar (SpreadToolbar, in the pane toolbar) drives both
  pages through zoomAll() and goToPage(); ←/→ turn pages (pageTurnKey: never
  while typing, with a modifier, or while a transcript is edited). v4.0.0
  (V4-24): G focuses Go to page, + − 0 zoom and fit, E edits the left page's
  transcript (page-reader.js readerKey, same stand-downs). Every page
  change goes through guardNav, so unsaved transcript edits are asked about.

  Pages turn through `readingList` (v3.2.0): the open notebook in Book order,
  or in Tag order the pages of the grid the page was opened from (a tag's
  pages, Untagged, a filtered grid), notebook then page. setReadingOrder() is
  the Book | Tag toggle.

  Focus mode (Field Book slice 4: lib/viewer/focus-mode.js, stores/focus-mode.js) is this reader with everything
  around the pages gone: `view` swaps the content mode and spread for focus mode's own while it is on, so leaving it
  comes back to the same page and view. It is opened and closed only here, through the same unsaved-edits question.

  Reads page data lazily: the savedPages records are lightweight (no strokes),
  so each page view loads its PageDoc through the LRU page cache.
-->
<script>
  import { readerModeRequest } from '$stores/sketch-lines.js';
  import { onDestroy, tick } from 'svelte';
  import { get } from 'svelte/store';
  import {
    pagesByBook, recordRecentView, viewerDirty, clearAllViewerDirty, viewerSelection, setViewerSelection,
    clearViewerSelection, libraryNotebook, showLibraryGrid, openLibraryView, transcriptEditing, readerPages,
    clearReaderFocus, readerFocus, readerSequence, setReaderSequence, setReaderOrder, readingList, readingSequence,
    readingLabel, bookAliases,
  } from '$stores';
  import { DISCARD_PROMPT } from '$lib/navigation.js';
  import { notebookName } from '$utils/formatting.js';
  import { confirmDiscard } from '$stores/confirm.js';
  import { replaceNextView } from '$stores/view-history.js';
  import { pageIdOf as idOf, resolveGoToPage, turnTarget, zoomText } from '$lib/viewer/page-reader.js';
  import { goToPageFocus, requestReaderEdit, dropStaleReaderEdit } from '$stores/viewer.js';
  import { landingInSequence, sequenceCrumb } from '$lib/viewer/reading-order.js';
  import { resolveSlots, visiblePageIds, readerKeyAction } from '$lib/viewer/reader-layout.js';
  import { modalOpen } from '$lib/left-panel.js';
  import { focusMode, focusParts, setFocusPart, readerActions } from '$stores/focus-mode.js';
  import { sketchMark } from '$stores/sketch-lines.js';
  import { focusView, viewChangeDropsEdit, focusKey, focusEscape, focusGivesWay } from '$lib/viewer/focus-mode.js';
  import LibraryBrowse from './LibraryBrowse.svelte';
  import FocusBar from './FocusBar.svelte';
  import ReaderSpread from './ReaderSpread.svelte';

  // Shared viewer state, bound by App.svelte so the pane toolbar (breadcrumb,
  // View ▾, spread toolbar) can show and drive it.
  export let contentMode = 'inktext'; // 'strokes' | 'transcript' | 'inktext' (Ink + text by default, v3.15.0)
  export let twoPageMode = true;      // default to a two-page spread
  export let hasSelection = false;    // true when a page is open (not the home grid)
  export let zoomLabel = '';          // out: "62%", or "62% · 58%" when the pages differ
  export let openBook = null;         // out: the book key of the open page or page grid, else null

  // The open page lives in the viewer store (session-only), so the Library
  // reopens it when you come back from the Timeline or the Editor.
  $: selectedBook = $viewerSelection ? $viewerSelection.book : null;
  $: selectedPageId = $viewerSelection ? $viewerSelection.pageId : null;

  // What the pages show: the reader's own choice, or focus mode's while it is on.
  $: view = $focusMode ? focusView($focusParts) : { contentMode, spread: twoPageMode };

  // What ←/→ turn through: the open notebook, or the Tag order sequence.
  $: currentPages = $readingList.pages;
  $: inTagOrder = $readingList.order === 'tag';
  $: bookPages = selectedBook != null ? $pagesByBook[selectedBook] || [] : [];
  $: currentIndex = selectedPageId != null ? currentPages.findIndex((p) => isOpen(p, selectedBook, selectedPageId)) : -1;
  $: leftRecord = currentIndex >= 0 ? currentPages[currentIndex] : null;
  $: hasSelection = !!leftRecord;
  // An E / Edit lines… request for a page no longer shown is dropped (v4.0.0 review fix).
  $: dropStaleReaderEdit([leftRecord, rightRecord].map((r) => (r ? { book: String(r.book), pageId: String(idOf(r)) } : null)));
  $: rightRecord =
    view.spread && currentIndex >= 0 && currentIndex + 1 < currentPages.length
      ? currentPages[currentIndex + 1]
      : null;
  // No page open: one notebook's page grid, if it still has pages, else the home.
  $: gridBook = !leftRecord && $libraryNotebook && ($pagesByBook[$libraryNotebook] || []).length ? $libraryNotebook : null;
  $: openBook = leftRecord ? selectedBook : gridBook;
  $: hasPrev = turnTarget(currentIndex, currentPages.length, 'prev', view.spread) >= 0;
  $: hasNext = turnTarget(currentIndex, currentPages.length, 'next', view.spread) >= 0;

  // While a transcript is being edited, both slots may focus that one page (lib/viewer/reader-layout.js).
  // `editingSide` says which physical slot hosts the editor ('left' | 'right'); null means browsing.
  // Keying panes by record id keeps the editor slot's identity (and draft) across the transition.
  let editingSide = null;
  $: ({ editingRecord, pinEdit, slotA, slotB, showSlotB, canTurn } =
    resolveSlots({ leftRecord, rightRecord, editingSide, contentMode: view.contentMode, twoPageMode: view.spread }));
  $: transcriptEditing.set(editingSide != null);
  $: readerPages.set(visiblePageIds({ slotA, slotB, showSlotB, pinEdit, editingRecord, selectedBook }));
  onDestroy(() => {
    transcriptEditing.set(false);
    readerPages.set([]);
    focusMode.set(false);
    readerActions.set(null);
  });
  // For the toolbar and the pages panel, which are not this pane's children.
  $: readerActions.set({ goToPage, openFocus, turn, hasPrev: !!leftRecord && canTurn && hasPrev, hasNext: !!leftRecord && canTurn && hasNext });

  // A task's page link (v3.4.0) points at a transcript line: on Strokes the
  // line wouldn't show, so the reader moves to Ink + text, once per request.
  let seenFocusN = 0;
  $: if ($readerFocus && $readerFocus.showText && $readerFocus.n !== seenFocusN) {
    seenFocusN = $readerFocus.n;
    if (contentMode === 'strokes') contentMode = 'inktext';
  }

  // A page opened from outside (contents list, feed card, search) changes the
  // selection without openRecord(); its prompt already ran, so just drop the
  // stale editing slot rather than pinning the new page into edit layout.
  let lastSelKey = null;
  $: selKey = `${selectedBook}:${selectedPageId}`;
  $: if (selKey !== lastSelKey) {
    lastSelKey = selKey;
    editingSide = null;
  }

  // Both pages' zoom, for the shared toolbar.
  let spreadView = null;
  let zoomA = null;
  let zoomB = null;
  $: zoomLabel = leftRecord ? zoomText(zoomA, showSlotB && slotB ? zoomB : null) : '';

  function isOpen(record, book, pageId) {
    return !!record && String(record.book) === String(book) && idOf(record) === String(pageId);
  }

  const inSequence = (record) => !!record && $readingSequence.some((r) => isOpen(r, record.book, idOf(record)));

  function reportEditing(side, isEditing) {
    editingSide = isEditing ? side : null;
  }

  /**
   * Run `fn` once unsaved transcript edits are settled: at once when there are none, else after the
   * in-app Keep editing / Discard edits confirm (V4-02). Returns fn's result, false when kept, or a
   * Promise of either while asking.
   */
  function guardNav(fn) {
    if (!get(viewerDirty)) return fn();
    return confirmDiscard(DISCARD_PROMPT).then((ok) => {
      if (!ok) return false;
      clearAllViewerDirty();
      return fn();
    });
  }

  function openRecord(record) {
    if (!record) return false;
    return guardNav(() => {
      editingSide = null;
      clearReaderFocus();
      setViewerSelection(record.book, idOf(record));
      recordRecentView(record.book, idOf(record));
      return true;
    });
  }

  /**
   * A page opened from a grid or the home. `sequence` is the grid's pages
   * (buildSequence) for Tag order; null or absent reads in Book order.
   */
  function openFromGrid(record, sequence = null) {
    if (!record) return;
    guardNav(() => {
      setReaderSequence(sequence);
      openRecord(record);
    });
  }

  function turn(dir) {
    const t = turnTarget(currentIndex, currentPages.length, dir, view.spread);
    if (t < 0) return;
    // A page turn replaces the current Back entry (v3.13.0): Back leaves the reading. Armed only once
    // the draft question is settled, so a turn kept at the confirm leaves the next view alone.
    const target = currentPages[t];
    guardNav(() => {
      replaceNextView();
      return openRecord(target);
    });
  }

  // ←/→ turn pages. pageTurnKey keeps them out of text fields, modifier chords
  // and an open transcript editor.
  function onKey(e) {
    if (!leftRecord || modalOpen()) return;
    if ($focusMode) {
      if (onFocusKey(e)) return;
    } else if (e.key === 'Escape' && !e.defaultPrevented) clearReaderFocus();
    // A ⋯ menu that is open owns the keys (v4.0.0 review fix: E edited the page behind it).
    const menuOpen = typeof document !== 'undefined' && !!document.querySelector('[role="menu"]');
    if (focusKey(e, { focus: $focusMode, editing: editingSide != null, menuOpen }) === 'enter') {
      e.preventDefault();
      setFocus(true);
      return;
    }
    const action = readerKeyAction(e, { editing: editingSide != null, menuOpen });
    if (!action) return;
    if (action.kind === 'turn' && turnTarget(currentIndex, currentPages.length, action.dir, view.spread) < 0) return;
    e.preventDefault();
    if (action.kind === 'turn') turn(action.dir);
    else if (action.act === 'goto') goToPageFocus.update((n) => n + 1);
    else if (action.act === 'edit') editLeftPage();
    else zoomAll(action.act === 'zoom-in' ? 'in' : action.act === 'zoom-out' ? 'out' : 'fit');
  }

  /* ---- Focus mode ---- */

  // Any route that leaves the page leaves focus mode with it.
  $: if (!leftRecord && $focusMode) focusMode.set(false);
  let viewerEl;
  let zoomed = false;
  let marked = false;

  /** Change what the pages show; asks first only when that would close an editor with a draft in it. */
  function changeView(to, apply) {
    const drops = viewChangeDropsEdit({ editingSide, toMode: to.contentMode, toSpread: to.spread });
    return Promise.resolve(drops ? settle(apply) : apply());
  }

  function setFocus(on) {
    if (on === $focusMode || (on && !leftRecord)) return Promise.resolve();
    return changeView(on ? focusView($focusParts) : { contentMode, spread: twoPageMode }, () => {
      focusMode.set(on);
      // Off a button that just went away, so the keys have somewhere to land.
      if (editingSide == null) tick().then(() => viewerEl?.focus({ preventScroll: true }));
    });
  }

  const openFocus = () => setFocus(true);

  function togglePart(id) {
    const next = { ...$focusParts, [id]: !$focusParts[id] };
    changeView(focusView(next), () => setFocusPart(id, next[id]));
  }

  /** A key in focus mode: true when it was one of focus mode's own. */
  function onFocusKey(e) {
    const menuOpen = !!document.querySelector('[role="menu"], [role="listbox"], [role="dialog"]');
    const esc = focusEscape(e, { menuOpen, marking: !!$sketchMark, marked });
    const key = esc || focusKey(e, { focus: true, editing: editingSide != null, menuOpen });
    if (!key) return false;
    e.preventDefault();
    if (esc === 'clear-mark') clearReaderFocus();
    else if (key === 'leave') setFocus(false);
    else togglePart(key);
    return true;
  }

  // Ctrl K and Ctrl Shift F belong to the header and the left panel, which focus mode hides: leave it, then pass the key on.
  function onKeyCapture(e) {
    if (!$focusMode || modalOpen() || !focusGivesWay(e, { editing: editingSide != null })) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { key, code, ctrlKey, metaKey, shiftKey } = e;
    setFocus(false).then(tick).then(() => {
      if (!$focusMode) window.dispatchEvent(new KeyboardEvent('keydown', { key, code, ctrlKey, metaKey, shiftKey, bubbles: true, cancelable: true }));
    });
  }

  $: focusPlace = !$focusMode || !leftRecord ? null : {
    names: [slotA, showSlotB && !pinEdit ? slotB : null].filter(Boolean).map((s) => `P${idOf(s.record)}`).join(' · '),
    where: sequenceCrumb(currentIndex, currentPages.length, view.spread)
  };

  /**
   * "Go to page…" in the open notebook (or its page grid): false when no such
   * page. In Tag order, a page outside the sequence switches to Book order.
   */
  export function goToPage(text) {
    const pages = leftRecord ? bookPages : gridBook ? $pagesByBook[gridBook] : [];
    const i = resolveGoToPage(text, pages);
    if (i < 0) return false;
    const target = pages[i];
    if (leftRecord && isOpen(target, selectedBook, selectedPageId)) return true;
    Promise.resolve(openRecord(target)).then((ok) => {
      if (ok && inTagOrder && !inSequence(target)) setReaderOrder('book');
    });
    return true;
  }

  /**
   * The Book | Tag toggle. Switching to Tag order from a page that is not in
   * the sequence (Book order turned off it) lands on the nearest one.
   * @param {'book'|'tag'} order
   */
  export function setReadingOrder(order) {
    if (order !== 'tag') return setReaderOrder('book');
    if (!$readerSequence) return;
    if (inSequence(leftRecord)) return setReaderOrder('tag');
    const landing = landingInSequence($readingSequence, leftRecord);
    if (landing) Promise.resolve(openRecord(landing)).then((ok) => { if (ok) setReaderOrder('tag'); });
  }

  /** E: edit the left (or only) page's transcript; Ink mode shows its text first. */
  function editLeftPage() {
    if (!leftRecord) return;
    if ($focusMode) setFocusPart('text', true);
    else if (contentMode === 'strokes') contentMode = 'inktext';
    requestReaderEdit(leftRecord.book, idOf(leftRecord));
  }

  /** Shared zoom: 'in' | 'out' | 'fit', applied to every page showing ink. */
  export function zoomAll(op) {
    spreadView?.zoomAll(op);
  }

  /** guardNav, then leave edit layout. */
  const settle = (fn) => guardNav(() => { editingSide = null; fn(); });

  export function goHome() { settle(() => { showLibraryGrid(null); clearViewerSelection(); }); }

  /** A notebook's page grid (a card, the breadcrumb's notebook crumb). */
  export function openNotebook(book) { settle(() => { showLibraryGrid(book); clearViewerSelection(); }); }

  /** Back to the grid the Tag order came from (the breadcrumb's tag crumb). */
  export function openSequenceOrigin() {
    const origin = $readerSequence?.origin;
    if (!origin) return goHome();
    if (origin.kind === 'notebook') return openNotebook(origin.book);
    settle(() => openLibraryView(origin.kind === 'tag' ? { kind: 'tag', tag: origin.tag } : { kind: 'untagged' }));
  }

  export function setContentMode(mode) {
    if (mode !== contentMode) settle(() => { contentMode = mode; });
  }

  // A sketch action started in the Text view asks for the ink (LIB-05, stores/sketch-lines.js).
  $: if ($readerModeRequest) takeModeRequest($readerModeRequest);
  function takeModeRequest(r) {
    readerModeRequest.set(null);
    if (!$focusMode) setContentMode(r.mode); // focus mode always shows the ink
  }

  export function toggleSpread() { settle(() => { twoPageMode = !twoPageMode; }); }

  // A saved transcript is reflected into the scan record (and the page's
  // cached doc dropped) by applyTranscriptToRecord in stores/saved-pages.js.
</script>

<svelte:window on:keydown|capture={onKeyCapture} on:keydown={onKey} />

<div class="book-viewer" tabindex="-1" bind:this={viewerEl}>
  {#if !leftRecord}
    <LibraryBrowse {gridBook} onOpen={openFromGrid} onOpenNotebook={openNotebook} />
  {:else}
    {#if $focusMode}
      <FocusBar
        parts={$focusParts}
        name={inTagOrder ? $readingLabel : notebookName(selectedBook, $bookAliases)}
        place={focusPlace}
        {zoomed}
        onLeave={() => setFocus(false)}
        onToggle={togglePart}
        onGoTo={goToPage}
        onFit={() => zoomAll('fit')}
      />
    {/if}
    <ReaderSpread
      bind:this={spreadView}
      bind:zoomA
      bind:zoomB
      {slotA}
      {slotB}
      {showSlotB}
      {pinEdit}
      {editingRecord}
      bind:moved={zoomed}
      bind:marked
      twoPageMode={view.spread}
      focus={$focusMode}
      parts={$focusParts}
      pages={currentPages}
      index={currentIndex}
      onOpenPage={openRecord}
      onAllPages={() => (inTagOrder ? openSequenceOrigin() : openNotebook(selectedBook))}
      {canTurn}
      {hasPrev}
      {hasNext}
      endLabel={inTagOrder ? 'End of tagged pages' : 'End of notebook'}
      onTurn={turn}
      onEditingChange={reportEditing}
    />
  {/if}
</div>

<style>
  .book-viewer {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: var(--page);
    overflow: hidden;
    position: relative;
    outline: none;
  }
</style>
