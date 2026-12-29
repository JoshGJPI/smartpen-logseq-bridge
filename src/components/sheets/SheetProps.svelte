<!-- SheetProps.svelte: the right column: the selected item, several, or the sheet itself when none is. -->
<script>
  import { sheet, selectedItems } from '$stores/sheets.js';
  import { selectedPlaced } from '$stores/sheet-ink.js';
  import SheetSetup from './SheetSetup.svelte';
  import { isWords } from '$lib/sheets/words.js';
  import WordsProps from './WordsProps.svelte';
  import ItemProps from './ItemProps.svelte';
  import ItemArrange from './ItemArrange.svelte';
  import ManyProps from './ManyProps.svelte';
  import ItemStrokes from './ItemStrokes.svelte';
  import ItemLines from './ItemLines.svelte';

  const day = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
</script>

<aside aria-label="Properties">
  {#if $sheet.frozen}
    <p class="frozen">Frozen{$sheet.frozen.at ? ` on ${day($sheet.frozen.at)}` : ''}. The sheet keeps its own copy of the ink. Unfreeze it to change anything.</p>
  {/if}
  {#if $selectedPlaced}
    <!-- A box being typed in belongs to its item, so another item gets new ones. -->
    {#key $selectedPlaced.item.id}
      {#if isWords($selectedPlaced.item)}
        <WordsProps placed={$selectedPlaced} />
        <ItemArrange />
      {:else}
        <ItemProps placed={$selectedPlaced} />
        <ItemArrange />
        <ItemStrokes placed={$selectedPlaced} />
        <ItemLines placed={$selectedPlaced} />
      {/if}
    {/key}
  {:else if $selectedItems.size > 1}
    <ManyProps />
  {:else}
    <SheetSetup />
  {/if}
</aside>

<style>
  aside { flex: none; width: 276px; overflow-y: auto; padding: 14px 16px 28px; border-left: 1px solid var(--rule); font-size: 13.5px; }
  .frozen { margin: 0 0 14px; padding: 8px 10px; background: var(--attention-fill); color: var(--attention); line-height: 1.45; }
  aside :global(h3) { margin: 0 0 10px; font-size: 16px; }
  aside :global(h4) { margin: 20px 0 8px; padding-top: 14px; border-top: 1px solid var(--rule-soft); font-size: 14px; }
  aside :global(.pairs) { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 10px; }
  aside :global(.hint) { margin: 8px 0 0; font-size: 13px; line-height: 1.45; color: var(--text-soft); }
  aside :global(label.wide) { display: flex; flex-direction: column; gap: 3px; margin-bottom: 12px; color: var(--text-soft); }
  aside :global(input:not([type='range'])), aside :global(select) {
    width: 100%; min-width: 0; padding: 4px 7px; border: 1px solid var(--rule); border-radius: var(--radius);
    background: var(--paper); color: var(--text); font: inherit;
  }
  aside :global(input:disabled), aside :global(select:disabled) { opacity: 0.6; }
</style>
