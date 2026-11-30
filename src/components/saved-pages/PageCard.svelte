<!--
  PageCard.svelte - Display a single smartpen page with import button

  Layout: a compact header row (icon · title · badge · expand arrow · Import button)
  with a collapsible transcript section beneath it (only when transcript data exists).
-->
<script>
  import { debug } from '$lib/debug.js';
  // Folder-backed Data Explorer
  import { importStrokesFromFolder } from '$lib/storage/load-page.js';
  import { getPage } from '$lib/storage/local-store.js';
  import TranscriptionPreview from './TranscriptionPreview.svelte';
  import SavedTranscriptEditor from './SavedTranscriptEditor.svelte';
  import PageTagsInline from '../tags/PageTagsInline.svelte';
  import { exportPageDocToGraph } from '$lib/storage/graph-export.js';
  import { graphFolderReady } from '$stores/settings.js';
  import {
    pageTranscriptions,
    clearPageTranscription,
    resetPageTranscript,
    resetRefusalText,
    canvasPageKeys,
    bookAliases,
    log
  } from '$stores';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';

  export let page; // lightweight page record (no strokes/pageDoc)

  // A page is identified by pageId (incl. any letter suffix, e.g. "151b"); the
  // integer page.page can collide across variants, so all folder reads/writes
  // for this card go through pageRef. Records no longer embed the PageDoc, so
  // the editor loads it lazily on demand.
  $: pageRef = page.pageId != null ? page.pageId : page.page;
  $: name = pageLabel(page.book, pageRef, $bookAliases);

  let importing = false;
  let importProgress = { current: 0, total: 0 };
  let editedTranscription = page.transcriptionText || '';
  /** The Edit Transcription dialog for this saved page (SavedTranscriptEditor, v3.30.0) */
  let editor;
  let loadingLines = false;
  let transcriptExpanded = false;
  let exportingToGraph = false;

  // Update edited transcription when page changes
  $: editedTranscription = page.transcriptionText || '';

  // Convenience flag
  $: hasTranscription = !!(page.transcriptionText || editedTranscription);

  // Whether this page's strokes are already on the canvas — derived from the
  // strokes themselves, not stamped onto the record at import time (the old
  // imperative flag stayed lit after the canvas was cleared). Matched on the
  // integer page number, which is what canvas strokes carry in pageInfo.
  // Shown by greying out Open in Editor rather than a badge: a badge in the
  // header row squeezed the page title out of the card.
  $: inCanvas = $canvasPageKeys.has(`B${page.book}/P${page.page}`);

  async function handleImport() {
    importing = true;
    importProgress = { current: 0, total: page.strokeCount || 0 };

    try {
      const result = await importStrokesFromFolder(page, (current, total) => {
        importProgress = { current, total };
      });
      debug('Import complete:', result);
    } finally {
      importing = false;
      importProgress = { current: 0, total: 0 };
    }
  }

  /**
   * Publish this whole saved page into the LogSeq graph — the backfill path for
   * pages captured before selective export existed, and for pages the user is
   * happy to publish in full. Additive and transcript-free, same as the
   * selection export from the canvas.
   */
  async function handleExportToGraph() {
    if (!$graphFolderReady) {
      log('No LogSeq graph folder set: choose one in Settings → LogSeq export', 'warning');
      return;
    }

    exportingToGraph = true;
    try {
      const doc = await getPage(page.book, pageRef);
      if (!doc) {
        log(`Could not read ${name}`, 'error');
        return;
      }

      const r = await exportPageDocToGraph(page.book, pageRef, doc);
      if (!r.success) {
        log(`Send to LogSeq failed for ${name}: ${r.error}`, 'error');
        return;
      }

      const dupNote = r.duplicates > 0 ? `, ${r.duplicates} already published` : '';
      log(
        `Sent ${name} to LogSeq: +${r.added} stroke(s)${dupNote}, ${r.total} total on the page`,
        r.added > 0 ? 'success' : 'info'
      );
    } catch (err) {
      log(`Send to LogSeq failed: ${err.message}`, 'error');
    } finally {
      exportingToGraph = false;
    }
  }

  /**
   * Reset transcript — unlinks every loaded stroke of this page and clears any
   * in-memory transcription entry so the page can be re-transcribed; the next
   * run replaces the saved transcript on Save (stores/transcript-reset.js, v3.17.0).
   */
  async function handleResetTranscript() {
    // pageRef, not the integer page (V4-06): a suffixed page is refused (RESET_SUFFIXED), never
    // reset as the plain page that shares its number.
    const count = await resetPageTranscript(page.book, pageRef);
    if (count < 0) {
      log(resetRefusalText(count, page.book, pageRef), 'warning');
      return;
    }

    for (const [key, trans] of $pageTranscriptions) {
      if (trans.pageInfo?.book === page.book && trans.pageInfo?.page === page.page) {
        clearPageTranscription(key);
        break;
      }
    }

    if (count === 0) {
      log(`${name} has no ink on the canvas: open it in the Editor before you re-transcribe it`, 'warning');
      return;
    }
    log(`Re-transcribe ${name}: ${count} stroke(s) unlinked; the next Transcribe + Save replaces the saved transcript`, 'info');
  }

  // After the dialog's save: only the lightweight record fields (never the doc).
  function afterEdit(e) {
    const newLines = e.detail.lines;
    editedTranscription = newLines.map(l => '  '.repeat(l.indentLevel || 0) + l.text).join('\n');
    page.transcriptionText = editedTranscription || null;
    page.transcribed = !!editedTranscription;
    page.transcriptLineCount = newLines.length;
    page.syncStatus = 'synced';
  }
