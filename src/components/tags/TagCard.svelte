<!--
  TagCard.svelte — one tag on the Library home in Tag grouping (v3.1.0 page
  tags; mockup 4): a fan of its most recently written pages, the tag, page and notebook counts. `untagged` draws the
  dashed Untagged card. Numbers come from tagCards() / untaggedCard() (sidecar
  + scan); only the fan's thumbnails read pages, on screen (PageThumb).

  Field Book slice 6: a project's name under its number, and what is open under the tag (`tasks`).
-->
<script>
  import PageThumb from '../viewer/PageThumb.svelte';
  import TagChip from './TagChip.svelte';
  import { plural } from '$lib/plural.js';
  import { tagInfo } from '$stores/tags.js';
  import { infoOf, isProjectTag } from '$lib/tags.js';
  import { openTaskText } from '$lib/library-facts.js';
  import { relativeDay } from '$lib/library-home.js';
  import { dayKey } from '$lib/timeline.js';

  /** From tagCards() or untaggedCard(). */
  export let card;
  export let untagged = false;
  /** Its open tasks, `{ todo, waiting }` (lib/library-facts.js openTasksByTag), or undefined. */
  export let tasks = undefined;
  export let onOpen = () => {};

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

  $: fan = (card.fan || []).slice(0, 3).reverse();
  $: label = untagged ? 'Untagged pages' : card.tag;
  $: meta = `${card.pageCount} ${plural(card.pageCount, 'page')} · ${card.notebookCount} ${plural(card.notebookCount, 'notebook')}`;
  $: name = !untagged && isProjectTag(card.tag) ? infoOf($tagInfo, card.tag).name || '' : '';
  $: last = card.lastMs ? `last written ${relativeDay(dayKey(card.lastMs))}` : '';
  $: open = openTaskText(tasks);
</script>

<button type="button" class="tc" class:untagged on:click={onOpen} title="Open {label}{name ? ` ${name}` : ''}: {meta}">
  <span class="tc-fan" class:n2={fan.length === 2}>
    {#each fan as r, i (`${r.book}/${idOf(r)}`)}
      <span class="tc-sheet s{fan.length - 1 - i}">
        <PageThumb book={r.book} pageId={idOf(r)} height="100%" />
      </span>
    {/each}
  </span>
  <span class="tc-body">
    <span class="tc-title">
      {#if untagged}<span class="tc-un">Untagged</span>{:else}<TagChip tag={card.tag} />{/if}
      {#if name}<span class="tc-name">{name}</span>{/if}
    </span>
    {#if open}<span>{open}</span>{/if}
    {#if untagged}<span>Pages with no tag yet</span>{/if}
    <span class="tc-soft">{meta}</span>
    {#if last}<span class="tc-soft">{last}</span>{/if}
  </span>
</button>

<style>
  .tc {
    display: flex; flex-direction: column; min-width: 0; padding: 0; border: 1px solid var(--rule); background: var(--paper);
    color: var(--text); font: inherit; font-size: 13px; text-align: left; cursor: pointer; overflow: hidden;
  }
  .tc:hover { border-color: var(--link); }
  .tc.untagged { border-style: dashed; background: none; }
  .tc-fan { position: relative; height: 104px; background: var(--hover); border-bottom: 1px solid var(--rule); overflow: hidden; }
  .untagged .tc-fan { background: none; }
  .tc-sheet { position: absolute; top: 12px; bottom: -14px; left: 50%; width: 42%; border: 1px solid var(--rule); background: var(--paper); overflow: hidden; }
  .tc-sheet.s0 { transform: translateX(-50%); z-index: 3; }
  .tc-sheet.s1 { transform: translateX(-96%) rotate(-4deg); z-index: 2; }
  .tc-sheet.s2 { transform: translateX(-4%) rotate(4deg); z-index: 1; }
  .tc-fan.n2 .tc-sheet.s1 { transform: translateX(-80%) rotate(-4deg); }
  .tc-body { display: flex; flex-direction: column; gap: 2px; padding: 9px 12px 10px; min-width: 0; }
  .tc-title { display: flex; align-items: center; gap: 10px; min-width: 0; margin-bottom: 3px; }
  .tc-title :global(.tg.tg) { flex: none; max-width: 100%; font-size: 16px; line-height: 22px; padding-left: 8px; padding-right: 8px; }
  .tc-name { min-width: 0; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tc-un { font-family: var(--font-head); font-size: 17px; font-weight: 600; }
  .tc-soft { color: var(--text-soft); }
</style>
