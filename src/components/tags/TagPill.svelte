<!--
  TagPill.svelte — one tag on the Library home in Tag grouping when the
  display is List (v3.11.0, stored as 'pills'): the tag, then its page and notebook counts, no
  thumbnails, so many tags fit on a screen. `untagged` is the
  Untagged row. Same card data as TagCard (tagCards() / untaggedCard()); it
  reads no page. Field Book slice 6: a ruled row with the project's name and open tasks; it was a framed pill.
-->
<script>
  import TagChip from './TagChip.svelte';
  import { plural } from '$lib/plural.js';
  import { tagInfo } from '$stores/tags.js';
  import { infoOf, isProjectTag } from '$lib/tags.js';
  import { openTaskText } from '$lib/library-facts.js';

  /** From tagCards() or untaggedCard(). */
  export let card;
  export let untagged = false;
  /** Its open tasks, `{ todo, waiting }`, or undefined. */
  export let tasks = undefined;
  export let onOpen = () => {};

  $: label = untagged ? 'Untagged pages' : card.tag;
  $: pages = `${card.pageCount} ${plural(card.pageCount, 'page')}`;
  $: books = `${card.notebookCount} ${plural(card.notebookCount, 'notebook')}`;
  $: name = !untagged && isProjectTag(card.tag) ? infoOf($tagInfo, card.tag).name || '' : '';
</script>

<button type="button" class="tpl" on:click={onOpen} title="Open {label}{name ? ` ${name}` : ''}: {pages} · {books}">
  {#if untagged}<span class="un">Untagged</span>{:else}<TagChip tag={card.tag} />{/if}
  <span class="name">{name}</span>
  <span class="open">{openTaskText(tasks)}</span>
  <span class="n">{pages}</span>
  <span class="n nb">{books}</span>
</button>

<style>
  .tpl {
    display: grid; grid-template-columns: auto minmax(0, 1fr) auto 56px 80px; align-items: center; gap: 10px; width: 100%; min-width: 0; padding: 5px 4px;
    border: none; border-bottom: 1px solid var(--rule); background: none; color: var(--text); font: inherit; font-size: 13.5px; text-align: left; cursor: pointer;
  }
  .tpl:hover { background: var(--hover); }
  .tpl:focus-visible { outline-offset: -2px; }
  .un { font-weight: 600; }
  .name { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .open { font-size: 13px; white-space: nowrap; }
  .n { font-size: 13px; color: var(--text-soft); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
</style>