</script>

<div class="page-card">

  <!-- ── Compact header row ─────────────────────────────────────────────── -->
  <div class="page-header">
    <span class="page-icon">📄</span>
    <!-- pageRef, so P151 and P151b read apart (V4-06); the raw key in the tooltip (D2). -->
    <span class="page-title" title={pageKeyLabel(page.book, pageRef)}>P{pageRef}</span>
    <span class="spacer"></span>

    {#if hasTranscription}
      <button
        class="expand-btn"
        on:click={() => transcriptExpanded = !transcriptExpanded}
        title={transcriptExpanded ? 'Collapse transcript' : 'Expand transcript'}
        aria-expanded={transcriptExpanded}
      >
        {transcriptExpanded ? '▼' : '▶'}
      </button>
    {/if}

    <button
      class="import-btn"
      class:loaded={inCanvas}
      on:click={handleImport}
      disabled={importing || inCanvas}
      title={inCanvas
        ? 'Already on the canvas: remove it from the canvas to open it again'
        : 'Open this page in the Editor'}
    >
      {#if importing}
        <span class="spinner">⏳</span>
        {#if importProgress.total > 0}
          {importProgress.current}/{importProgress.total}
        {:else}
          Opening…
        {/if}
      {:else}
        Open in Editor
      {/if}
    </button>

    <button
      class="graph-btn"
      on:click={handleExportToGraph}
      disabled={exportingToGraph || !$graphFolderReady}
      title={$graphFolderReady
        ? 'Send this whole page to LogSeq (adds to what\'s already there; no transcript)'
        : 'Set a LogSeq graph folder in Settings → LogSeq export first'}
    >
      {#if exportingToGraph}
        <span class="spinner">⏳</span>
      {:else}
        Send to LogSeq
      {/if}
    </button>
  </div>

  <!-- Page tags (v3.19.0): only for pages on the canvas (a row under every
       card was noise); saved at once to _tags.json, not by Save; suggestions
       from the saved transcript text (no page read). -->
  {#if inCanvas}
    <div class="page-tags">
      <PageTagsInline book={page.book} pageId={pageRef} lines={page.transcriptionText || ''} compact />
    </div>
  {/if}

  <!-- ── Collapsible transcript section ────────────────────────────────── -->
  {#if transcriptExpanded && hasTranscription}
    <div class="transcription-section">
      <div class="section-header">
        <span class="section-label">Transcript</span>
        <div class="section-actions">
          <button
            class="action-btn"
            on:click={() => editor.open()}
            disabled={loadingLines}
            title="Edit the transcript's lines: merge, split, indent"
          >
            {loadingLines ? '⏳' : 'Edit…'}
          </button>
          <button
            class="action-btn action-btn--warning"
            on:click={handleResetTranscript}
            title="Unlink this page's loaded strokes from their lines so it can be transcribed again; the next Transcribe + Save replaces the saved transcript"
          >
            Re-transcribe…
          </button>
        </div>
      </div>
      <TranscriptionPreview text={editedTranscription} />
    </div>
  {/if}

</div>

<SavedTranscriptEditor bind:this={editor} bind:loading={loadingLines} book={page.book} page={page.page} pageId={pageRef} on:saved={afterEdit} />

<style>
  .page-card {
    border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    padding: 10px 14px;
  }

  .page-card:last-child {
    border-bottom: none;
  }

  /* ── Header row ─────────────────────────────────────────────────────── */

  .page-header {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .page-tags {
    padding: 5px 0 1px 1.45rem;
  }

  .page-icon {
    font-size: 1rem;
    flex-shrink: 0;
  }

  .page-title {
    font-weight: 600;
    font-size: 0.9rem;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .spacer {
    flex: 1;
  }

  .expand-btn {
    flex-shrink: 0;
    background: none;
    border: none;
    padding: 2px 5px;
    color: var(--text-tertiary);
    font-size: 0.65rem;
    cursor: pointer;
    border-radius: 3px;
    transition: color 0.15s, background 0.15s;
    line-height: 1;
  }

  .expand-btn:hover {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.08);
  }

  .import-btn {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 11px;
    background: var(--accent-color, #2196f3);
    border: none;
    border-radius: 5px;
    color: white;
    cursor: pointer;
    font-size: 0.78rem;
    font-weight: 500;
    transition: opacity 0.2s, transform 0.2s;
    white-space: nowrap;
  }

  .import-btn:hover:not(:disabled) {
    opacity: 0.88;
    transform: translateY(-1px);
  }

  .import-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  /* Page already on the canvas: drop the accent fill so it reads as unavailable
     rather than as a dimmed call to action. */
  .import-btn.loaded {
    background: rgba(255, 255, 255, 0.08);
    color: var(--text-tertiary, #808080);
    opacity: 1;
  }

  /* Secondary to Open in Editor — sending is the occasional action. */
  .graph-btn {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    background: transparent;
    border: 1px solid var(--border-color, rgba(255, 255, 255, 0.18));
    border-radius: 5px;
    color: var(--text-secondary, #a0a0a0);
    cursor: pointer;
    font-size: 0.78rem;
    font-weight: 500;
    transition: color 0.2s, border-color 0.2s, transform 0.2s;
    white-space: nowrap;
  }

  .graph-btn:hover:not(:disabled) {
    color: var(--text-primary, #fff);
    border-color: var(--accent-color, #2196f3);
    transform: translateY(-1px);
  }

  .graph-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .spinner {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to   { transform: rotate(360deg); }
  }

  /* ── Transcript section ─────────────────────────────────────────────── */

  .transcription-section {
    margin-top: 8px;
  }

  .section-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
  }

  .section-label {
    font-size: 0.7rem;
    color: var(--text-tertiary);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-right: auto;
  }

  .section-actions {
    display: flex;
    gap: 5px;
  }

  .action-btn {
    padding: 3px 9px;
    background: transparent;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 4px;
    color: var(--text-secondary);
    cursor: pointer;
    font-size: 0.72rem;
    font-weight: 500;
    transition: all 0.15s;
    white-space: nowrap;
  }

  .action-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.08);
    color: var(--text-primary);
    border-color: rgba(255, 255, 255, 0.35);
  }

  .action-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .action-btn--warning {
    border-color: var(--warning, #f59e0b);
    color: var(--warning, #f59e0b);
  }

  .action-btn--warning:hover:not(:disabled) {
    background: var(--warning, #f59e0b);
    color: #1a1a1a;
    border-color: var(--warning, #f59e0b);
  }
</style>
