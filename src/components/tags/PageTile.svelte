<!--
  PageTile.svelte — one page in a Library page grid (v3.1.0 page tags;
  mockups 3 and 5): the thumbnail, P12 (with its notebook on the line above when
  the grid spans notebooks), the days it was written (first–last, v3.11.0), its status mark (v4.0.0, V4-21: ✓
  transcribed, ↻ to relink when the thumbnail's read found its lines not linked to the ink, a grey ✓ until read,
  no mark when not transcribed), and the page's tags
  (first two, then +N). Tags come from the tags store, never from reading the
  page; the thumbnail keeps PageThumb's on-screen-only loading.

  Hover shows "+ tag" (the chip editor in a small popover); a small tag-shaped
  badge (never a dot, V4-21) marks a page with an unreviewed project-number suggestion. In select mode a click
  ticks the page (shift-click ticks a range; PageGrid decides).
-->
<script>
  import { tick } from 'svelte';
  import { pageTags, setPageTagList } from '$stores/tags.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { tileDateRange, writtenRange } from '$lib/library-home.js';
  import { plural } from '$lib/plural.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { pageLabel } from '$utils/formatting.js';
  import { pageStatusMark } from '$lib/library-contents.js';
  import PageThumb from '../viewer/PageThumb.svelte';
  import TagChip from './TagChip.svelte';
  import TagInput from './TagInput.svelte';
  import Icon from '../ui/Icon.svelte';

  /** `{ record, key, pageId, first, last, days, transcribed }` */
  export let tile;
  /** Notebook name to show before P12, or '' (a single notebook's grid). */
  export let notebook = '';
  export let selecting = false;
  export let selected = false;
  /** An unreviewed suggestion on this page. */
  export let pending = false;
  /** (event) => void: open, or tick in select mode */
  export let onClick = () => {};
  /** Left off the label chips (a tag's own page, v3.14.0); the tag editor still has it. */
  export let hideTag = null;

  /** From the thumbnail's read: true / false, null until read. */
  let linked = null;
  let popOpen = false;
  let pop;
  let input;

  $: tags = $pageTags[tile.key] || [];
  $: labelTags = hideTag ? tags.filter((t) => t !== hideTag) : tags;
  $: shown = labelTags.slice(0, 2);
  $: book = tile.record.book;
  $: name = pageLabel(book, tile.pageId, $bookAliases);
  $: status = pageStatusMark(tile.transcribed, linked === false);
  $: title = `${name} · ${(tile.record.strokeCount || 0).toLocaleString()} strokes · ${tile.first ? `${writtenRange(tile.first, tile.last)}${tile.days > 1 ? ` (${tile.days} ${plural(tile.days, 'day')})` : ''}` : 'no dated ink'} · ${status.label}${tags.length ? ` · ${tags.join(', ')}` : ''}`;
  $: if (selecting) popOpen = false;

  async function openPop() {
    popOpen = true;
    await tick();
    input && input.focus();
  }

  function onFocusOut(e) {
    if (pop && !pop.contains(e.relatedTarget)) popOpen = false;
  }
</script>

