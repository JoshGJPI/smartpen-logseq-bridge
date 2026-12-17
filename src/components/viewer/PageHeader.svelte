<!--
  PageHeader.svelte — one page's header in the Library reader: its title (the first transcript line), the page number,
  when it was written, its project numbers and people, and what can be done with it: Relink… · Mark sketch · Page ⋯
  (lib/transcript-menu.js pageMenuItems: Open in Editor · Print this page… · Add to / Remove from print list · Open
  print list (N)… · Relink again…). In focus mode the same header sits in the Details column (`stacked`).

  Written on: one day shows as a single date; several show the range and a ribbon of day chips. Hovering a chip
  highlights that day's ink on the page (the parent draws it through SittingInk); clicking opens the day in the
  Timeline (the parent routes it through navigateTo, which guards unsaved transcript edits). The days are
  pageDayGroups(), the same groups the ink hover uses, so chip, highlight and Timeline day agree.

  The page's notebook is in the breadcrumb, so it is named here only in Tag order, where the two pages of a spread can
  come from different notebooks. Tags are read only here; the tag strip beside the pages (Details in focus mode)
  changes them. The rows wrap rather than widening the page: at 1200 wide a spread page is ~350 px.

  Mark sketch is here, not on the page: there it covered the first words (Field Book slice 4).
-->
<script>
  import { onDestroy } from 'svelte';
  import { writtenLabel, writtenChips } from '$lib/viewer/written-on.js';
  import { plural } from '$lib/plural.js';
  import {
    printList, openPrintDialog, openPrintList, addToPrintList, removeFromPrintList, inPrintList
  } from '$stores/print.js';
  import { pageTags, tagInfo } from '$stores/tags.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { readingList, openLibraryView } from '$stores';
  import { tagKey } from '$lib/tags.js';
  import { tagsByType } from '$lib/viewer/pages-panel.js';
  import { notebookName, pageKeyLabel } from '$utils/formatting.js';
  import { pageMenuItems, toOverflowItems } from '$lib/transcript-menu.js';
  import OverflowMenu from './OverflowMenu.svelte';
  import TagChip from '../tags/TagChip.svelte';
  import TextButton from '../ui/TextButton.svelte';

  /** The page's first transcript line, or '' (not transcribed, or no words). */
  export let title = '';
  /** "Work Dotted · P42", for tooltips. */
  export let name = '';
  export let book;
  export let pageId;
  export let strokeCount = 0;
  /** In the narrow Details column: everything under each other. */
  export let stacked = false;
  /** pageDayGroups().groups, or null while the page is loading. */
  export let groups = null;
  /** (group|null) => void */
  export let onHoverDay = () => {};
  // A header that goes while a day is pointed at (focus mode's Details) sends no mouseleave.
  onDestroy(() => onHoverDay(null));
  /** (day) => void */
  export let onOpenDay = () => {};
  export let onLoadIntoEditor = () => {};
  /** `{ book, pageId }` of this page, for the print menu; null hides it. */
  export let printRef = null;
  /** Opens Relink for a page whose lines aren't linked to ink; null hides it. */
  export let onRelink = null;
  /** Relink a page already linked (after a confirm in the dialog), from a ⋯ menu; null hides it. */
  export let onRelinkAgain = null;
  /** Start / stop Mark sketch (the button); null hides it (no ink shown). `marking`: it is on. */
  export let onMark = null;
  export let marking = false;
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
  $: tags = tagsByType($pageTags[tagKey(book, pageId)], $tagInfo);
  $: tip = `${name} (${pageKeyLabel(book, pageId)}) · ${strokeCount.toLocaleString()} ${plural(strokeCount, 'stroke')}`;

  function hover(chip) {
    onHoverDay(chip && groups ? groups[chip.index] : null);
  }
  const openTag = (tag) => openLibraryView({ kind: 'tag', tag });
</script>

