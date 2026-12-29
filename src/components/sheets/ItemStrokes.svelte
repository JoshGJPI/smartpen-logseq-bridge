<!-- ItemStrokes.svelte: how much of the selected item's ink shows, and the ways to hide strokes and get them back. -->
<script>
  import { sheet } from '$stores/sheets.js';
  import { hidingPlaced, canHide, startHiding, stopHiding, showAllStrokes } from '$stores/sheet-hide.js';
  import { canEditItem } from '$lib/sheets/edits.js';
  import { hiddenStrokes, hasRule } from '$lib/sheets/hide.js';
  import { plural } from '$lib/plural.js';
  import TextButton from '../ui/TextButton.svelte';

  export let placed;

  $: ({ item, ink } = placed);
  $: all = ink ? ink.strokes.length : 0;
  $: hidden = ink ? hiddenStrokes(ink, item).length : 0;
</script>

{#if ink}
  <h4>Strokes</h4>
  <p class="count">{all.toLocaleString()} {plural(all, 'stroke')}{hidden ? `, ${hidden.toLocaleString()} hidden` : ''}</p>
  {#if hasRule(item)}
    <p class="hint">{Array.isArray(item.only) ? 'Ink added to the page later stays hidden (Keep only).' : 'Ink added to the page later shows.'}</p>
  {/if}
  <div class="acts">
    {#if $hidingPlaced}
      <TextButton tone="link" on:click={stopHiding}>Done hiding</TextButton>
    {:else}
      <TextButton tone="link" disabled={!canHide($sheet, placed)} title="Leave strokes out on this sheet. The page is not touched" on:click={() => startHiding(item.id)}>Hide strokes…</TextButton>
    {/if}
    {#if hasRule(item)}
      <TextButton tone="link" disabled={!canEditItem($sheet, item)} title="Bring every hidden stroke back" on:click={() => showAllStrokes(item.id)}>Show all</TextButton>
    {/if}
  </div>
{/if}

<style>
  .count { margin: 0; }
  .acts { display: flex; flex-wrap: wrap; gap: 2px 8px; margin: 6px 0 0 -6px; }
</style>
