<!--
  TagBlocksList.svelte — "Blocks" on a Person or Project tag's page (v3.23.0,
  docs/TRANSCRIPT-STRUCTURE-SPEC.md D.2): every block the tag covers on the pages
  carrying it, newest page first, like a meeting history. Each shows its root
  line, the lines under it, the page and the days written; a click opens the
  page in the reader at that line. A page that names the tag nowhere is one
  "whole page" entry, shown with the page's lines (v4.10.0).

  Text | Ink (v4.10.0, `tagBlocksView`): Ink draws each block's strokes in place of
  its lines (TagBlockInk, the Timeline's FeedPart), the same groups and order;
  only pages near the screen are read, through one feed-pages loader for the
  list, replaced (and the cards read again) when a page is written.

  Built from the scan records' transcript text and the hand corrections
  (lib/tag-scope.js tagBlockEntries; pages with corrections are read once by
  stores/tag-scope.js). In Text, no page is read until a block is opened.

  Each group (a day, or a page) folds from its heading's chevron, and Collapse all /
  Expand all fold every one (v4.10.0; session only, cleared on another tag). A folded
  group draws nothing, so in Ink its pages are not read.

  Field Book slice 6: ruled, no frame. Where there is room the page (or day) sits left of its blocks, else above them.
-->
<script>
  import { bookAliases, libraryPageDates, tagPageSort } from '$stores';
  import { tagInfo, tagBlocks } from '$stores/tags.js';
  import { scopeLines, openScopeLine } from '$stores/tag-scope.js';
  import { openPageInLibrary } from '$stores/viewer.js';
  import { lastPageWrite } from '$stores/viewer.js';
  import { tagBlocksView } from '$stores/tag-ink.js';
  import { createFeedPageLoader } from '$lib/viewer/feed-pages.js';
  import { writtenRange } from '$lib/library-home.js';
  import TagBlockInk from './TagBlockInk.svelte';
  import { tagBlockEntries } from '$lib/tag-scope.js';
  import { groupBlocks, visibleChildren, blockId } from '$lib/tag-block-groups.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import FoldHeading from './FoldHeading.svelte';
  import Icon from '../ui/Icon.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';

  const VIEWS = [
    { id: 'text', label: 'Text', title: "Each block's transcript lines" },
    { id: 'ink', label: 'Ink', title: "Each block's handwriting, from every day it was written" }
  ];

  export let tag;
  /** The scan records carrying the tag. */
  export let records = [];

  const FIRST = 12;
  let all = false;
  /** Blocks opened to every line (session only). */
  let expanded = {};
  /** Groups folded shut, by group id (session only; a new tag starts open). */
  let folded = {};
  $: tag, (folded = {});

  // Every line under a root is kept; the list cuts it at 12 unless opened.
  $: entries = tagBlockEntries(records, { tag, info: $tagInfo, blocks: $tagBlocks, scopeLines: $scopeLines, dates: $libraryPageDates, maxChildren: Infinity });
  $: named = entries.filter((e) => !e.wholePage).length;
  $: groups = groupBlocks(all ? entries : entries.slice(0, FIRST), $tagPageSort);
  $: byDay = $tagPageSort === 'recent';

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));
  $: where = (r) => pageLabel(r.book, idOf(r), $bookAliases);

  function open(e) {
    if (e.wholePage) openScopeLine(e.record, null, '');
    else openScopeLine(e.record, e.root, e.rootText, e.rootId);
  }
  const openPage = (r) => openPageInLibrary(String(r.book), idOf(r));
  $: ink = $tagBlocksView === 'ink';
  // One loader for the list's pages; a page written anywhere starts a new one, so cards read again.
  $: writeN = $lastPageWrite ? $lastPageWrite.n : 0;
  $: loader = (writeN, createFeedPageLoader());
  const inkTitle = (e) => (e.wholePage ? 'Whole page (name not written)' : e.rootText || 'Block');
  $: inkMeta = (e) => [byDay ? where(e.record) : '', e.first ? writtenRange(e.first, e.last) : ''].filter(Boolean).join(' · ');
  const fold = (g) => { folded = { ...folded, [g.id]: !folded[g.id] }; };
  $: allFolded = groups.length > 0 && groups.every((g) => folded[g.id]);
  const foldAll = (shut) => { folded = shut ? Object.fromEntries(groups.map((g) => [g.id, true])) : {}; };
  const toggle = (e) => { expanded = { ...expanded, [blockId(e)]: !expanded[blockId(e)] }; };
</script>

