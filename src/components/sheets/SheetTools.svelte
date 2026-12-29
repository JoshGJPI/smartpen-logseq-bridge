<!-- SheetTools.svelte: above the rulers: what a drag snaps to, Measure and Tidy up. A press here leaves the keyboard alone, so Space still moves the paper. -->
<script>
  import { sheet } from '$stores/sheets.js';
  import { tidyUp } from '$stores/sheet-actions.js';
  import { snaps, toggleSnap } from '$stores/sheet-move.js';
  import { measuring, startMeasuring, stopMeasuring } from '$stores/sheet-measure.js';
  import { formatInches } from '$lib/sheets/inches.js';
  import TextButton from '../ui/TextButton.svelte';

  $: spacing = formatInches($sheet.spacing);
  $: SNAPS = [
    { id: 'objects', label: 'Objects', title: 'Edges and centers of other items, and the same size as another' },
    { id: 'spacing', label: 'Spacing', title: `${spacing} from another item, or the same gap as between others` },
    { id: 'sheet', label: 'Sheet', title: 'The margins, the edges and the center of the sheet, and round percentages, or standard scales on an item with a known length' },
    { id: 'grid', label: 'Grid', title: `Every ${formatInches($sheet.grid)}, when nothing else is near` }
  ];
</script>

<div class="tools" role="presentation" on:mousedown|preventDefault>
  <div class="snaps" role="group" aria-label="Snap to">
    <span title="Hold Ctrl while dragging to turn snapping off, or on">Snap to</span>
    {#each SNAPS as s (s.id)}<TextButton pressed={$snaps[s.id]} title={s.title} on:click={() => toggleSnap(s.id)}>{s.label}</TextButton>{/each}
  </div>
  <span class="gap"></span>
  <TextButton pressed={$measuring?.kind === 'measure'} title="The distance between two points (M). It changes nothing and never prints"
    on:click={() => ($measuring ? stopMeasuring() : startMeasuring())}>Measure</TextButton>
  <TextButton disabled={!!$sheet.frozen || !$sheet.items.some((i) => !i.locked)} title="Lay every item out in rows inside the margins, {spacing} apart. Locked ones stay"
    on:click={tidyUp}>Tidy up</TextButton>
</div>

<style>
  .tools { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; padding: 3px 12px; border-bottom: 1px solid var(--rule); }
  .snaps { display: flex; align-items: center; gap: 4px; }
  .gap { flex: 1; }
  .snaps span { margin-right: 4px; font-size: 13px; color: var(--text-soft); }
</style>
