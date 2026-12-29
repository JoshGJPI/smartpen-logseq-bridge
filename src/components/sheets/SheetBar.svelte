<!-- SheetBar.svelte: the open sheet's bar: back to the list, its name, how its save stands, undo, zoom, Freeze, Export and Save PDF. -->
<script>
  import { openSheetId, sheet, sheetSave, canUndoSheet, canRedoSheet, undoSheet, redoSheet, flushSheets } from '$stores/sheets.js';
  import { renameSheetFile, freezeOpenSheet, unfreezeOpenSheet, sheetBusy } from '$stores/sheet-actions.js';
  import { saveSheetPdf } from '$stores/sheet-export.js';
  import TextButton from '../ui/TextButton.svelte';
  import SolidButton from '../ui/SolidButton.svelte';
  import SheetDialog from './SheetDialog.svelte';
  import SheetExportDialog from './SheetExportDialog.svelte';

  /** 1 = the size it prints. */
  export let zoom = 1;
  /** (factor) => void */
  export let onZoom;
  export let onFit;

  let exporting = false;
  let renaming = false;
  async function rename({ name }) {
    await renameSheetFile($openSheetId, name);
    renaming = false;
  }
</script>

<div class="bar">
  <TextButton icon="back" on:click={() => openSheetId.set(null)}>All sheets</TextButton>
  <h2><button type="button" disabled={!!$sheet.frozen} title={$sheet.frozen ? $sheet.name : 'Rename…'} on:click={() => { renaming = true; }}>{$sheet.name}</button></h2>
  {#if $sheetSave.state === 'failed'}
    <span class="state bad" role="alert">{$sheetSave.error}</span>
    <TextButton tone="link" on:click={flushSheets}>Try again</TextButton>
  {:else}
    <span class="state" role="status">{$sheetSave.state === 'pending' ? 'Saving…' : 'Saved'}</span>
  {/if}
  <span class="gap"></span>
  <TextButton disabled={!$canUndoSheet} title="Undo (Ctrl Z)" on:click={undoSheet}>Undo</TextButton>
  <TextButton disabled={!$canRedoSheet} title="Redo (Ctrl Y)" on:click={redoSheet}>Redo</TextButton>
  <span class="sep"></span>
  <TextButton title="Zoom out (−)" aria-label="Zoom out" on:click={() => onZoom(0.8)}>−</TextButton>
  <span class="zoom" title="100% is about the size it prints">{Math.round(zoom * 100)}%</span>
  <TextButton title="Zoom in (+)" aria-label="Zoom in" on:click={() => onZoom(1.25)}>+</TextButton>
  <TextButton title="Fit the sheet (0)" on:click={onFit}>Fit</TextButton>
  <span class="sep"></span>
  {#if $sheet.frozen}
    <TextButton disabled={!!$sheetBusy} on:click={unfreezeOpenSheet}>Unfreeze…</TextButton>
  {:else}
    <TextButton disabled={!!$sheetBusy || !$sheet.items.length} title="For a finished print: keep the ink as it is now, whatever happens to the pages"
      on:click={freezeOpenSheet}>{$sheetBusy === 'freeze' ? 'Freezing…' : 'Freeze'}</TextButton>
  {/if}
  <TextButton disabled={!!$sheetBusy || !$sheet.items.length} title="Half size, Letter pages, PNG or SVG" on:click={() => { exporting = true; }}>Export…</TextButton>
  <SolidButton small disabled={!!$sheetBusy || !$sheet.items.length} on:click={() => saveSheetPdf()}>{$sheetBusy === 'pdf' ? 'Saving PDF…' : 'Save PDF…'}</SolidButton>
</div>

{#if exporting}<SheetExportDialog onClose={() => { exporting = false; }} />{/if}
{#if renaming}<SheetDialog rename name={$sheet.name} onSubmit={rename} onClose={() => { renaming = false; }} />{/if}

<style>
  .bar { flex: none; display: flex; align-items: center; flex-wrap: wrap; gap: 2px 4px; min-height: 45px; padding: 4px 16px 4px 10px; border-bottom: 1px solid var(--rule); }
  h2 { margin: 0 4px; min-width: 0; font-size: 17px; }
  h2 button { max-width: 340px; padding: 3px 6px; overflow: hidden; border: none; border-radius: var(--radius); background: none; color: var(--text); font: inherit; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
  h2 button:disabled { cursor: default; }
  h2 button:hover:not(:disabled) { background: var(--hover); }
  .state { font-size: 13px; color: var(--text-soft); }
  .bad { color: var(--error); font-weight: 600; }
  .gap { flex: 1; }
  .sep { width: 1px; height: 20px; margin: 0 6px; background: var(--rule); }
  .zoom { min-width: 42px; font-size: 13px; text-align: center; font-variant-numeric: tabular-nums; }
</style>
