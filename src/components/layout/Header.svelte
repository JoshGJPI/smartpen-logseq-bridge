<!--
  Header.svelte - One slim bar in three groups (v4.0.0, V4-23): where (‹ › Back / Forward, then Library ·
  Timeline · Editor · Tasks N, the switch App supplies), find (search, centred), do (Unsaved, the capture
  bar's Save, Print, pen chip, ⚙). The app name went (the window title has it).

  The capture controls (Save, Delete, Undo, Clear, Transcribe) live in
  ActionBar, drawn inline in this row (compact) and only when there is capture
  work to do (see lib/capture-bar.js), so a connected pen never adds a second
  header line. It stays mounted either way: it owns the save dialog and the
  in-flight save/transcribe handlers. Import from pen is in the pen chip's menu.

  The "Unsaved" button is here, not in ActionBar, so it is visible from every view
  even with the capture bar hidden (v3.31.0, V4-03): it names the unsaved work
  (lib/capture-bar.js unsavedWork) and goes to it, a Library draft's page or the
  Editor. A draft alone no longer brings up the capture bar, whose Save saves
  only the canvas ("Save canvas" outside the Editor).
-->
<script>
  import {
    penConnected, unsavedChanges, viewerMode, viewerDirtyPages,
    isTranscribing, transferProgress, openPageInLibrary, navigateTo
  } from '$stores';
  import { bookAliases } from '$stores/book-aliases.js';
  import { shouldShowCaptureBar, unsavedWork, unsavedLabel } from '$lib/capture-bar.js';
  import { pageLabel, pageKeyLabel } from '../../utils/formatting.js';
  import ActionBar from '../header/ActionBar.svelte';
  import PenChip from '../header/PenChip.svelte';
  import SettingsButton from '../header/SettingsButton.svelte';
  import SearchField from './SearchField.svelte';
  import PrintListButton from '../header/PrintListButton.svelte';
  import HistoryButtons from '../header/HistoryButtons.svelte';

  $: showCaptureBar = shouldShowCaptureBar({
    viewerMode: $viewerMode,
    penConnected: $penConnected,
    unsavedChanges: $unsavedChanges,
    busy: $isTranscribing || $transferProgress.active
  });
  // "Unsaved" is a button to the unsaved work (V4-03): a Library draft's page, or the Editor.
  $: work = unsavedWork({ dirtyPages: $viewerDirtyPages, unsavedChanges: $unsavedChanges, inEditor: $viewerMode === 'editor' });
  $: unsavedText = unsavedLabel(work, (b, p) => pageLabel(b, p, $bookAliases));

  function goToUnsaved() {
    if (!work) return;
    if (work.target.kind === 'draft') openPageInLibrary(work.target.book, work.target.pageId);
    else navigateTo('editor');
  }

</script>

<header class="header">
  <div class="header-row">
    <!-- Where: Back / Forward beside the switch they move through (v3.13.0), then the destinations
         (supplied by App.svelte, which owns the guarded switch; Tasks is one of them). -->
    <div class="group where" role="group" aria-label="Where">
      <HistoryButtons />
      <slot name="nav" />
    </div>

    <span class="grow"></span>

    <!-- Find: words, dates, notebooks, tags; Ctrl K from anywhere. -->
    <div class="group find">
      <SearchField />
    </div>

    <span class="grow"></span>

    <!-- Do: what needs doing, then the tools. -->
    <div class="group do" role="group" aria-label="Actions">
      {#if work}
        <button
          type="button"
          class="unsaved"
          on:click={goToUnsaved}
          title={work.target.kind === 'draft'
            ? `Open ${pageKeyLabel(work.target.book, work.target.pageId)} with its unsaved transcript edits`
            : 'Show the Editor: the canvas has unsaved changes'}
        >
          <span class="unsaved-dot" aria-hidden="true"></span>
          {unsavedText} ›
        </button>
      {/if}

      <ActionBar visible={showCaptureBar} />

      <PrintListButton />
      <PenChip />
      <SettingsButton />
    </div>
  </div>
</header>

<style>
  .header {
    flex-shrink: 0;
    border-bottom: 1px solid var(--border);
    margin-bottom: 12px;
  }

  .header-row {
    display: flex;
    align-items: center;
    gap: 14px;
    height: 44px;
  }

  /* With the capture buttons in this row too, a narrow window needs the room. */
  @media (max-width: 1200px) {
    .header-row {
      gap: 9px;
    }
  }

  .grow {
    flex: 1;
  }

  .group {
    display: flex;
    align-items: center;
    gap: inherit;
    min-width: 0;
  }

  .find {
    flex: 0 1 auto;
  }

  .unsaved {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.8125rem;
    font-weight: 500;
    color: #fde047;
    white-space: nowrap;
    max-width: 320px;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 3px 8px;
    border: 1px solid rgba(253, 224, 71, 0.35);
    border-radius: 999px;
    background: transparent;
    font-family: inherit;
    cursor: pointer;
  }
  .unsaved:hover { background: rgba(253, 224, 71, 0.12); }

  .unsaved-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #fde047;
    box-shadow: 0 0 6px rgba(253, 224, 71, 0.75);
  }

</style>
