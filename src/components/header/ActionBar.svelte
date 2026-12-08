<!--
  ActionBar.svelte - The capture controls: Undo, Redo, Transcribe, Save.

  Mounted in the header. In the Editor (v3.14.0) its row is drawn in the Editor
  pane's title row instead (stores/editor-actions.js `placeIn`), so the header
  keeps one width in every view. Elsewhere it shows only when there is capture
  work (lib/capture-bar.js), and then only Save: Undo, Redo and Transcribe act
  on the canvas, which is the Editor's.

  v4.0.0 (V4-18 / V4-19): Delete moved to the Editor's toolbar, Close all pages
  to the page list's menu (Pages ▾); Undo / Redo are the one undo stack
  (stores/edit-history.js), "↶ Undo set time for 40 strokes", Ctrl Z / Ctrl Y.
  Ctrl S and a toast's "Save…" open the save dialog (stores/save-request.js canvasSaveRequest).

  Always mounted (it owns the save dialog and the progress popups); `visible`
  only decides whether the buttons are drawn. Header computes it with
  lib/capture-bar.js. The save itself is stores/canvas-save.js, the
  transcription stores/canvas-transcribe.js, the popups CaptureProgress.svelte.
  Connect, Disconnect and Fetch Notes are in the pen chip's menu (PenChip.svelte).
-->
<script>
  import {
    log,
    strokeCount,
    hasSelection,
    selectedStrokes,
    strokes,
    hasMyScriptCredentials,
    isTranscribing,
    hasPageTranscriptions,
    hasPendingChanges,
    viewerMode,
    unsavedChanges
  } from '$stores';
  import { getUntranscribedStrokes } from '$stores/strokes.js';
  import { dataRoot, dataFolderReady } from '$stores/settings.js';
  import { editorActionsSlot, placeIn } from '$stores/editor-actions.js';
  import { canvasSaveRequest } from '$stores/save-request.js';
  import { onMount } from 'svelte';
  import { get } from 'svelte/store';
  import { undoEntry, redoEntry, undoEdit, redoEdit } from '$stores/edit-history.js';
  import { undoButtonLabel } from '$lib/edit-history.js';
  import { saveCanvasPages } from '$stores/canvas-save.js';
  import { transcribeCanvas } from '$stores/canvas-transcribe.js';
  import { plural } from '$lib/plural.js';
  import SaveConfirmDialog from '$components/dialog/SaveConfirmDialog.svelte';
  import CaptureProgress from './CaptureProgress.svelte';

  /** Whether the bar's row is drawn. The dialog and popups' logic run regardless. */
  export let visible = true;

  // In the Editor the row lives in the Editor pane; elsewhere it is Save only.
  $: inPane = $viewerMode === 'editor' && !!$editorActionsSlot;

  let isSaving = false;
  let showSaveConfirmDialog = false;

  $: hasStrokes = $strokeCount > 0;
  $: saveWhat = $hasPendingChanges ? 'Save changes'
    : $hasPageTranscriptions ? 'Save strokes and transcription'
    : 'Save strokes';
  $: saveTitle = !$dataFolderReady ? 'Pick a data folder in Settings to save'
    : !hasStrokes ? 'Nothing on the canvas to save'
    : $unsavedChanges ? `You have unsaved changes — click to save (${saveWhat.toLowerCase()})`
    : `${saveWhat} to the data folder`;

  // Transcribe acts on the selection, else the whole canvas.
  $: strokesToTranscribe = $hasSelection ? $selectedStrokes : $strokes;
  $: untranscribedCount = getUntranscribedStrokes($strokes).length;
  $: allTranscribed = hasStrokes && untranscribedCount === 0;
  $: selectedUntranscribedCount = $hasSelection ? getUntranscribedStrokes($selectedStrokes).length : untranscribedCount;
  // Nothing left to send (v3.32.0): the button reads plain "Transcribe", disabled.
  $: nothingToSend = hasStrokes && selectedUntranscribedCount === 0;
  $: canTranscribe = $hasMyScriptCredentials && hasStrokes && !$isTranscribing && !nothingToSend;
  $: transcribeTitle = !$hasMyScriptCredentials ? 'Add MyScript credentials in Settings to transcribe'
    : !hasStrokes ? 'Nothing on the canvas to transcribe'
    : allTranscribed ? 'Every stroke on the canvas is transcribed'
    : nothingToSend ? 'Every selected stroke is transcribed'
    : `Transcribe ${selectedUntranscribedCount} untranscribed ${plural(selectedUntranscribedCount, 'stroke')}`
      + (untranscribedCount !== $strokeCount
        ? ` (${$strokeCount - untranscribedCount}/${$strokeCount} already transcribed)` : '');

  // Ctrl S in the Editor, an edit's toast "Save…" and the pen-import toast's
  // "Save…" ask for the dialog (v4.0.0, stores/save-request.js).
  let lastSaveRequest = get(canvasSaveRequest);
  onMount(() => canvasSaveRequest.subscribe((n) => {
    if (n > lastSaveRequest) {
      lastSaveRequest = n;
      handleShowSaveDialog();
    }
  }));

  function handleShowSaveDialog() {
    if (!$dataRoot || !$dataFolderReady) {
      log('Pick a data folder in Settings before saving', 'warning');
      return;
    }
    if (!$strokeCount) {
      log('No strokes to save', 'warning');
      return;
    }
    showSaveConfirmDialog = true;
  }

  function handleTranscribe() {
    transcribeCanvas(strokesToTranscribe, { selection: $hasSelection });
  }

  async function handleSave(event) {
    showSaveConfirmDialog = false;
    isSaving = true;
    try {
      await saveCanvasPages(event?.detail?.selectedPages || [], { leftUnsaved: event?.detail?.leftUnsaved || [] });
    } catch (error) {
      log(`Save failed: ${error.message}`, 'error');
    } finally {
      isSaving = false;
    }
  }
