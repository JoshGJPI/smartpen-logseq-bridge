<!-- ManyProps.svelte: the properties of several items at once: their size together, arranging, their lines, locking and removing them. -->
<script>
  import { sheet, selectedItems, editSheet } from '$stores/sheets.js';
  import { placedItems } from '$stores/sheet-ink.js';
  import { selectedMovable } from '$stores/sheet-move.js';
  import { removeFromSheet } from '$stores/sheet-actions.js';
  import { setAllLocked } from '$lib/sheets/edits.js';
  import { unionBox } from '$lib/sheets/layout.js';
  import { sizeText } from '$lib/sheets/view.js';
  import { isWords } from '$lib/sheets/words.js';
  import TextButton from '../ui/TextButton.svelte';
  import ItemArrange from './ItemArrange.svelte';
  import ItemLines from './ItemLines.svelte';

  $: chosen = $placedItems.filter((p) => $selectedItems.has(p.item.id));
  $: drawn = chosen.filter((p) => !isWords(p.item));
  $: locked = chosen.filter((p) => p.item.locked).length;
  const lock = (on) => editSheet((s) => setAllLocked(s, $selectedItems, on));
</script>

<h3>{chosen.length} items</h3>
<p class="size">{sizeText(unionBox(chosen.map((p) => p.box)))} together</p>
{#if locked && !$sheet.frozen}
  <p class="hint">{locked === chosen.length ? 'All are locked.' : `${locked} locked: ${locked === 1 ? 'it stays, and the others line up with it.' : 'they stay, and the others line up with them.'}`}</p>
{/if}
<ItemArrange />
{#if drawn.length}<ItemLines list={drawn} />{/if}
<h4>All of them</h4>
<div class="words">
  <TextButton tone="link" disabled={!!$sheet.frozen || locked === chosen.length} on:click={() => lock(true)}>Lock</TextButton>
  <TextButton tone="link" disabled={!!$sheet.frozen || !locked} on:click={() => lock(false)}>Unlock</TextButton>
  <TextButton tone="link" disabled={!$selectedMovable.length} title="Take them off this sheet. Their pages are not touched" on:click={() => removeFromSheet(...$selectedItems)}>Remove</TextButton>
</div>

<style>
  .size { margin: 0; color: var(--text-soft); }
  .words { display: flex; flex-wrap: wrap; gap: 2px 8px; margin-left: -6px; }
</style>