<div class="pt" class:sel={selected} class:selecting>
  <button type="button" class="pt-open" on:click={onClick} {title} aria-pressed={selecting ? selected : undefined}>
    <PageThumb {book} pageId={tile.pageId} height="150px" bind:linked />
    <span class="pt-label">
      <span class="pt-page">P{tile.pageId}</span>
      {#if tile.first}<span class="pt-date">{tileDateRange(tile.first, tile.last)}</span>{/if}
      {#if status.mark}<span class="pt-tx" class:relink={linked === false} class:unknown={linked === null} role="img" aria-label={status.label}><Icon name={linked === false ? 'refresh' : 'check'} size={15} /></span>{/if}
    </span>
    {#if notebook}<span class="pt-nb">{notebook}</span>{/if}
    {#if labelTags.length}
      <span class="pt-tags">
        {#each shown as t (t)}<TagChip tag={t} />{/each}
        {#if labelTags.length > 2}<span class="pt-n">+{labelTags.length - 2}</span>{/if}
      </span>
    {/if}
  </button>

  {#if selecting}
    <span class="pt-tick" aria-hidden="true">{#if selected}<Icon name="check" size={16} />{/if}</span>
  {:else if $dataFolderReady}
    <button type="button" class="pt-add" class:shift={pending} on:click={openPop} title="Tag {name}">+ tag</button>
  {/if}
  {#if pending && !selecting}<span class="pt-sug" title="Suggested project number to review" aria-label="Suggested project number to review">#</span>{/if}

  {#if popOpen}
    <div class="pt-pop" bind:this={pop} on:focusout={onFocusOut}>
      <TagInput
        bind:this={input}
        {tags}
        label="Tags for {name}"
        onAdd={(t, typeAs) => setPageTagList(book, tile.pageId, [...tags, t], { typeAs })}
        onRemove={(t) => setPageTagList(book, tile.pageId, tags.filter((x) => x !== t))}
      />
    </div>
  {/if}
</div>

<style>
.pt { position: relative; display: flex; min-width: 0; border: 1px solid var(--rule); background: var(--paper); }
  .pt:hover, .pt:focus-within { border-color: var(--link); }
  .pt.sel { border-color: var(--link); box-shadow: 0 0 0 1.5px var(--link); }
  .pt-open {
    flex: 1; display: flex; flex-direction: column; min-width: 0; padding: 0 0 8px; border: none; background: none;
    overflow: hidden; cursor: pointer; text-align: left;
  }
  .pt-open:focus-visible { outline-offset: -2px; }
  .pt-label {
    display: flex; align-items: center; gap: 8px; min-width: 0; padding: 6px 9px 0; border-top: 1px solid var(--rule);
    font-size: 12.5px; color: var(--text); white-space: nowrap;
  }
  .pt-page { flex: none; font-family: var(--font-mono); font-size: 14px; font-weight: 700; }
  .pt-date { color: var(--text-soft); min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .pt-tx { display: inline-flex; flex: none; margin-left: auto; color: var(--success); }
  .pt-tx.relink { color: var(--attention); }
  .pt-tx.unknown { color: var(--text-soft); }
  /* Its own line (v3.11.0), so a date range never squeezes the notebook out. */
  .pt-nb { min-width: 0; padding: 1px 9px 0; font-size: 12.5px; color: var(--text-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pt-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; min-width: 0; padding: 5px 9px 0; }
  .pt-n { font-size: 12.5px; color: var(--text-soft); }

  .pt-tick {
    position: absolute; top: 6px; left: 6px; width: 20px; height: 20px; display: flex; align-items: center; justify-content: center;
    border: 1.5px solid var(--text-soft); border-radius: var(--radius); background: var(--paper); color: var(--paper); pointer-events: none;
  }
  .pt.sel .pt-tick { border-color: var(--link); background: var(--link); }
  .pt-add {
    position: absolute; top: 6px; right: 6px; display: none; padding: 1px 8px; border: 1px solid var(--rule); border-radius: var(--radius);
    background: var(--paper); color: var(--link); font-size: 12.5px; cursor: pointer;
  }
  .pt-add:hover { background: var(--hover); }
  .pt-add.shift { right: 26px; }
  .pt:hover .pt-add, .pt-add:focus-visible { display: block; }
  /* A small tag shape (a point on the left), not a dot: a suggestion is a tag to review. */
  .pt-sug {
    position: absolute; top: 8px; right: 6px; height: 16px; padding: 0 4px 0 8px; display: inline-flex; align-items: center;
    background: var(--attention-fill); color: var(--attention); font-size: 12px; font-weight: 700; line-height: 1;
    clip-path: polygon(5px 0, 100% 0, 100% 100%, 5px 100%, 0 50%);
  }
  .pt-pop {
    position: absolute; top: 32px; right: 4px; left: 4px; z-index: 30; min-width: 200px; padding: 6px;
    border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); box-shadow: var(--shadow-menu);
  }
</style>
