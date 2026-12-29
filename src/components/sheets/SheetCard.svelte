<!-- SheetCard.svelte: the whole sheet, small, on its card in the list. Drawn once it is on the screen (stores/sheet-cards.js). -->
<script>
  import { onMount, onDestroy } from 'svelte';
  import { sheetCard, cardRound } from '$stores/sheet-cards.js';
  import { cardSize } from '$lib/sheets/card.js';

  /** A row of sheetList. */
  export let row;

  let el;
  let visible = false;
  let gone = false;
  let src = '';
  let observer = null;

  $: size = cardSize(row);
  $: if (visible) draw(row.id, row.updated, $cardRound);

  let asked = '';
  async function draw(id, updated, round) {
    const key = `${id}:${updated}:${round}`;
    if (key === asked) return; // the list was only read again
    asked = key;
    const svg = await sheetCard(row, () => !gone && asked === key);
    if (gone || asked !== key) return;
    release();
    // An img: a title block's own ids and styles stay inside it.
    src = svg ? URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })) : '';
  }
  const release = () => { if (src) URL.revokeObjectURL(src); };

  onMount(() => {
    observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      visible = true;
      observer.disconnect();
    }, { rootMargin: '150px' });
    observer.observe(el);
  });
  onDestroy(() => {
    gone = true;
    observer?.disconnect();
    release();
  });
</script>

<span class="paper" bind:this={el} style:width="{size.w}px" style:height="{size.h}px">{#if src}<img {src} alt="" width={size.w} height={size.h} />{/if}</span>

<style>
  .paper { display: block; overflow: hidden; background: var(--paper); box-shadow: var(--shadow-page); }
  img { display: block; }
</style>
