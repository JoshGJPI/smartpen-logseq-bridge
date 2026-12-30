<!--
  SheetsView.svelte: the Sheets destination (docs/SHEETS-SPEC.md): the list of sheets, or the open one with its bar, the
  paper and its properties. What is on the sheet and what can be added are in the left panel (SheetItemsPanel,
  SheetAddPanel). Keys are lib/sheets/view.js sheetKey; they stand down while typing, under a dialog and when handled.
-->
<script>
  import { openSheetId, sheet, sheetProblem, selectedItems, selectItem, selectItems, undoSheet, redoSheet } from '$stores/sheets.js';
  import { removeFromSheet, restackSelected } from '$stores/sheet-actions.js';
  import { hidingPlaced, startHiding, stopHiding, setHideTool } from '$stores/sheet-hide.js';
  import { measuring, startMeasuring, stopMeasuring } from '$stores/sheet-measure.js';
  import { nudge, endNudge } from '$stores/sheet-move.js';
  import { isTypingTarget, modalOpen } from '$lib/left-panel.js';
  import { sheetKey, arrowMove } from '$lib/sheets/view.js';
  import SheetList from './SheetList.svelte';
  import SheetBar from './SheetBar.svelte';
  import SheetStage from './SheetStage.svelte';
  import SheetProps from './SheetProps.svelte';
  import { lettersDialog } from '$stores/letters.js';
  import LettersDialog from './LettersDialog.svelte';
  import TextButton from '../ui/TextButton.svelte';

  let stage;
  let zoom = 1;

  const ACTIONS = {
    undo: undoSheet,
    redo: redoSheet,
    'zoom-in': () => stage?.zoomBy(1.25),
    'zoom-out': () => stage?.zoomBy(0.8),
    fit: () => stage?.fit(),
    remove: () => removeFromSheet(...$selectedItems),
    all: () => selectItems($sheet.items.map((i) => i.id)),
    forward: () => restackSelected('forward'),
    back: () => restackSelected('back'),
    front: () => restackSelected('front'),
    bottom: () => restackSelected('bottom'),
    deselect: () => { if (!stage?.drop()) selectItem(null); },
    'start-hiding': () => { if ($selectedItems.size === 1) startHiding([...$selectedItems][0]); },
    hide: () => setHideTool('hide'),
    show: () => setHideTool('show'),
    only: () => setHideTool('only'),
    measure: () => { if ($measuring) stopMeasuring(); else startMeasuring(); },
    done: () => {
      if (stage?.drop()) return;
      stopHiding();
      stopMeasuring();
    }
  };

  function onKey(e) {
    if (!$sheet || e.defaultPrevented || e.isComposing || (isTypingTarget(e.target) && e.target.type !== 'checkbox') || modalOpen()) return;
    const mode = $hidingPlaced ? 'hide' : $measuring ? 'measure' : '';
    const by = !mode && arrowMove(e);
    if (by) {
      if (stage?.busy() || nudge(by.dx, by.dy)) e.preventDefault();
      return;
    }
    const key = sheetKey(e, mode);
    if (!key) return;
    e.preventDefault();
    if (stage?.busy() && e.key !== 'Escape') return; // in the middle of a drag
    endNudge();
    ACTIONS[key]();
  }
  const onKeyUp = (e) => { if (e.key.startsWith('Arrow')) endNudge(); };
</script>

<svelte:window on:keydown={onKey} on:keyup={onKeyUp} />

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

{#if $lettersDialog}
  <LettersDialog onClose={() => lettersDialog.set(null)} onSaved={() => { const { then } = $lettersDialog; lettersDialog.set(null); then?.(); }} />
{/if}

<style>
  .work { flex: 1; display: flex; min-height: 0; }
  .problem { padding: 40px 32px; max-width: 520px; }
  .problem p { margin: 0 0 12px; font-size: 15px; }
</style>
