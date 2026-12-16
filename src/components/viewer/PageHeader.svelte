<!--
  PageHeader.svelte — one page's header in the Library reader (reading-first
  package D): title, stroke count, when it was written, and one Page ⋯ (v4.0.0,
  V4-17, lib/transcript-menu.js pageMenuItems): Open in Editor · Print this
  page… · Add to / Remove from print list · Open print list (N)… · Relink
  again… (a page already linked). It replaced the pencil, the print menu and a
  one-item ⋯.

  Written on: one day shows as a single date chip; several show the range and a
  ribbon of day chips. Hovering a chip highlights that day's ink on the page
  (the parent draws it through SittingInk); clicking opens the day in the
  Timeline (the parent routes it through navigateTo, which guards unsaved
  transcript edits). The days are pageDayGroups(), the same groups the ink
  hover uses, so chip, highlight and Timeline day agree.

  The row wraps rather than widening the page: at 1200 wide a spread page is
  ~350 px, and the old per-page toolbar clipped its "Load into Editor" there.

  Relink… (v3.21.0) shows only on a page whose transcript can't be linked to its
  ink (`onRelink`, set by PageSpreadView); it opens the Relink dialog. A page
  already linked offers Relink again… in the Page ⋯ instead (`onRelinkAgain`).
-->
<script>
  import { writtenLabel, writtenChips } from '$lib/viewer/written-on.js';
  import { plural } from '$lib/plural.js';
  import {
    printList, openPrintDialog, openPrintList, addToPrintList, removeFromPrintList, inPrintList
  } from '$stores/print.js';
  import { pageMenuItems, toOverflowItems } from '$lib/transcript-menu.js';
  import OverflowMenu from './OverflowMenu.svelte';

  export let title = '';
  /** The raw page key ("B388v2/P12b"), shown only in the title's tooltip. */
  export let titleTip = '';
  export let strokeCount = 0;
  /** pageDayGroups().groups, or null while the page is loading. */
  export let groups = null;
  /** (group|null) => void */
  export let onHoverDay = () => {};
  /** (day) => void */
  export let onOpenDay = () => {};
  export let onLoadIntoEditor = () => {};
  /** `{ book, pageId }` of this page, for the print menu; null hides it. */
  export let printRef = null;
  /** Opens Relink for a page whose lines aren't linked to ink; null hides it. */
  export let onRelink = null;
  /** Relink a page already linked (after a confirm in the dialog), from a ⋯ menu; null hides it. */
  export let onRelinkAgain = null;
  /** Mark sketch from the Page ⋯ (the Ink view, which has no Transcript ⋯, LIB-05); null hides it. */
  export let onMarkSketch = null;

  $: listed = printRef ? inPrintList($printList, printRef) : false;
  $: pageItems = toOverflowItems(
    pageMenuItems({ listed, printCount: $printList.length, relinkAgain: !!onRelinkAgain, print: !!printRef, sketch: !!onMarkSketch }),
    {
      editor: () => onLoadIntoEditor(),
      print: () => openPrintDialog([printRef]),
      list: () => addToPrintList([printRef]),
      unlist: () => removeFromPrintList([printRef]),
      printList: openPrintList,
      relinkAgain: () => onRelinkAgain && onRelinkAgain(),
      sketch: () => onMarkSketch && onMarkSketch()
    }
  );

  $: chips = writtenChips(groups);
  $: written = writtenLabel(groups);

  function hover(chip) {
    onHoverDay(chip && groups ? groups[chip.index] : null);
  }
</script>

<div class="ph">
  <span class="ph-title" title={titleTip ? `${title} (${titleTip})` : title}>{title}</span>
  <span class="ph-meta">{strokeCount} {plural(strokeCount, 'stroke')}</span>

  {#if chips.length}
    <!-- svelte-ignore a11y-mouse-events-have-key-events -->
    <div class="ph-written" role="group" aria-label="Written on" on:mouseleave={() => hover(null)}>
      {#if chips.length > 1}
        <span class="ph-range">{written}</span>
      {/if}
      {#each chips as chip (chip.day)}
        <button
          type="button"
          class="ph-chip"
          title={chip.title}
          on:mouseenter={() => hover(chip)}
          on:focus={() => hover(chip)}
          on:blur={() => hover(null)}
          on:click={() => onOpenDay(chip.day)}
        >{chips.length > 1 ? chip.label : written}</button>
      {/each}
    </div>
  {:else if groups}
    <span class="ph-meta">no capture time</span>
  {/if}

  {#if onRelink}
    <button type="button" class="ph-relink" on:click={() => onRelink()}
      title="Link this transcript's lines to their ink, keeping the text and tasks">Relink…</button>
  {/if}
  <span class="ph-more">
    <OverflowMenu quiet label="Page actions" items={pageItems} />
  </span>
</div>

<style>
  .ph {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    padding: 6px 8px 6px 12px;
    background: var(--paper);
    border-bottom: 1px solid var(--rule);
    flex-shrink: 0;
    min-width: 0;
  }
  .ph-title {
    font-weight: 600;
    font-size: 14px;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    max-width: 100%;
  }
  .ph-meta { font-size: 12px; color: var(--text-soft); white-space: nowrap; }

  /* One row of chips that scrolls sideways rather than pushing the page wider. */
  .ph-written {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: thin;
  }
  .ph-range { font-size: 12px; color: var(--text-soft); white-space: nowrap; margin-right: 2px; }
  .ph-chip {
    flex-shrink: 0;
    padding: 1px 8px;
    border: 1px solid var(--rule);
    border-radius: 0;
    background: var(--page);
    color: var(--text-soft);
    font-size: 12px;
    white-space: nowrap;
    cursor: pointer;
  }
  .ph-chip:hover,
  .ph-chip:focus-visible {
    background: var(--select);
    border-color: var(--link);
    color: var(--text);
  }

  .ph-relink {
    margin-left: auto; flex-shrink: 0; padding: 1px 8px; font-size: 12px; cursor: pointer;
    border: 1px solid var(--rule); border-radius: 0; background: var(--select); color: var(--link);
  }
  .ph-relink:hover { border-color: var(--link); }
  .ph-more { margin-left: auto; display: flex; }
  .ph-relink + .ph-more { margin-left: 0; }
</style>
