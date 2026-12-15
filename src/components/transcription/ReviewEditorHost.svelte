<!--
  ReviewEditorHost.svelte - opens the Edit transcript dialog for a page of the
  Review list and stages its result in the page transcription store (the file
  write happens at the header's Save). Split out of TranscriptionView.svelte
  (v4.0.0, no behaviour change). The parent calls `open(pageData)`.
-->
<script>
  import { updatePageTranscriptionLines, log } from '$stores';
  // v2.0: folder-backed transcript edits
  import { getPage } from '$lib/storage/local-store.js';
  import { savedLinesForEditor, mergeExistingAndNewLines, editorLinesForRun } from '$lib/editor-lines.js';
  import { pageNameNow } from '$stores/book-aliases.js';
  import TranscriptionEditorModal from '$components/dialog/TranscriptionEditorModal.svelte';

  // Editor modal state
  let showEditorModal = false;
  let editingPageData = null;

  // Open editor modal for a page
  // Fetches existing transcript lines and merges with new MyScript lines
  let isLoadingEditor = false;

  export async function open(pageData) {
    // Already confirmed in the dialog once: its lines are the whole transcript
    // (saved lines carry their blockUuid), so reopen on them as they are.
    // Merging the file in again would list an edited saved line twice.
    if (Array.isArray(pageData.editorBaseIds)) {
      editingPageData = { ...pageData, mergedLines: pageData.lines || [] };
      showEditorModal = true;
      return;
    }
    isLoadingEditor = true;
    let existingLines = [];
    let doc = null;

    // v2.0: pull existing transcript from the page's PageDoc on disk
    try {
      doc = await getPage(pageData.pageInfo.book, pageData.pageInfo.page);
      if (doc?.transcript?.lines?.length) {
        existingLines = savedLinesForEditor(doc.transcript.lines);
        log(`Loaded ${existingLines.length} existing transcript line(s) from folder`, 'info');
      }
    } catch (e) {
      log(`Could not load existing transcription: ${e.message}`, 'warning');
    }

    // A re-transcription (Reset, v3.17.0) replaces the saved lines: the dialog
    // opens on the new run only, and the saved ids go into editorBaseIds on
    // confirm so the save drops them (save-page.js applyEditorLines).
    if (pageData.replace) {
      editingPageData = { ...pageData, mergedLines: mergeExistingAndNewLines([], pageData.lines || []), replaceBaseIds: existingLines.map(l => l.blockUuid) };
      isLoadingEditor = false;
      showEditorModal = true;
      return;
    }

    // The saved lines, then the run's that aren't among them (same text in the same place)
    const mergedLines = editorLinesForRun(doc, pageData);

    editingPageData = { ...pageData, mergedLines };
    isLoadingEditor = false;
    showEditorModal = true;
  }

  // Handle editor modal save
  // Updates only the local store - the file write happens via the Save button
  function handleEditorSave(event) {
    const { lines, book, page, mergedBlockPairs, deletedLineIds = [], deletedLines = [], deletedInk } = event.detail;

    if (!editingPageData) return;

    // Update the transcription lines in the local store only
    // The file write happens when the user clicks Save. The dialog's result is
    // the whole transcript (saved lines + new), so record which saved lines it
    // opened with: the save updates those in place instead of appending copies.
    // A reopen keeps the first opening's ids, so a line removed then stays removed.
    const editorBaseIds = [...new Set([
      ...(editingPageData.editorBaseIds || []),
      ...(editingPageData.replaceBaseIds || []),
      ...(editingPageData.mergedLines || []).map(l => l.blockUuid).filter(Boolean)
    ])];
    // Deleted lines (v3.20.0) add up over reopenings too; the last ink choice covers them all.
    updatePageTranscriptionLines(editingPageData.pageKey, lines, {
      editorBaseIds,
      mergedBlockPairs: [...(editingPageData.mergedBlockPairs || []), ...(mergedBlockPairs || [])],
      deletedLineIds: [...new Set([...(editingPageData.deletedLineIds || []), ...deletedLineIds])],
      deletedLines: [...(editingPageData.deletedLines || []), ...deletedLines],
      deletedInk
    });

    log(`Edited ${pageNameNow(book, page)}'s transcript; Save to keep it`, 'success');

    // Close modal
    showEditorModal = false;
    editingPageData = null;
  }

  // Handle editor modal close
  function handleEditorClose() {
    showEditorModal = false;
    editingPageData = null;
  }
</script>

<!-- Transcription Editor Modal -->
{#if showEditorModal && editingPageData}
<TranscriptionEditorModal
  book={editingPageData.pageInfo.book}
  page={editingPageData.pageInfo.page}
  lines={editingPageData.mergedLines || editingPageData.lines}
  batchOriginY={editingPageData.originNcodeY ?? null}
  deletedInk={editingPageData.deletedInk}
  priorInkCount={(editingPageData.deletedLineIds?.length || 0) + (editingPageData.deletedLines?.length || 0)}
  visible={showEditorModal}
  on:save={handleEditorSave}
  on:close={handleEditorClose}
/>
{/if}
