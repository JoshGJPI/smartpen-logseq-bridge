<!--
  NotebookCard.svelte — one notebook on the Library home (reading-first
  package E): a fan of its three most recently written pages, its name and
  volume, page count, when it was written and how much is transcribed. Its
  notebook type (v3.15.0) shows as a quiet chip beside the name.

  Every number is from `notebookCards()` (lib/library-home.js): scan records
  and the capture-date index, no page reads. Only the fan's thumbnails read
  pages, lazily (PageThumb).

  v4.0.0 (V4-21): under the card, "↻ 12 to relink · Relink all…" when some of its
  transcribed pages are not linked to their ink (lib/library-contents.js
  toRelinkCount, the capture-date index, no page reads); Relink all… opens Relink
  old transcripts scoped to this notebook (RelinkOldDialog `book`). It sits
  outside the card's button, so the card stays one control.
-->
<script>
  import PageThumb from './PageThumb.svelte';
  import { writtenRange, relativeDay } from '$lib/library-home.js';
  import { plural } from '$lib/plural.js';
  import { bookTypes } from '$stores/book-types.js';
  import { bookTypeOf } from '$lib/book-types.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { notebookName, volumeLabel } from '$utils/formatting.js';
  import { pagesByBook } from '$stores';
  import { timelineIndex } from '$stores/timeline.js';
  import { toRelinkCount } from '$lib/library-contents.js';
  import RelinkOldDialog from '../dialog/RelinkOldDialog.svelte';

  /** A card from notebookCards(). */
  export let card;
  /** (book) => void */
  export let onOpen = () => {};

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

  $: range = writtenRange(card.first, card.last);
  $: lastLabel = card.last ? relativeDay(card.last) : '';
  $: meta = `${card.pageCount} ${plural(card.pageCount, 'page')}` + (lastLabel ? ` · last written ${lastLabel}` : '');
  $: type = bookTypeOf(card.book, $bookTypes);
  // The volume shows as a chip, so the name leaves it off (v3.32.0; Vol 1 too when there's a Vol 2).
  $: shortName = notebookName(card.book, $bookAliases, { volume: false });
  $: vol = $bookAliases && volumeLabel(card.book); // read again when the names (and known volumes) change
  $: fan = card.fan.slice(0, 3).reverse(); // oldest at the back, newest on top
  $: toRelink = toRelinkCount($pagesByBook[card.book], card.book, $timelineIndex);
  let relinkOpen = false;
</script>

<div class="nc-wrap">
<button
  type="button"
  class="nc"
  on:click={() => onOpen(card.book)}
  title="Open {card.name}: {card.pageCount} {plural(card.pageCount, 'page')}, {card.strokes.toLocaleString()} {plural(card.strokes, 'stroke')}"
>
  <div class="nc-fan" class:n2={fan.length === 2} class:n1={fan.length === 1}>
    {#each fan as r, i (`${r.book}/${idOf(r)}`)}
      <div class="nc-sheet s{fan.length - 1 - i}">
        <PageThumb book={r.book} pageId={idOf(r)} height="100%" />
      </div>
    {/each}
  </div>

  <div class="nc-body">
    <div class="nc-title">
      <span class="nc-name">{shortName}</span>
      {#if vol}<span class="nc-vol" title="{vol} of this notebook">{vol}</span>{/if}
      {#if type}<span class="nc-type" title="Notebook type">{type}</span>{/if}
    </div>
    <div class="nc-meta">
      {meta}
    </div>
    <div class="nc-range">{range || 'No dated ink'}</div>
    <div class="nc-tx" title="{card.transcribed} of {card.pageCount} {plural(card.pageCount, 'page')} transcribed">
      <div class="nc-bar"><div class="nc-fill" style="width: {card.transcribedPct}%"></div></div>
      <span>{card.transcribedPct}% transcribed</span>
    </div>
  </div>
</button>
{#if toRelink}
  <div class="nc-relink">
    <span title="Transcribed pages whose lines aren’t linked to their ink yet"><b>↻</b> {toRelink} to relink</span> ·
    <button type="button" on:click={() => (relinkOpen = true)}
      title="Link these pages' lines to their ink, keeping the text (preview first)">Relink all…</button>
  </div>
{/if}
</div>

<RelinkOldDialog bind:open={relinkOpen} book={card.book} />

<style>
  .nc-wrap { display: flex; flex-direction: column; min-width: 0; }
  .nc-relink { padding: 4px 4px 0; font-size: 12px; color: var(--text-soft); }
  .nc-relink b { color: var(--link); }
  .nc-relink button { padding: 0; border: none; background: none; color: var(--link); font-size: 12px; cursor: pointer; }
  .nc-relink button:hover { text-decoration: underline; }
  .nc {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 0;
    border: 1px solid var(--rule);
    border-radius: 0;
    background: var(--paper);
    text-align: left;
    cursor: pointer;
    overflow: hidden;
    transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
  }
  .nc:hover,
  .nc:focus-visible {
    border-color: var(--link);
    box-shadow: none;
    transform: translateY(-1px);
    outline: none;
  }

  /* Three sheets, fanned: the newest on top and in front. */
  .nc-fan {
    position: relative;
    height: 168px;
    background: var(--hover);
    border-bottom: 1px solid var(--rule-soft);
  }
  .nc-sheet {
    position: absolute;
    top: 16px;
    bottom: 12px;
    left: 50%;
    width: 46%;
    border: 1px solid var(--rule);
    border-radius: 3px;
    background: var(--paper);
    box-shadow: none;
    overflow: hidden;
  }
  .nc-sheet.s0 { transform: translateX(-50%); z-index: 3; }
  .nc-sheet.s1 { transform: translateX(-94%) rotate(-5deg); z-index: 2; }
  .nc-sheet.s2 { transform: translateX(-6%) rotate(5deg); z-index: 1; }
  .nc-fan.n2 .nc-sheet.s1 { transform: translateX(-80%) rotate(-4deg); }

  .nc-body { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .nc-title { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .nc-name {
    font-size: 15px;
    font-weight: 600;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .nc-type {
    flex-shrink: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0 7px;
    border: 1px solid var(--rule);
    border-radius: 0;
    color: var(--text-soft);
    font-size: 12px;
  }
  .nc-vol {
    flex-shrink: 0;
    padding: 1px 7px;
    border-radius: 0;
    background: var(--select);
    color: var(--link);
    font-size: 12px;
    font-weight: 600;
  }
  .nc-meta { font-size: 13px; color: var(--text-soft); }
  .nc-range { font-size: 12px; color: var(--text-soft); }
  .nc-tx { display: flex; align-items: center; gap: 8px; margin-top: 4px; font-size: 12px; color: var(--text-soft); }
  .nc-bar { flex: 1; height: 5px; border-radius: 3px; background: var(--hover); overflow: hidden; }
  .nc-fill { height: 100%; background: var(--link); }
</style>
