<!--
  PageSpreadView.svelte — ONE page in the Library reader.

  Header (PageHeader: title, page, written-on ribbon, project and people, Mark
  sketch, Page ⋯) over the page's content in one of three modes:
    strokes     PageInk
    transcript  TranscriptPane
    inktext     both: text left / ink right for a single page (`layout` 'side'),
                text under the ink in a spread ('stack')
  In focus mode (`sheet`) the page is only its sheet; its header and transcript
  are shown in the side column instead (`headHost`, `textHost`, moved there by
  lib/viewer/portal.js, so they stay mounted with their state).
  Zoom and Fit are driven for both pages by the shared spread toolbar
  (BookViewer → zoomBy() / fit()); rotation sits on the page's own corner.

  Ink + text links a hovered line to its ink only on pages whose stroke
  lineIds can be trusted (lib/viewer/ink-text.js); other pages sit side by
  side without linking; the transcript's top note offers Relink… (v3.21.0,
  stores/relink.js). The Transcript ⋯ (v4.0.0, V4-17) gets this page's ink
  actions here: Relink…, Re-transcribe… (lib/viewer/retranscribe.js, with Undo)
  and Mark sketch (wherever the ink shows; from the Text view it switches to Ink + text, LIB-05).
  Nothing here writes lineIds or touches the merge.
  A global search hit (`readerFocus`) lights its matching line's ink and marks
  the line, on trusted pages only; elsewhere the page just opens. A task's
  page link names the line by id (v3.4.0), so that line is marked on any
  page, and its ink lit only on trusted pages.

  A task tick (lib/viewer/task-state.js, from here or the Tasks view) patches
  this page's doc from `lastTaskWrite`, so the transcript follows at once. A
  page written elsewhere (refreshAfterSave: an Editor save, Claude's edits) is
  read again from `lastPageWrite`. Sketch lines (v3.24.0): ReaderInk wraps PageInk.
-->
<script>
  import { onDestroy, tick } from 'svelte';
  import { get } from 'svelte/store';
  import { navigateTo, setActiveTab, readerFocus, lastTaskWrite, lastPageWrite, bookAliases } from '$stores';
  import { pageLabel } from '$utils/formatting.js';
  import { withTaskState } from '$lib/tasks.js';
  import { matchingLineId } from '$lib/global-search.js';
  import { getCachedPage } from '$lib/viewer/page-cache.js';
  import { debug } from '$lib/debug.js';
  import { pageDayGroups } from '$lib/viewer/page-sittings.js';
  import { isTrustworthyTranscript, strokesByLine } from '$lib/viewer/ink-text.js';
  import PageHeader from './PageHeader.svelte';
  import Resizer from '../ui/Resizer.svelte';
  import { panelWidths } from '$stores/panel-widths.js';
  import ReaderInk from './ReaderInk.svelte';
  import TranscriptPane from './TranscriptPane.svelte';
  import { openRelink } from '$stores/relink.js';
  import { openTimelineAt } from '$stores/timeline.js';
  import { hasMyScriptCredentials } from '$stores';
  import { sketchMark, startSketchMark, stopSketchMark, showInkAndMark } from '$stores/sketch-lines.js';
  import { retranscribePage } from '$lib/viewer/retranscribe.js';
  import { loadPageIntoEditor } from '$lib/viewer/load-into-editor.js';
  import { portal } from '$lib/viewer/portal.js';
  import { pageTitleOf, pageTitleFromText } from '$lib/viewer/pages-panel.js';

  /** store record: lightweight { book, page, pageId, strokeCount, ... } — NO strokes */
  export let record;
  export let contentMode = 'strokes'; // 'strokes' | 'transcript' | 'inktext'
  /** Ink + text arrangement: 'side' (single page) or 'stack' (spread). */
  export let layout = 'side';

  export let onTranscriptSaved = () => {};
  export let onLoadIntoEditor = () => {};
  export let onEditingChange = () => {};
  /** Out: the ink's zoom factor, or null when no ink is shown. */
  export let zoom = null;
  /** Focus mode: the page is a bare sheet. */
  export let sheet = false;
  /** Focus mode: where the page's header (Details) and transcript go; null = not shown / at home. */
  export let headHost = null;
  export let textHost = null;
  /** Out, for focus mode: the sheet's size, zoomed by hand, and a line marked on this page. */
  export let sheetSize = null;
  export let moved = false;
  export let marked = false;

  let ink = null;
  let areaEl, textEl;
  let inkZoom = 1;
  let dayHighlight = null;
  let lineHighlight = null;

  // The PageDoc (strokes + transcript) is loaded lazily: records carry no
  // strokes. The LRU page cache keeps turning a spread off the disk.
  let doc = null;
  let loadingDoc = false;
  let loadedKey = null;
  /** Why the open page could not be read ('' when it was, or is loading). */
  let loadError = '';

  $: if (record) loadDoc(record);

  function idOf(rec) {
    return rec.pageId != null ? String(rec.pageId) : String(rec.page);
  }

  async function loadDoc(rec) {
    const key = `${rec.book}:${idOf(rec)}`;
    if (key === loadedKey) return; // already loaded/loading this exact page
    loadedKey = key;
    doc = null;
    loadError = '';
    loadingDoc = true;
    try {
      const d = await getCachedPage(rec.book, idOf(rec));
      if (loadedKey !== key) return; // a newer record won the race
      doc = d;
      if (!d) loadError = 'its file is missing (Rescan the data folder)';
      await tick();
    } catch (e) {
      if (loadedKey !== key) return;
      loadError = e?.message || String(e);
      debug('[library] failed to load page', key, e);
    } finally {
      if (loadedKey === key) loadingDoc = false;
    }
  }

  // A task state written to this page (a tick here or in the Tasks view): the
  // same one-line change the disk got, applied to the doc held here.
  let seenWriteN = get(lastTaskWrite)?.n || 0;
  $: if ($lastTaskWrite && $lastTaskWrite.n !== seenWriteN) {
    seenWriteN = $lastTaskWrite.n;
    applyTaskWrite($lastTaskWrite);
  }

  function applyTaskWrite(w) {
    if (!doc || !record || String(record.book) !== w.book || idOf(record) !== w.pageId) return;
    const src = (doc.transcript && doc.transcript.lines) || [];
    if (!src.some((l) => l.id === w.lineId)) return;
    const next = src.map((l) => (l.id === w.lineId ? withTaskState(l, w.state) : l));
    doc = { ...doc, transcript: { ...doc.transcript, lines: next } };
  }

  // The page written from outside the reader (an Editor save, Claude's edits,
  // v3.18.0): read it again, keeping the old doc on screen until the new one
  // is in (refreshAfterSave dropped the cached copy first).
  let seenPageWriteN = get(lastPageWrite)?.n || 0;
  $: if ($lastPageWrite && $lastPageWrite.n !== seenPageWriteN) {
    seenPageWriteN = $lastPageWrite.n;
    if (record && $lastPageWrite.keys.has(`${record.book}:${idOf(record)}`)) reloadDoc(record);
  }

  async function reloadDoc(rec) {
    const key = `${rec.book}:${idOf(rec)}`;
    try {
      const d = await getCachedPage(rec.book, idOf(rec));
      if (loadedKey === key && d) doc = d;
    } catch (e) {
      debug('[library] failed to reload page', key, e);
    }
  }

  // Reflect a transcript save back into the locally-held doc so display mode
  // shows the edits immediately (the parent also updates the store + cache).
  function handleSaved(b, p, savedLines) {
    if (doc) doc = { ...doc, transcript: { ...(doc.transcript || {}), lines: savedLines } };
    onTranscriptSaved(b, p, savedLines);
  }

  $: strokes = (doc && doc.strokes) || [];
  $: lines = (doc && doc.transcript && doc.transcript.lines) || [];
  // pageId is the unique-within-book file identifier (incl. suffix).
  $: pageId = record ? idOf(record) : '';
  $: pageKey = record ? `${record.book}:${pageId}` : '';
  $: name = record ? pageLabel(record.book, pageId, $bookAliases) : '';
  // The page's first line with words; the record's copy until the page is read.
  $: title = doc ? pageTitleOf(lines) : pageTitleFromText(record && record.transcriptionText);

  // Built once per page load and shared by the ribbon and the ink hover.
  $: dayModel = doc ? pageDayGroups(strokes) : null;

  $: showInk = contentMode !== 'transcript';
  $: showText = contentMode !== 'strokes';
  // The share of the area the transcript takes, once its edge was dragged.
  $: textShare = contentMode === 'inktext' && !sheet ? $panelWidths[layout === 'stack' ? 'reader-under' : 'reader-text'] : null;
  $: zoom = showInk && doc && strokes.length ? inkZoom : null;

  // Ink + text linking, decided per page load.
  $: linkable = contentMode === 'inktext' && doc ? isTrustworthyTranscript(doc) : false;
  $: lineInk = linkable ? strokesByLine(strokes, lines) : null;
  $: linkNote = contentMode === 'inktext' && doc && !linkable && lines.length && strokes.length
    ? 'Its lines were matched to the ink before Relink existed. Relink… finds each line’s ink and keeps the text and tasks.'
    : '';
  $: if (!linkable) lineHighlight = null;

  // A search hit on this page: its line, where the page's links are trusted.
  // A task link names its line, which is marked on any page.
  $: focus = $readerFocus && record && $readerFocus.book === String(record.book) && $readerFocus.pageId === pageId ? $readerFocus : null;
  $: trusted = doc ? isTrustworthyTranscript(doc) : false;
  $: focusLineId = !focus || !doc ? null
    : focus.lineId ? (lines.some((l) => l.id === focus.lineId) ? focus.lineId : null)
    : trusted ? matchingLineId(lines, focus.tokens) : null;
  $: focusInk = focusLineId && (trusted || lines.some((l) => l.id === focusLineId && l.kind)) ? strokesByLine(strokes, lines).get(focusLineId) : null; // a sketch's ink: any page
  $: focusHighlight = focusInk && focusInk.length ? { strokes: focusInk } : null;

  $: marked = !!(focusInk && focusInk.length) || (showText && !!focusLineId);
  $: canMark = !!(showInk && doc && strokes.length);
  $: marking = !!$sketchMark && $sketchMark.mode === 'create' && $sketchMark.book === String(record.book) && $sketchMark.pageId === pageId;

  // Mark sketch ends with its page: its box is gone, so nothing else would take the Esc that stops it.
  onDestroy(() => {
    const m = $sketchMark;
    if (m && m.book === String(record.book) && m.pageId === pageId) stopSketchMark();
  });

  function hoverLine(line) {
    const list = line && lineInk ? lineInk.get(line.id) : null;
    lineHighlight = list && list.length ? { strokes: list } : null;
  }

  $: canRelink = !!(doc && lines.length && strokes.length && !trusted);
  const relinkPage = () => openRelink(record.book, pageId);

  export function zoomBy(factor) { ink && ink.zoomBy(factor); }
  export function fit() { ink && ink.fit(); }

  // A day chip or the day's ink: show that day in the Timeline, with the Dates
  // tab on the same one-day range. Guarded like every other way out of the
  // Library. setActiveTab, not revealLeftPanel: a collapsed panel stays so.
  async function openTimelineDay(day, startTime = null) {
    if (!day) return;
    if ((await navigateTo('timeline')) === 'cancelled') return;
    // Lands on the sitting when the ink gave its start (v4.0.0, V4-25).
    await openTimelineAt({ day, startTime, book: record.book, pageId });
    setActiveTab('dates');
  }
</script>

<div class="page-view">
  {#if !sheet || headHost}
    <div class="pv-home"><div use:portal={headHost}>
      <PageHeader
        {title}
        {name}
        book={record.book}
        {pageId}
        strokeCount={record.strokeCount}
        stacked={sheet}
        groups={dayModel ? dayModel.groups : null}
        onHoverDay={(g) => (dayHighlight = g)}
        onOpenDay={openTimelineDay}
        {onLoadIntoEditor}
        printRef={{ book: record.book, pageId }}
        onRelink={canRelink ? relinkPage : null}
        onRelinkAgain={doc && lines.length && strokes.length && trusted ? () => openRelink(record.book, pageId, { again: true }) : null}
        {marking}
        onMark={canMark ? () => (marking ? stopSketchMark() : startSketchMark(record.book, pageId, 'create')) : null}
        onMarkSketch={contentMode === 'strokes' && canMark ? () => startSketchMark(record.book, pageId, 'create') : null}
      />
    </div></div>
  {/if}

  <div class="pv-area" class:inktext={contentMode === 'inktext'} class:stack={layout === 'stack'} class:sheet bind:this={areaEl}>
    {#if showInk}
      <div class="pv-ink">
        {#if loadingDoc}
          <div class="pv-empty">Loading…</div>
        {:else if doc}
          <ReaderInk
            bind:this={ink}
            bind:zoom={inkZoom}
            bind:sheetSize
            bind:moved
            {sheet}
            book={record.book}
            {pageId}
            {strokes}
            {dayModel}
            highlight={dayHighlight || lineHighlight || focusHighlight}
            onOpenDay={openTimelineDay} {doc} {lines}
          />
        {:else if loadError}
          <div class="pv-empty">Could not read this page: {loadError}</div>
        {/if}
      </div>
    {/if}
    {#if contentMode === 'inktext' && !sheet}
      {#if layout === 'stack'}
        <Resizer id="reader-under" label="the transcript" axis="y" before={false} measure={() => textEl.offsetHeight} area={() => areaEl.clientHeight} />
      {:else}
        <Resizer id="reader-text" label="the transcript" measure={() => textEl.offsetWidth} area={() => areaEl.clientWidth} />
      {/if}
    {/if}
    {#if showText}
      <div class="pv-home"><div class="pv-text" bind:this={textEl} style:flex={textShare ? `0 0 ${textShare * 100}%` : null} use:portal={textHost}>
        <TranscriptPane
          heading={sheet ? { page: `P${pageId}`, title: title || (record.transcribed ? '' : 'Not transcribed') } : null}
          {lines}
          book={record.book}
          page={pageId}
          {pageKey}
          onSaved={handleSaved}
          {onEditingChange}
          onHoverLine={linkable ? hoverLine : null}
          {linkNote}
          {focusLineId}
          tasks
          onRelink={canRelink ? relinkPage : null}
          menuCtx={{ hasInk: !!(doc && strokes.length), trusted: doc ? trusted : null, suffixed: /[a-z]$/i.test(pageId),
            myscript: $hasMyScriptCredentials,
            sketchOff: '' }}
          actions={{ relink: relinkPage, retranscribe: () => retranscribePage(record.book, pageId, { record, load: loadPageIntoEditor }),
            // In the Text view it shows the ink first, then the box (LIB-05).
            sketch: () => (showInk ? startSketchMark : showInkAndMark)(record.book, pageId, 'create') }}
          onTranscribe={doc && strokes.length ? onLoadIntoEditor : null}
        />
      </div></div>
    {/if}
  </div>
</div>

<style>
  .page-view {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .pv-area {
    flex: 1;
    position: relative;
    overflow: hidden;
    display: flex;
    min-height: 0;
    background: var(--page);
  }
  .pv-ink,
  .pv-text {
    flex: 1;
    display: flex;
    min-width: 0;
    min-height: 0;
  }
  .pv-ink { position: relative; }
  /* Where a moved part comes home to; it takes no box of its own. */
  .pv-home { display: contents; }
  /* Ink + text: side by side for one page (the text first, as the mockup has it), text under the ink in a spread. */
  .pv-area.inktext { flex-direction: row-reverse; }
  .pv-area.inktext .pv-text { border-right: 1px solid var(--rule); }
  .pv-area.inktext.stack { flex-direction: column; }
  .pv-area.inktext.stack .pv-ink { flex: 3 1 0; }
  .pv-area.inktext.stack .pv-text { flex: 2 1 0; border-right: none; border-top: 1px solid var(--rule); }

  .pv-area.sheet { background: var(--paper); }

  .pv-empty {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-soft);
    font-size: 14px;
  }
</style>