</script>

<SaveConfirmDialog
  visible={showSaveConfirmDialog}
  on:confirm={handleSave}
  on:cancel={() => (showSaveConfirmDialog = false)}
/>

<div class="action-bar" class:hidden={!visible} class:in-pane={inPane} class:save-only={!inPane} use:placeIn={inPane ? $editorActionsSlot : null}>
  <CaptureProgress />

  <button
    class="action-btn save-btn"
    class:dirty={$unsavedChanges}
    on:click={handleShowSaveDialog}
    disabled={!hasStrokes || isSaving || !$dataFolderReady}
    title={saveTitle}
    aria-label={saveWhat}
  >
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
      <polyline points="17 21 17 13 7 13 7 21"/>
      <polyline points="7 3 7 8 15 8"/>
    </svg>
    <!-- Outside the Editor it says what it saves (V4-03): never a Library transcript draft. -->
    <span class="lbl">{isSaving ? 'Saving…' : inPane ? 'Save' : 'Save canvas'}</span>
    {#if $unsavedChanges}
      <span class="dirty-dot" aria-hidden="true"></span>
    {/if}
  </button>

  <button
    class="action-btn undo-btn minor"
    on:click={() => undoEdit()}
    disabled={!$undoEntry}
    title={$undoEntry
      ? `${undoButtonLabel($undoEntry)} (Ctrl Z). Edits not saved yet can be undone until you save.`
      : 'Nothing to undo: delete marks, Pressure ink, Not text, Set time, volume moves and point edits can be undone until you save'}
    aria-label={undoButtonLabel($undoEntry)}
  >
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M3 7v6h6"/>
      <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>
    </svg>
    <span class="lbl undo-lbl" data-fold="6">{undoButtonLabel($undoEntry)}</span>
  </button>

  <button
    class="action-btn redo-btn minor"
    on:click={() => redoEdit()}
    disabled={!$redoEntry}
    title={$redoEntry ? `${undoButtonLabel($redoEntry, 'Redo')} (Ctrl Y)` : 'Nothing to redo'}
    aria-label={undoButtonLabel($redoEntry, 'Redo')}
  >
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M21 7v6h-6"/>
      <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13"/>
    </svg>
    <span class="lbl" data-fold="9">Redo</span>
  </button>

  <div class="divider"></div>

  <button
    class="action-btn transcribe-btn"
    class:all-transcribed={allTranscribed}
    on:click={handleTranscribe}
    disabled={!canTranscribe}
    title={transcribeTitle}
    aria-label="Transcribe"
  >
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
    </svg>
    <!-- In the Editor's row the detail folds first; "Transcribe" itself never does. -->
    <span class="lbl">
      {#if $isTranscribing}
        Transcribing…
      {:else if nothingToSend}
        Transcribe
      {:else if $hasSelection}
        Transcribe<span data-fold="3">{' '}selection ({selectedUntranscribedCount})</span>
      {:else}
        Transcribe<span data-fold="3">{' '}{selectedUntranscribedCount} {plural(selectedUntranscribedCount, 'stroke')}</span>
      {/if}
    </span>
  </button>
</div>

<style>
  .action-bar {
    display: flex;
    gap: 5px;
    align-items: center;
    position: relative;
    flex-shrink: 0;
  }

  .action-bar.hidden {
    display: none;
  }

  /* Outside the Editor only Save shows (and the progress popups). */
  .action-bar.save-only .action-btn:not(.save-btn),
  .action-bar.save-only .divider {
    display: none;
  }

  /* In the Editor pane: Undo, Redo, then Transcribe, Save last. */
  .action-bar.in-pane .undo-btn { order: 1; }
  .action-bar.in-pane .redo-btn { order: 2; }
  .action-bar.in-pane .divider { order: 4; }
  .action-bar.in-pane .transcribe-btn { order: 5; }
  .action-bar.in-pane .save-btn { order: 6; }

  .action-btn {
    display: flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 10px;
    border: none;
    border-radius: 6px;
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
    background: var(--bg-secondary);
    color: var(--text-primary);
    border: 1px solid var(--border);
    white-space: nowrap;
  }

  .action-btn:hover:not(:disabled) {
    background: var(--bg-tertiary);
    border-color: var(--accent);
  }

  .action-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .transcribe-btn {
    background: var(--accent);
    color: white;
    border-color: var(--accent);
  }

  .transcribe-btn:hover:not(:disabled) {
    background: var(--accent-hover);
    border-color: var(--accent-hover);
  }
  
  .transcribe-btn.all-transcribed {
    background: var(--success);
    border-color: var(--success);
  }
  
  .transcribe-btn.all-transcribed:hover:not(:disabled) {
    background: #22c55e;
    border-color: #22c55e;
  }
  
  .save-btn {
    background: var(--ok-solid);
    color: white;
    border-color: var(--ok-solid);
  }
  
  .save-btn:hover:not(:disabled) {
    background: var(--ok-solid-hover);
    border-color: var(--ok-solid-hover);
  }

  .save-btn.dirty {
    animation: dirty-pulse 2.4s ease-in-out infinite;
  }

  .dirty-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #fde047;       /* amber */
    box-shadow: 0 0 6px rgba(253, 224, 71, 0.75);
    display: inline-block;
    margin-left: 4px;
    flex-shrink: 0;
  }

  @keyframes dirty-pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(253, 224, 71, 0); }
    50%      { box-shadow: 0 0 0 4px rgba(253, 224, 71, 0.25); }
  }
  
  /* "Undo set time for 40 strokes" can be long: clipped, the tooltip has it all. */
  .undo-lbl { max-width: 220px; overflow: hidden; text-overflow: ellipsis; }

  .undo-btn:hover:not(:disabled),
  .redo-btn:hover:not(:disabled) {
    background: var(--accent);
    color: white;
    border-color: var(--accent);
  }

  .divider {
    width: 1px;
    height: 20px;
    background: var(--border);
    margin: 0 4px;
  }

  .action-btn svg {
    flex-shrink: 0;
  }



  /* The header row is shared with navigation, search, Tasks and the pen chip:
     on a narrower window the minor buttons go icon-only first, then all.
     In the Editor's row (v4.11.0) the row folds to fit instead, by the pane's
     width, not the window's (lib/fold-to-fit.js, `data-fold` above). */
  @media (max-width: 1560px) {
    .action-bar:not(.in-pane) .action-btn.minor { padding: 0 8px; }
    .action-bar:not(.in-pane) .action-btn.minor .lbl { display: none; }
  }

  @media (max-width: 1280px) {
    .action-bar:not(.in-pane) .action-btn { padding: 0 8px; }
    .action-bar:not(.in-pane) .action-btn .lbl { display: none; }
  }
</style>
