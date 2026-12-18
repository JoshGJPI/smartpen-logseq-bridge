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

  // The word always shows whole; what is unsaved gives way first, and is left to the label on a narrow window.
  $: unsavedWord = unsavedText.split(':')[0];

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
      <div class="hist-col"><HistoryButtons /></div>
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
          aria-label={unsavedText}
          on:click={goToUnsaved}
          title={work.target.kind === 'draft'
            ? `Open ${pageKeyLabel(work.target.book, work.target.pageId)} with its unsaved transcript edits`
            : 'Show the Editor: the canvas has unsaved changes'}
        >
          <span class="unsaved-dot" aria-hidden="true"></span>
          <span>{unsavedWord}</span><span class="unsaved-what">{unsavedText.slice(unsavedWord.length)}</span>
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
    border-bottom: 1px solid var(--rule);
  }

  .header-row {
    display: flex;
    align-items: stretch;
    gap: 16px;
    height: 52px;
    padding-right: 16px;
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

  /* Back / Forward sit in the margin column, so the tabs start at the red line of a MarginPage below. */
  .where { align-items: stretch; gap: 0; flex: none; }
  .hist-col {
    display: flex; align-items: center; justify-content: flex-end; width: var(--margin-col); padding-right: 10px;
    margin-right: 14px;
  }

  /* The search field gives way long before the actions do, down to its own minimum. */
  .find {
    flex: 0 100 auto;
    min-width: 140px;
  }

  /* With the capture buttons in this row too, a narrow window needs the room. */
  @media (max-width: 1400px) {
    .header-row { gap: 10px; }
    .hist-col { width: auto; padding: 0 8px; margin-right: 6px; }
    .where :global(.text-tabs) { gap: 20px; }
  }

  .unsaved {
    display: inline-flex;
    align-items: center;
    font-size: 13px;
    font-weight: 600;
    color: var(--attention);
    white-space: nowrap;
    max-width: 320px;
    min-width: 80px;
    padding: 4px 6px;
    border: none;
    border-radius: var(--radius);
    background: none;
    cursor: pointer;
  }
  .unsaved-what { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  @media (max-width: 1500px) { .unsaved-what { display: none; } }
  .unsaved:hover { background: var(--attention-fill); }

  .unsaved-dot {
    flex: none;
    margin-right: 7px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--attention);
  }
</style>
