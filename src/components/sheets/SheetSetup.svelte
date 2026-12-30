<!-- SheetSetup.svelte: the paper: width and height, margin, spacing and what goes round the drawing. Shown when no item is selected. -->
<script>
  import { sheet, editSheet } from '$stores/sheets.js';
  import { setPaper } from '$lib/sheets/edits.js';
  import { hasBorder } from '$lib/sheets/sizes.js';
  import { placedItems } from '$stores/sheet-ink.js';
  import { isInside } from '$lib/sheets/layout.js';
  import { plural } from '$lib/plural.js';
  import PaperSize from './PaperSize.svelte';
  import InchField from './InchField.svelte';
  import SheetFrame from './SheetFrame.svelte';

  $: off = !!$sheet.frozen;
  $: past = $placedItems.filter((p) => p.box && !isInside(p.box, { x0: 0, y0: 0, x1: $sheet.w, y1: $sheet.h })).length;
  const set = (patch) => editSheet((s) => setPaper(s, patch));
</script>

<h3>Sheet</h3>
<PaperSize w={$sheet.w} h={$sheet.h} disabled={off} onChange={set} />
{#if past}<p class="outside">{past} {plural(past, 'item')} {past === 1 ? 'goes' : 'go'} past the edge of the paper.</p>{/if}

{#if !hasBorder($sheet)}
  <h4>Margin</h4>
  <div class="pairs"><InchField label="All sides" value={$sheet.marginIn} disabled={off} onCommit={(v) => set({ marginIn: v })} /></div>
  <p class="hint">Only a guide: the dashed line doesn’t print.</p>
{/if}

<h4>Between items</h4>
<div class="pairs">
  <InchField label="Spacing" value={$sheet.spacing} disabled={off} onCommit={(v) => set({ spacing: v })} />
  <InchField label="Grid" value={$sheet.grid} positive disabled={off} onCommit={(v) => set({ grid: v })} />
</div>
<p class="hint">Spacing is the gap a drag snaps to and Tidy up leaves.</p>

<SheetFrame />

<style>
  .outside { margin: 0 0 8px; color: var(--attention); }
</style>
