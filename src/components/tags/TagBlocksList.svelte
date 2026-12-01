<!--
  TagBlocksList.svelte — "Blocks" on a Person or Project tag's page (v3.23.0,
  docs/TRANSCRIPT-STRUCTURE-SPEC.md D.2): every block the tag covers on the pages
  carrying it, newest page first, like a meeting history. Each shows its root
  line, the lines under it, the page and the days written; a click opens the
  page in the reader at that line. A page that names the tag nowhere is one
  "whole page" entry.

  Built from the scan records' transcript text and the hand corrections
  (lib/tag-scope.js tagBlockEntries; pages with corrections are read once by
  stores/tag-scope.js). No page is read until a block is opened.
-->
<script>
  import { bookAliases, libraryPageDates, tagPageSort } from '$stores';
  import { tagInfo, tagBlocks } from '$stores/tags.js';
  import { scopeLines, openScopeLine } from '$stores/tag-scope.js';
  import { openPageInLibrary } from '$stores/viewer.js';
  import { tagBlockEntries } from '$lib/tag-scope.js';
  import { groupBlocks, visibleChildren, blockId } from '$lib/tag-block-groups.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';

  export let tag;
  /** The scan records carrying the tag. */
  export let records = [];

  const FIRST = 12;
  let all = false;
  /** Blocks opened to every line (session only). */
  let expanded = {};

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
  const toggle = (e) => { expanded = { ...expanded, [blockId(e)]: !expanded[blockId(e)] }; };
</script>

{#if entries.length}
  <section class="tb" aria-label="Blocks">
    <h3>Blocks <span class="n">{named} {plural(named, 'block')}{named < entries.length ? ` · ${entries.length - named} whole ${plural(entries.length - named, 'page')}` : ''}</span></h3>
    <div class="list">
      {#each groups as g (g.id)}
        <div class="grp">
          {#if byDay}
            <h4 class="gh">{g.heading}</h4>
          {:else}
            <h4 class="gh">
              <button type="button" class="src" on:click={() => openPage(g.record)}
                title="Open {pageKeyLabel(g.record.book, idOf(g.record))}">{where(g.record)}</button>
              {#if g.sub}<span class="when">{g.sub}</span>{/if}
            </h4>
          {/if}
          <ol>
            {#each g.entries as e (blockId(e))}
              {@const v = visibleChildren(e.children, expanded[blockId(e)])}
              <li>
                {#if byDay}
                  <button type="button" class="src small" on:click={() => openPage(e.record)}
                    title="Open {pageKeyLabel(e.record.book, idOf(e.record))}">{where(e.record)}</button>
                {/if}
                <button type="button" class="blk" class:whole={e.wholePage} on:click={() => open(e)}
                  title={e.wholePage ? 'Open the page' : 'Open the page at this line'}>
                  {#if e.wholePage}
                    <span class="root dim">Whole page (name not written)</span>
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
              </li>
            {/each}
          </ol>
        </div>
      {/each}
    </div>
    {#if entries.length > FIRST}
      <button type="button" class="more" on:click={() => (all = !all)}>{all ? 'Show fewer' : `Show all ${entries.length}`}</button>
    {/if}
  </section>
{/if}

<style>
  .tb { margin-top: 22px; max-width: 980px; }
  h3 { margin: 0 0 8px; font-size: 12px; font-weight: 600; color: #666; text-transform: uppercase; letter-spacing: 0.06em; }
  .n { color: #999; font-weight: 400; letter-spacing: 0; text-transform: none; }
  .list { background: #fff; border: 1px solid #e3e3e3; border-radius: 8px; overflow: hidden; }
  .grp + .grp { border-top: 1px solid #e3e3e3; }
  .gh { display: flex; align-items: baseline; gap: 8px; margin: 0; padding: 6px 12px; background: #f6f7fa; font-size: 12.5px; font-weight: 600; color: #333; }
  .when { font-weight: 400; font-size: 11.5px; color: #777; }
  ol { list-style: none; margin: 0; padding: 0; }
  li + li { border-top: 1px solid #f0f0f0; }
  li { padding-bottom: 2px; }
  .src { padding: 0; border: none; background: none; font: inherit; color: #2c56c4; cursor: pointer; }
  .src:hover { text-decoration: underline; }
  .src.small { display: block; margin: 6px 12px 0; font-size: 11.5px; }
  .blk {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 100%;
    padding: 8px 12px;
    border: none;
    background: none;
    text-align: left;
    font: inherit;
    cursor: pointer;
  }
  .blk:hover { background: #fafbff; }
  .blk:focus-visible { outline: 2px solid #4a7cf7; outline-offset: -2px; }
  .root { font-size: 13.5px; color: #222; font-weight: 500; overflow-wrap: anywhere; }
  .kid { font-size: 12.5px; color: #555; overflow-wrap: anywhere; }
  .dim { color: #999; font-weight: 400; }
  .more { margin: 0 12px 6px; padding: 0; border: none; background: none; color: #2c56c4; font-size: 12px; cursor: pointer; }
  .more:hover { text-decoration: underline; }
</style>
