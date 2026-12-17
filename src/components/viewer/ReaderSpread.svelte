<!--
  ReaderSpread.svelte — the Library reader's pages: one page, or a two-page
  spread, with the page tags strip beside them (ReaderTagsLayout). Split out of
  BookViewer (v3.2.0), which still decides what each slot shows (`slotA` /
  `slotB`: `{ record, mode }`), whether pages can turn, and guards every route.

  In Tag order the two pages of a spread can come from different notebooks;
  each page's header names its own.

  Focus mode (`focus`, lib/viewer/focus-mode.js) is this same spread laid out on a desk: the page components stay
  mounted, each in a sheet sized so both fit with nothing to scroll (focusSheets), with Pages at the left and Details /
  Transcript at the right taking their room from the pages, never covering them. The pages' headers and transcripts
  move into the right column (FocusSide's hosts).
-->
<script>
  import { applyTranscriptToRecord } from '$stores';
  import { pageIdOf as idOf } from '$lib/viewer/page-reader.js';
  import { focusSheets } from '$lib/viewer/focus-mode.js';
  import { loadPageIntoEditor } from '$lib/viewer/load-into-editor.js';
  import PageSpreadView from './PageSpreadView.svelte';
  import ReaderTagsLayout from '../tags/ReaderTagsLayout.svelte';
  import FocusPages from './FocusPages.svelte';
  import FocusSide from './FocusSide.svelte';
  import Icon from '../ui/Icon.svelte';

  /** `{ record, mode }` for the left (or only) page. */
  export let slotA;
  /** `{ record, mode }` for the right page, or null. */
  export let slotB = null;
  /** Show the right slot (a spread, or the pinned editing layout). */
  export let showSlotB = true;
  /** Both slots focus one page while its transcript is edited. */
  export let pinEdit = false;
  export let editingRecord = null;
  export let twoPageMode = true;
  export let canTurn = true;
  export let hasPrev = false;
  export let hasNext = false;
  /** What the empty right slot says at the end: "End of book" / "End of tag". */
  export let endLabel = 'End of notebook';
  /** ('prev'|'next') => void */
  export let onTurn = () => {};
  /** ('left'|'right', boolean) => void */
  export let onEditingChange = () => {};
  /** Focus mode, what it shows beside the pages (`{ pages, text, details, single }`), and for Pages the reading order. */
  export let focus = false;
  export let parts = {};
  export let pages = [];
  export let index = -1;
  /** (record) => void: a thumbnail was clicked. */
  export let onOpenPage = () => {};
  export let onAllPages = () => {};
  /** out: each page's zoom factor, null when it shows no ink */
  export let zoomA = null;
  export let zoomB = null;
  /** out: a page was zoomed or panned by hand; a line is marked on a page shown */
  export let moved = false;
  export let marked = false;

  let pageA = null;
  let pageB = null;
  let sizeA = null;
  let sizeB = null;
  let movedA = false;
  let movedB = false;
  let markedA = false;
  let markedB = false;
  let hosts = {};
  /** The desk's own size, without the room kept for the arrows and the edges (its padding). */
  let room = null;

  $: moved = movedA || (showSlotB && !!slotB && movedB);
  $: marked = markedA || (showSlotB && !!slotB && markedB);
  $: sheets = focus ? focusSheets(room, sizeA, slotB ? sizeB : null, showSlotB) : null;
  $: records = pinEdit ? [editingRecord] : [slotA.record, showSlotB && slotB ? slotB.record : null];
  $: side = focus && (parts.text || parts.details);

  function measure(node) {
    if (typeof ResizeObserver === 'undefined') return {};
    const obs = new ResizeObserver(([e]) => { room = { width: e.contentRect.width, height: e.contentRect.height }; });
    obs.observe(node);
    return { destroy: () => obs.disconnect() };
  }

  const px = (n) => (n ? `${n}px` : null);

  /** Shared zoom: 'in' | 'out' | 'fit', applied to every page showing ink. */
  export function zoomAll(op) {
    for (const p of [pageA, pageB]) {
      if (!p) continue;
      if (op === 'fit') p.fit();
      else p.zoomBy(op === 'in' ? 1.2 : 1 / 1.2);
    }
  }
</script>

<div class="rs" class:focus>
{#if focus && parts.pages}
  <FocusPages {pages} {index} spread={twoPageMode} onOpen={onOpenPage} onAll={onAllPages} />
{/if}
<ReaderTagsLayout {records} bare={focus}>
<div class="bv-body" class:spread={showSlotB} class:focus use:measure>
  {#if focus && canTurn}
    <button type="button" class="bv-arrow prev" disabled={!hasPrev} on:click={() => onTurn('prev')}
      title="Previous {twoPageMode ? 'pages' : 'page'} (←)" aria-label="Previous {twoPageMode ? 'pages' : 'page'}"><Icon name="back" size={26} /></button>
    <button type="button" class="bv-arrow next" disabled={!hasNext} on:click={() => onTurn('next')}
      title="Next {twoPageMode ? 'pages' : 'page'} (→)" aria-label="Next {twoPageMode ? 'pages' : 'page'}"><Icon name="forward" size={26} /></button>
  {/if}
  {#key `${slotA.record.book}:${idOf(slotA.record)}`}
    <div class="bv-page" style:width={px(sheets?.a.w)} style:height={px(sheets?.a.h)}>
      <PageSpreadView
        bind:this={pageA}
        bind:zoom={zoomA}
        bind:sheetSize={sizeA}
        bind:moved={movedA}
        bind:marked={markedA}
        record={slotA.record}
        contentMode={slotA.mode}
        layout={showSlotB ? 'stack' : 'side'}
        sheet={focus}
        headHost={focus && parts.details ? hosts.headA : null}
        textHost={focus && parts.text ? hosts.textA : null}
        hasPrev={canTurn && hasPrev}
        hasNext={canTurn && !twoPageMode && hasNext}
        onPrev={canTurn ? () => onTurn('prev') : null}
        onNext={canTurn && !twoPageMode ? () => onTurn('next') : null}
        onTranscriptSaved={applyTranscriptToRecord}
        onLoadIntoEditor={() => loadPageIntoEditor(slotA.record)}
        onEditingChange={(e) => onEditingChange('left', e)}
      />
    </div>
  {/key}

  {#if showSlotB}
    <div class="bv-spine" style:height={sheets ? px(Math.max(sheets.a.h, sheets.b ? sheets.b.h : 0)) : null}></div>
    {#if slotB}
      {#key `${slotB.record.book}:${idOf(slotB.record)}`}
        <div class="bv-page" style:width={px(sheets?.b?.w)} style:height={px(sheets?.b?.h)}>
          <PageSpreadView
            bind:this={pageB}
            bind:zoom={zoomB}
            bind:sheetSize={sizeB}
            bind:moved={movedB}
            bind:marked={markedB}
            record={slotB.record}
            contentMode={slotB.mode}
            layout="stack"
            sheet={focus}
            headHost={focus && parts.details ? hosts.headB : null}
            textHost={focus && parts.text ? hosts.textB : null}
            hasPrev={false}
            hasNext={canTurn && hasNext}
            onPrev={null}
            onNext={canTurn ? () => onTurn('next') : null}
            onTranscriptSaved={applyTranscriptToRecord}
            onLoadIntoEditor={() => loadPageIntoEditor(slotB.record)}
            onEditingChange={(e) => onEditingChange('right', e)}
          />
        </div>
      {/key}
    {:else if focus}
      <!-- A notebook that ends on a left page: a blank right one. -->
      <div class="bv-page bv-blank" style:width={px(sheets?.b?.w)} style:height={px(sheets?.b?.h)} role="img" aria-label="Blank page. {endLabel}." title={endLabel}></div>
    {:else}
      <div class="bv-page bv-endofbook">{endLabel}</div>
    {/if}
  {/if}
</div>
</ReaderTagsLayout>
{#if side}
  <FocusSide {parts} {records} bind:hosts />
{/if}
</div>

<style>
  .rs { flex: 1; display: flex; min-width: 0; min-height: 0; }
  .bv-body { flex: 1; display: flex; min-width: 0; min-height: 0; }
  .bv-page { flex: 1; display: flex; min-width: 0; overflow: hidden; }
  .bv-spine { width: 1px; flex-shrink: 0; background: var(--bar); }
  .bv-endofbook {
    align-items: center;
    justify-content: center;
    color: var(--text-soft);
    font-size: 14px;
    background: var(--hover);
  }

  .rs.focus { background: var(--desk); }
  .bv-body.focus { position: relative; align-items: center; justify-content: center; padding: 16px 56px; }
  .bv-body.focus .bv-page { flex: none; background: var(--paper); box-shadow: var(--shadow-page); animation: turn 0.22s ease-out; }
  .bv-body.focus .bv-spine { position: relative; z-index: 1; background: var(--rule); }
  @keyframes turn { from { opacity: 0.2; } }
  @media (prefers-reduced-motion: reduce) { .bv-body.focus .bv-page { animation: none; } }

  .bv-arrow {
    position: absolute; top: 0; bottom: 0; width: 52px; display: flex; align-items: center; justify-content: center; padding: 0;
    border: none; background: none; color: var(--text-soft); cursor: pointer;
  }
  .bv-arrow.prev { left: 0; }
  .bv-arrow.next { right: 0; }
  .bv-arrow:hover:not(:disabled) { color: var(--text); background: color-mix(in srgb, var(--paper) 45%, transparent); }
  .bv-arrow:disabled { opacity: 0.25; cursor: default; }
  .bv-arrow:focus-visible { outline-offset: -4px; }
</style>
