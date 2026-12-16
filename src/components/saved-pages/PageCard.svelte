<!--
  PageCard.svelte - Display a single smartpen page with import button

  Layout: a compact header row (icon · title · expand arrow · Open in Editor ·
  Send to LogSeq · Transcript ⋯) with a collapsible transcript section beneath
  it (only when transcript data exists). The three buttons are
  PageCardButtons.svelte (this file does the import and export work, which come
  back as events; the export is lib/storage/page-graph-send.js) and the section
  is PageCardTranscript.svelte.

  Transcript ⋯ (v4.0.0, V4-17) is the reader's menu (lib/transcript-menu.js):
  Edit lines… (SavedTranscriptEditor; off on a card with no transcript),
  Relink…, Re-transcribe… (lib/viewer/retranscribe.js, with Undo; opens the
  page on the canvas first when it isn't there), Mark sketch (opens the page in
  the Library reader with the box up; the canvas selection's Make sketch… is the
  other way) and Copy as markdown.
-->
<script>
  import Icon from '../ui/Icon.svelte';
  import { debug } from '$lib/debug.js';
  // Folder-backed Data Explorer
  import { importStrokesFromFolder } from '$lib/storage/load-page.js';
  import { getPage } from '$lib/storage/local-store.js';
  import { sendPageToGraph } from '$lib/storage/page-graph-send.js';
  import PageCardButtons from './PageCardButtons.svelte';
  import PageCardTranscript from './PageCardTranscript.svelte';
  import SavedTranscriptEditor from './SavedTranscriptEditor.svelte';
  import PageTagsInline from '../tags/PageTagsInline.svelte';
  import { graphFolderReady } from '$stores/settings.js';
  import { canvasPageKeys, bookAliases, hasMyScriptCredentials, log } from '$stores';
  import { timelineIndex } from '$stores/timeline.js';
  import { openRelink } from '$stores/relink.js';
  import { openPageInLibrary } from '$stores/viewer.js';
  import { showInkAndMark } from '$stores/sketch-lines.js';
  import { retranscribePage } from '$lib/viewer/retranscribe.js';
  import { transcriptMenuItems, toOverflowItems } from '$lib/transcript-menu.js';
  import { linesToLogseqMarkdown } from '$lib/viewer/transcript-markdown.js';
  import { copyMarkdown } from '$lib/clipboard.js';
  import OverflowMenu from '../viewer/OverflowMenu.svelte';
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

  async function handleExportToGraph() {
    exportingToGraph = true;
    try {
      await sendPageToGraph({ book: page.book, pageRef, name, ready: $graphFolderReady, log });
    } finally {
      exportingToGraph = false;
    }
  }

  // The one Transcript ⋯ (V4-17). `linked` is the timeline pass's (null = unknown).
  $: linked = $timelineIndex?.pages?.[`${page.book}/${pageRef}`]?.linked;
  $: menuItems = toOverflowItems(transcriptMenuItems({
    hasLines: hasTranscription, hasInk: (page.strokeCount || 0) > 0, trusted: linked == null ? null : linked,
    suffixed: /[a-z]$/i.test(String(pageRef)), myscript: $hasMyScriptCredentials,
    lock: loadingLines ? 'Opening the transcript…' : ''
  }), {
    edit: () => editor.open(),
    relink: () => openRelink(page.book, pageRef),
    retranscribe: () => retranscribePage(page.book, pageRef, { record: page, load: async () => { await handleImport(); return 'loaded'; } }),
    // Deferred past Wave 3: opens the page in the Library reader with the Mark sketch box up.
    sketch: markSketchInLibrary,
    copy: copyTranscript
  });

  async function markSketchInLibrary() {
    if ((await openPageInLibrary(page.book, pageRef)) === 'cancelled') return;
    showInkAndMark(page.book, pageRef, 'create');
  }

  async function copyTranscript() {
    try {
      const doc = await getPage(page.book, pageRef);
      copyMarkdown(linesToLogseqMarkdown(doc?.transcript?.lines || []), `transcript of ${name}`, log);
    } catch (e) {
      log(`Could not read ${name}: ${e.message}`, 'error');
    }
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
    <span class="page-icon"><Icon name="lines" size={15} /></span>
    <!-- pageRef, so P151 and P151b read apart (V4-06); the raw key in the tooltip (D2). -->
    <span class="page-title" title={pageKeyLabel(page.book, pageRef)}>P{pageRef}</span>
    <span class="spacer"></span>

    <PageCardButtons
      {hasTranscription} bind:expanded={transcriptExpanded}
      {inCanvas} {importing} {importProgress} {exportingToGraph}
      on:open={handleImport} on:send={handleExportToGraph}
    />
    <OverflowMenu quiet items={menuItems} label="Transcript actions" />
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
    <PageCardTranscript text={editedTranscription} />
  {/if}

</div>

<SavedTranscriptEditor bind:this={editor} bind:loading={loadingLines} book={page.book} page={page.page} pageId={pageRef} on:saved={afterEdit} />

<style>
  .page-card {
    border-bottom: 1px solid var(--rule);
    padding: 8px 0;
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
    color: var(--text-soft);
    flex-shrink: 0;
  }

  .page-title {
    flex-shrink: 0;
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
</style>
