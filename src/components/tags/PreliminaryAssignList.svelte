<!--
  PreliminaryAssignList.svelte — "To assign" on PRELIMINARY's tag page (v4.6.0,
  docs/PRELIMINARY-TAG-PLAN.html, mockup), shown by TagPages in place of Blocks
  for this tag only. Every block still in PRELIMINARY's scope, newest first
  (stores/preliminary.js), each with its page, the days written, its root line
  (PRELIMINARY marked), the lines under it, the page's other project tags, and a
  project box (ProjectPicker).

  Picking a number runs stores/tags.js assignPreliminary(): ONE _tags.json patch
  with the Undo toast; the block leaves this list at once (assigned blocks are
  not listed, D4: no history is kept). A click on the block opens the page at
  its line. No page is read until a number is picked.
-->
<script>
  import { bookAliases } from '$stores';
  import { pageTags, assignPreliminary } from '$stores/tags.js';
  import { preliminaryEntries } from '$stores/preliminary.js';
  import { openScopeLine } from '$stores/tag-scope.js';
  import { openPageInLibrary } from '$stores/viewer.js';
  import { blockText } from '$lib/preliminary.js';
  import { visibleChildren, blockId } from '$lib/tag-block-groups.js';
  import { writtenRange } from '$lib/library-home.js';
  import { isProjectTag, PLACEHOLDER_LABEL } from '$lib/tags.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import TagChip from './TagChip.svelte';
  import ProjectPicker from './ProjectPicker.svelte';

  const FIRST = 20;
  let all = false;
  let expanded = {};
  /** blockId → true while its assignment is being written. */
  let busy = {};

  $: entries = $preliminaryEntries;
  $: shown = all ? entries : entries.slice(0, FIRST);
  $: notebooks = new Set(entries.map((e) => String(e.record.book))).size;

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));
  $: where = (r) => pageLabel(r.book, idOf(r), $bookAliases);
  $: others = (e) => (($pageTags[e.key]) || []).filter(isProjectTag);

  /** The root line split around PRELIMINARY (capitals, whole word), for marking without HTML. */
  function parts(text) {
    return String(text || '').split(/(?<![\p{L}\p{N}_])(PRELIMINARY)(?![\p{L}\p{N}_])/u);
  }

  function open(e) {
    if (e.wholePage) openScopeLine(e.record, null, '');
    else openScopeLine(e.record, e.root, e.rootText, e.rootId);
  }
  const toggle = (e) => { expanded = { ...expanded, [blockId(e)]: !expanded[blockId(e)] }; };

  async function assign(e, number) {
    const id = blockId(e);
    busy = { ...busy, [id]: true };
    try {
      await assignPreliminary(e, number);
    } finally {
      busy = { ...busy, [id]: false };
    }
  }
</script>

<section class="pa tb" aria-label="To assign">
  <h3>To assign <span class="n">{entries.length} {plural(entries.length, 'block')}{entries.length ? ` · ${notebooks} ${plural(notebooks, 'notebook')}` : ''}</span></h3>
  <div class="list">
    {#if !entries.length}
      <p class="empty">Every {PLACEHOLDER_LABEL} block has a project.</p>
    {/if}
    {#each shown as e (blockId(e))}
      {@const v = visibleChildren(e.children, expanded[blockId(e)])}
      {@const also = others(e)}
      <div class="row">
        <div class="body">
          <div class="src">
            <button type="button" class="lnk" on:click={() => openPageInLibrary(String(e.record.book), idOf(e.record))}
              title="Open {pageKeyLabel(e.record.book, idOf(e.record))}">{where(e.record)}</button>
            {#if e.first}<span class="when">{writtenRange(e.first, e.last)}</span>{/if}
          </div>
          <button type="button" class="blk" on:click={() => open(e)}
            title={e.wholePage ? 'Open the page' : 'Open the page at this line'}>
            {#if e.wholePage}
              <span class="root dim">Whole page ({e.untranscribed ? 'not transcribed' : `${PLACEHOLDER_LABEL} not written`})</span>
              {#each v.shown as c (c.index)}
                <span class="kid" style="padding-left: {Math.min(c.depth, 4) * 14}px">{c.text}</span>
              {/each}
            {:else}
              <span class="root">{#each parts(e.rootText) as p, i}{#if i % 2}<mark>{p}</mark>{:else}{p}{/if}{/each}</span>
              {#each v.shown as c (c.index)}
                <span class="kid" style="padding-left: {Math.min(c.depth, 4) * 14}px">{c.text}</span>
              {/each}
            {/if}
          </button>
          {#if v.more}
            <button type="button" class="more" on:click={() => toggle(e)}>… {v.more} more {plural(v.more, 'line')}</button>
          {:else if expanded[blockId(e)]}
            <button type="button" class="more" on:click={() => toggle(e)}>Show less</button>
          {/if}
          {#if also.length}
            <div class="also">Page also tagged {#each also as t (t)}<TagChip tag={t} />{/each}</div>
          {/if}
        </div>
        <ProjectPicker text={blockText(e)} pageTags={$pageTags[e.key] || []} disabled={!!busy[blockId(e)]}
          label="Project for the block on {where(e.record)}" onPick={(n) => assign(e, n)} />
      </div>
    {/each}
  </div>
  {#if entries.length > FIRST}
    <button type="button" class="more" on:click={() => (all = !all)}>{all ? 'Show fewer' : `Show all ${entries.length}`}</button>
  {/if}
</section>

<style>
  .pa { margin-top: 22px; max-width: 980px; }
  h3 { margin: 0 0 8px; font-family: var(--font-head); font-size: 16px; font-weight: 600; color: var(--text); }
  .n { color: var(--text-soft); font-weight: 400; letter-spacing: 0; text-transform: none; }
  .list { background: var(--paper); border: 1px solid var(--rule); border-radius: var(--radius); }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) 250px; gap: 8px 16px; align-items: start; padding: 10px 12px; }
  .row + .row { border-top: 1px solid var(--rule-soft); }
  @media (max-width: 640px) { .row { grid-template-columns: minmax(0, 1fr); } }
  .body { min-width: 0; }
  .src { font-size: 12px; }
  .lnk { padding: 0; border: none; background: none; font: inherit; color: var(--link); cursor: pointer; }
  .lnk:hover { text-decoration: underline; }
  .when { margin-left: 6px; color: var(--text-soft); }
  .blk {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 100%;
    padding: 2px 0;
    border: none;
    background: none;
    text-align: left;
    font: inherit;
    cursor: pointer;
  }
  .blk:hover .root { text-decoration: underline; text-decoration-color: var(--rule); }
  .blk:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  .root { font-size: 13.5px; color: var(--text); font-weight: 500; overflow-wrap: anywhere; }
  .root mark { background: none; color: var(--attention); font-weight: 700; }
  .kid { font-size: 12.5px; color: var(--text-soft); overflow-wrap: anywhere; }
  .dim { color: var(--text-soft); font-weight: 400; }
  .also { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 3px; font-size: 12px; color: var(--text-soft); }
  .empty { margin: 0; padding: 14px 12px; font-size: 13px; color: var(--text-soft); }
  .more { margin: 2px 0 4px; padding: 0; border: none; background: none; color: var(--link); font-size: 12px; cursor: pointer; }
  .more:hover { text-decoration: underline; }
</style>