{#if entries.length}
  <section class="tb" aria-label="Blocks">
    <FoldHeading label="Blocks" count={`${named} ${plural(named, 'block')}${named < entries.length ? `, ${entries.length - named} whole ${plural(entries.length - named, 'page')}` : ''}`}>
      <TextButton tone="link" on:click={() => foldAll(!allFolded)}>{allFolded ? 'Expand all' : 'Collapse all'}</TextButton>
      <Segmented label="Show blocks as" items={VIEWS} value={ink ? 'ink' : 'text'} onChange={(v) => tagBlocksView.set(v)} />
    </FoldHeading>
    <div class="list" class:ink>
      {#each groups as g (g.id)}
        <div class="grp">
          <h4 class="gh">
            <button type="button" class="chev" aria-expanded={!folded[g.id]} on:click={() => fold(g)}
              title={folded[g.id] ? 'Show this group' : 'Fold this group'}>
              <span class="tri" class:shut={folded[g.id]}><Icon name="down" size={16} /></span>
              {#if byDay}{g.heading}{/if}
            </button>
            {#if !byDay}
              <button type="button" class="src" on:click={() => openPage(g.record)}
                title="Open {pageKeyLabel(g.record.book, idOf(g.record))}">{where(g.record)}</button>
              {#if g.sub}<span class="when">{g.sub}</span>{/if}
            {/if}
            {#if folded[g.id]}<span class="when">{g.entries.length} {plural(g.entries.length, 'block')}</span>{/if}
          </h4>
          {#if !folded[g.id]}
          <ol>
            {#each g.entries as e (blockId(e))}
              {@const v = visibleChildren(e.children, expanded[blockId(e)])}
              <li>
                {#if ink}
                  {#key writeN}
                    <TagBlockInk entry={e} {tag} {loader} title={inkTitle(e)} meta={inkMeta(e)} onOpen={open} />
                  {/key}
                {:else}
                {#if byDay}
                  <button type="button" class="src small" on:click={() => openPage(e.record)}
                    title="Open {pageKeyLabel(e.record.book, idOf(e.record))}">{where(e.record)}</button>
                {/if}
                <button type="button" class="blk" class:whole={e.wholePage} on:click={() => open(e)}
                  title={e.wholePage ? 'Open the page' : 'Open the page at this line'}>
                  {#if e.wholePage}
                    <span class="whole-note">Whole page (name not written)</span>
                    {#each v.shown as c (c.index)}
                      <span class="kid page" style="padding-left: {Math.min(c.depth, 4) * 14}px">{c.text}</span>
                    {/each}
                  {:else}
                    <span class="root">{e.rootText}</span>
                    {#each v.shown as c (c.index)}
                      <span class="kid" style="padding-left: {Math.min(c.depth, 4) * 14}px">{c.text}</span>
                    {/each}
                  {/if}
                </button>
                {#if v.more}
                  <button type="button" class="more" on:click={() => toggle(e)}>… {v.more} more {plural(v.more, 'line')}</button>
                {:else if expanded[blockId(e)] && e.children.length > FIRST}
                  <button type="button" class="more" on:click={() => toggle(e)}>Show less</button>
                {/if}
                {/if}
              </li>
            {/each}
          </ol>
          {/if}
        </div>
      {/each}
    </div>
    {#if entries.length > FIRST}
      <button type="button" class="more" on:click={() => (all = !all)}>{all ? 'Show fewer' : `Show all ${entries.length}`}</button>
    {/if}
  </section>
{/if}

<style>
  .tb { container-type: inline-size; }
  .grp { border-bottom: 1px solid var(--rule); }
  .gh { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 8px; padding: 7px 0 0; font-size: 13.5px; font-weight: 600; }
  .chev { display: inline-flex; align-items: center; gap: 4px; padding: 0; border: none; background: none; font: inherit; color: inherit; cursor: pointer; }
  .tri { display: inline-flex; align-self: flex-start; padding-top: 2px; color: var(--text-soft); transition: transform 0.12s; }
  .tri.shut { transform: rotate(-90deg); }
  .chev:hover .tri { color: var(--text); }
  .when { font-weight: 400; font-size: 13px; color: var(--text-soft); }
  .gh:last-child { padding-bottom: 7px; }
  ol { list-style: none; min-width: 0; }
  li + li { border-top: 1px solid var(--rule-soft); }
  .src { min-width: 0; padding: 0; border: none; background: none; font: inherit; color: var(--link); text-align: left; cursor: pointer; }
  .src:hover { text-decoration: underline; }
  .src.small { display: block; margin: 6px 0 0 20px; font-size: 13px; }
  .blk {
    display: flex; flex-direction: column; gap: 1px; width: 100%; padding: 5px 8px 8px 20px; border: none; background: none;
    color: var(--text); text-align: left; font: inherit; cursor: pointer;
  }
  .src.small + .blk { padding-top: 1px; }
  .blk:hover { background: var(--hover); }
  .blk:focus-visible { outline-offset: -2px; }
  .root { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
  .kid { font-size: 13.5px; overflow-wrap: anywhere; }
  .whole-note { font-size: 12.5px; color: var(--text-soft); }
  .more { margin: 0 0 8px 20px; padding: 0; border: none; background: none; color: var(--link); font-size: 13px; cursor: pointer; }
  .more:hover { text-decoration: underline; }
  .list + .more { margin: 8px 0; }

  @container (min-width: 560px) {
    .grp { display: grid; grid-template-columns: 178px minmax(0, 1fr); column-gap: 14px; }
    .gh { align-content: flex-start; padding-bottom: 7px; }
    .gh .src { flex: 1; }
    .gh .when { flex: 1 0 100%; padding-left: 24px; }
    .gh > .when:last-child:nth-child(2) { padding-left: 24px; }
    .blk { padding-left: 8px; padding-top: 7px; }
    .src.small, .more { margin-left: 8px; }
    .list.ink .grp { display: block; }
    .list.ink .gh .src, .list.ink .gh .when { flex: none; padding-left: 0; }
  }
</style>
