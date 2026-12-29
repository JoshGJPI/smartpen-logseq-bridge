<!--
  SheetsView.svelte: the Sheets destination (docs/SHEETS-SPEC.md): the list of sheets, or the open one with its bar, the
  paper and its properties. What is on the sheet and what can be added are in the left panel (SheetItemsPanel,
  SheetAddPanel). Keys are lib/sheets/view.js sheetKey; they stand down while typing, under a dialog and when handled.
-->
<script>
  import { openSheetId, sheet, sheetProblem, selectedItems, selectItem, undoSheet, redoSheet } from '$stores/sheets.js';
  import { removeFromSheet } from '$stores/sheet-actions.js';
  import { hidingPlaced, startHiding, stopHiding, setHideTool } from '$stores/sheet-hide.js';
  import { isTypingTarget, modalOpen } from '$lib/left-panel.js';
  import { sheetKey } from '$lib/sheets/view.js';
  import SheetList from './SheetList.svelte';
  import SheetBar from './SheetBar.svelte';
  import SheetStage from './SheetStage.svelte';
  import SheetProps from './SheetProps.svelte';
  import TextButton from '../ui/TextButton.svelte';

  let stage;
  let zoom = 1;

  const ACTIONS = {
    undo: undoSheet,
    redo: redoSheet,
    'zoom-in': () => stage?.zoomBy(1.25),
    'zoom-out': () => stage?.zoomBy(0.8),
    fit: () => stage?.fit(),
    remove: () => [...$selectedItems].forEach(removeFromSheet),
    deselect: () => selectItem(null),
    'start-hiding': () => { if ($selectedItems.size === 1) startHiding([...$selectedItems][0]); },
    hide: () => setHideTool('hide'),
    show: () => setHideTool('show'),
    only: () => setHideTool('only'),
    done: () => { if (!stage?.dropLoop()) stopHiding(); }
  };

  function onKey(e) {
    if (!$sheet || e.defaultPrevented || e.isComposing || isTypingTarget(e.target) || modalOpen()) return;
    const key = sheetKey(e, !!$hidingPlaced);
    if (!key) return;
    e.preventDefault();
    ACTIONS[key]();
  }
</script>

<svelte:window on:keydown={onKey} />

{#if $openSheetId === null}
  <SheetList />
{:else if $sheetProblem}
  <div class="problem" role="alert">
    <p>{$sheetProblem}</p>
    <TextButton tone="link" icon="back" on:click={() => openSheetId.set(null)}>All sheets</TextButton>
  </div>
{:else if $sheet}
  <SheetBar {zoom} onZoom={(f) => stage.zoomBy(f)} onFit={() => stage.fit()} />
  <div class="work">
    {#key $openSheetId}<SheetStage bind:this={stage} bind:zoom />{/key}
    <SheetProps />
  </div>
{/if}

<style>
  .work { flex: 1; display: flex; min-height: 0; }
  .problem { padding: 40px 32px; max-width: 520px; }
  .problem p { margin: 0 0 12px; font-size: 15px; }
</style>