<div class="ph" class:stacked>
  <div class="ph-top">
    <h2 class="ph-title" class:none={!title} title={title ? `${title}\n${tip}` : tip}>{title || (groups ? 'No transcript yet' : `P${pageId}`)}</h2>
    <span class="ph-acts">
      {#if onRelink}
        <TextButton tone="link" on:click={() => onRelink()}
          title="Link this transcript's lines to their ink, keeping the text and tasks">Relink…</TextButton>
      {/if}
      {#if onMark}
        <TextButton tone="soft" pressed={marking} on:click={() => onMark()}
          title={marking ? 'Stop marking (Esc)' : 'Mark sketch: drag a box around a drawing to make it a sketch line in the transcript'}
        >{marking ? 'Stop marking' : 'Mark sketch'}</TextButton>
      {/if}
      <OverflowMenu quiet label="Page actions" items={pageItems} />
    </span>
  </div>

  <div class="ph-meta">
    {#if $readingList.order === 'tag'}<span class="ph-book">{notebookName(book, $bookAliases)}</span>{/if}
    <span class="ph-page" title={tip}>P{pageId}</span>
    {#if chips.length}
      <!-- svelte-ignore a11y-mouse-events-have-key-events -->
      <div class="ph-written" role="group" aria-label="Written on" on:mouseleave={() => hover(null)}>
        {#if chips.length > 1}<span class="ph-range">{written}</span>{/if}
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
      <span class="ph-soft">no capture time</span>
    {/if}
    {#each tags.projects as p (p.tag)}
      <span class="ph-tag"><TagChip tag={p.tag} onOpen={() => openTag(p.tag)} />{#if p.name}<span class="ph-name" title={p.name}>{p.name}</span>{/if}</span>
    {/each}
    {#each tags.people as p (p.tag)}
      <span class="ph-tag"><TagChip tag={p.tag} onOpen={() => openTag(p.tag)} /></span>
    {/each}
  </div>
</div>

<style>
  .ph {
    flex-shrink: 0; min-width: 0; padding: 8px 8px 8px 16px;
    background: var(--page); border-bottom: 1px solid var(--rule);
  }
  .ph-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .ph-title {
    flex: 1 1 auto; min-width: 0; margin: 0; font-size: 19px; font-weight: 600; line-height: 1.3; color: var(--text);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .ph-title.none { color: var(--text-soft); font-weight: 500; }
  .ph-acts { flex-shrink: 0; display: flex; align-items: center; gap: 2px; }

  .ph-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 12px; min-width: 0; font-size: 13px; line-height: 22px; }
  .ph-page { font-family: var(--font-mono); font-size: 13px; }
  .ph-book, .ph-soft { color: var(--text-soft); }
  .ph-tag { display: inline-flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; }
  .ph-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* One row of days that scrolls sideways rather than pushing the page wider. */
  .ph-written { min-width: 0; max-width: 100%; display: flex; align-items: center; gap: 2px; overflow-x: auto; scrollbar-width: thin; }
  .ph-range { margin-right: 4px; color: var(--text-soft); white-space: nowrap; }
  .ph-chip {
    flex-shrink: 0; padding: 0 4px; margin-left: -4px; border: none; border-radius: var(--radius); background: none;
    color: var(--text); font-size: 13px; line-height: 20px; white-space: nowrap; cursor: pointer;
  }
  .ph-range ~ .ph-chip { margin-left: 0; color: var(--link); }
  .ph-chip:hover, .ph-chip:focus-visible { background: var(--select); text-decoration: underline; }
  .ph-chip:focus-visible { outline-offset: -2px; }

  .ph.stacked { padding: 0 0 12px; background: none; border: none; }
  .stacked .ph-top { align-items: flex-start; flex-wrap: wrap; gap: 0 8px; }
  .stacked .ph-title { flex-basis: 100%; font-size: 16px; white-space: normal; }
  .stacked .ph-acts { order: 3; margin-left: -6px; }
</style>
