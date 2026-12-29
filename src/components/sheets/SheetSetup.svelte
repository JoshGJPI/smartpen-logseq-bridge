<!-- SheetSetup.svelte: the paper: size, way up, margin, spacing and caption. Shown when no item is selected. -->
<script>
  import { sheet, editSheet, endSheetMerge } from '$stores/sheets.js';
  import { setPaper } from '$lib/sheets/edits.js';
  import { TEMPLATES } from '$lib/sheets/normalize.js';
  import { SHEET_SIZES, sizeLabel, sheetDims } from '$lib/sheets/sizes.js';
  import { formatInches } from '$lib/sheets/inches.js';
  import Segmented from '../ui/Segmented.svelte';
  import InchField from './InchField.svelte';

  const GROUPS = [...new Set(SHEET_SIZES.map((s) => s.group))];
  $: off = !!$sheet.frozen;
  $: dims = sheetDims($sheet);
  const set = (patch, merge) => editSheet((s) => setPaper(s, patch), { merge });
</script>

<h3>Sheet</h3>
<label class="wide">Paper
  <select value={$sheet.size} disabled={off} on:change={(e) => set({ size: e.currentTarget.value })}>
    {#each GROUPS as g}<optgroup label={g}>{#each SHEET_SIZES.filter((s) => s.group === g) as s (s.id)}<option value={s.id}>{sizeLabel(s.id)}</option>{/each}</optgroup>{/each}
  </select>
</label>
<Segmented label="Way up" value={$sheet.landscape ? 'l' : 'p'} onChange={(v) => set({ landscape: v === 'l' })}
  items={[{ id: 'p', label: 'Portrait', disabled: off }, { id: 'l', label: 'Landscape', disabled: off }]} />
<p class="hint">{formatInches(dims.w)} wide, {formatInches(dims.h)} high.</p>

<h4>Margin</h4>
<div class="pairs"><InchField label="All sides" value={$sheet.marginIn} disabled={off} onCommit={(v) => set({ marginIn: v })} /></div>
<p class="hint">Only a guide: the dashed line doesn’t print.</p>

<h4>Between items</h4>
<div class="pairs">
  <InchField label="Spacing" value={$sheet.spacing} disabled={off} onCommit={(v) => set({ spacing: v })} />
  <InchField label="Grid" value={$sheet.grid} positive disabled={off} onCommit={(v) => set({ grid: v })} />
</div>
<p class="hint">Spacing is the gap a drag snaps to and Tidy up leaves.</p>

<h4>Below the drawing</h4>
<Segmented label="Below the drawing" value={$sheet.template} onChange={(v) => set({ template: v })}
  items={TEMPLATES.map((t) => ({ id: t.id, label: t.id === 'caption' ? 'Caption' : 'Nothing', disabled: off }))} />
{#if $sheet.template === 'caption'}
  <label class="wide caption">Caption
    <input type="text" value={$sheet.fields.caption || ''} disabled={off} maxlength="200"
      on:input={(e) => set({ caption: e.currentTarget.value }, 'caption')} on:blur={endSheetMerge} />
  </label>
{/if}

<style>
  .caption { margin-top: 12px; }
</style>
