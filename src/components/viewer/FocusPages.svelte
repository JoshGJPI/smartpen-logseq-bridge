<!--
  FocusPages.svelte — focus mode's Pages column: the reading order as thumbnails, by twos as the page turns pair them
  (lib/viewer/focus-mode.js focusGroups), or one page each in One page. The open ones are outlined in orange. A click
  opens that pair through the reader, which asks about an unsaved transcript first.

  Thumbnails are PageThumb's: read only when on screen and never through the reader's page cache. All N pages goes to
  the page grid (or the tag's pages) and so leaves focus mode.
-->
<script>
  import { afterUpdate, onMount, tick } from 'svelte';
  import { bookAliases } from '$stores';
  import { pageIdOf } from '$lib/viewer/page-reader.js';
  import { focusGroups } from '$lib/viewer/focus-mode.js';
  import { pageLabel } from '$utils/formatting.js';
  import PageThumb from './PageThumb.svelte';
  import Resizer from '../ui/Resizer.svelte';
  import { panelWidths } from '$stores/panel-widths.js';
  import TextButton from '../ui/TextButton.svelte';

  export let pages = [];
  /** The open (left) page. */
  export let index = -1;
  export let spread = true;
  /** (record) => void */
  export let onOpen = () => {};
  export let onAll = () => {};

  let listEl, el;
  // The thumbnails are as tall as the column's width makes a page.
  $: width = $panelWidths['focus-pages'] || 176;
  $: thumbHeight = `${Math.round(((width - (spread ? 32 : 42)) / 2) * 1.31)}px`;
  $: groups = focusGroups(pages.length, index, spread);
  $: namesOf = (g) => g.map((i) => pageLabel(pages[i].book, pageIdOf(pages[i]), $bookAliases)).join(' and ');

  function show(block) {
    listEl?.querySelector('[aria-current]')?.scrollIntoView({ block });
  }
  onMount(async () => { await tick(); show('center'); });
  let shown = index;
  afterUpdate(() => {
    if (index === shown) return;
    shown = index;
    show('nearest');
  });
</script>

<aside class="fp" aria-label="Pages" bind:this={el} style:flex-basis="{width}px">
  <Resizer id="focus-pages" label="the pages" at="top:0; bottom:0; right:0;" measure={() => el.offsetWidth} room={() => window.innerWidth * 0.4} />
  <div class="fp-list" class:single={!spread} bind:this={listEl}>
    {#each groups as g (`${pages[g[0]].book}/${pageIdOf(pages[g[0]])}`)}
      {@const here = g.includes(index)}
      <button type="button" class="fp-pair" class:here aria-current={here ? 'page' : null} title={namesOf(g)} aria-label={namesOf(g)}
        on:click={() => { if (!here) onOpen(pages[g[0]]); }}>
        <span class="fp-thumbs">
          {#each g as i (`${pages[i].book}/${pageIdOf(pages[i])}`)}
            <PageThumb book={pages[i].book} pageId={pageIdOf(pages[i])} height={thumbHeight} />
          {/each}
          {#if spread && g.length === 1}<span class="fp-blank"></span>{/if}
        </span>
        <span class="fp-name">{g.map((i) => `P${pageIdOf(pages[i])}`).join(' · ')}</span>
      </button>
    {/each}
  </div>
  <div class="fp-all"><TextButton tone="link" title="Every page as a grid (leaves focus mode)" on:click={() => onAll()}>All {pages.length} pages</TextButton></div>
</aside>

<style>
  .fp { position: relative; flex: 0 0 176px; min-height: 0; display: flex; flex-direction: column; background: var(--page); border-right: 1px solid var(--rule); }
  .fp-list { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 14px 16px; scrollbar-width: thin; }
  .fp-list.single { display: grid; grid-template-columns: 1fr 1fr; align-content: start; gap: 12px 10px; }
  .fp-pair { flex: none; min-width: 0; padding: 0; border: none; background: none; color: var(--text-soft); text-align: left; cursor: pointer; }
  .fp-thumbs { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 1px; background: var(--rule); outline: 1px solid var(--rule); }
  .fp-thumbs :global(.thumb) { min-width: 0; padding: 4px; }
  .fp-blank { background: var(--paper); }
  .fp-pair:hover .fp-thumbs { outline-color: var(--link); }
  .here .fp-thumbs { outline: 2px solid var(--cover); outline-offset: 1px; }
  .here { color: var(--text); }
  .here .fp-name { font-weight: 600; }
  .fp-name { word-spacing: -0.3em; display: block; padding-top: 4px; font-family: var(--font-mono); font-size: 12.5px; line-height: 18px; }
  .fp-all { flex: none; padding: 6px 10px; border-top: 1px solid var(--rule); }
</style>
