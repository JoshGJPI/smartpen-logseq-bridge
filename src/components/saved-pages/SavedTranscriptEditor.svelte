<!--
  SavedTranscriptEditor.svelte — edit a SAVED page's transcript in the Edit
  Transcription dialog (TranscriptionEditorModal), and write it straight to the
  PageDoc. Moved out of PageCard (v3.30.0) so the Editor's Transcripts tab
  (RetranscribePages) can offer Edit… beside Re-transcribe…; the Pages tab's Edit… uses
  it as before.

  `open()` reads the page and opens the dialog; Save rebuilds the transcript
  (lib/editor-lines.js buildEditedTranscript: task state from disk where the
  dialog didn't change it, merged-away lines' ink to the survivor), relinks the
  deleted lines' ink (lib/deleted-ink.js relinkAfterEdit), writes through
  savePage() (atomic), brings the canvas copy in step (syncCanvasAfterPageWrite)
  and refreshes the reading views (refreshAfterSave). It dispatches `saved` with
  `{ lines }`. While the dialog is open the page is held like any transcript
  editor (`transcriptEditorHold()`), so Claude's edits are refused on it.

  No alert() since v4.0.0 (V4-14 / V4-15): a page with no transcript doesn't open (a toast says so;
  callers disable Edit for it), and a refused or failed save keeps the dialog open with the reason
  shown above its buttons, so the edits stay where they are and Save can be pressed again.
-->
<script>
  import { createEventDispatcher, onDestroy } from 'svelte';
  import { getPage, savePage } from '$lib/storage/local-store.js';
  import { buildEditedTranscript, savedLinesForEditor } from '$lib/editor-lines.js';
  import { relinkAfterEdit } from '$lib/deleted-ink.js';
  import { withKindBounds } from '$lib/line-kinds.js';
  import { refreshAfterSave } from '$lib/storage/refresh.js';
  import { isViewerPageDirty, transcriptEditorHold, syncCanvasAfterPageWrite, log } from '$stores';
  import { pageNameNow } from '$stores/book-aliases.js';
  import { showToast } from '$stores/toast.js';
  import TranscriptionEditorModal from '../dialog/TranscriptionEditorModal.svelte';

  export let book;
  /** The integer NCode page */
  export let page;
  /** The page's id on disk (with any letter suffix, e.g. "151b") */
  export let pageId = page;
  /** Out: the page is being read for the dialog */
  export let loading = false;

  const dispatch = createEventDispatcher();
  let visible = false;
  let lines = [];
  /** transcript.lines when the dialog opened, for keepDiskTaskState */
  let base = [];
  /** Why the last Save didn't write, shown in the dialog (which stays open). */
  let saveError = '';
  /** A write is running: the dialog's Save / Cancel / Escape wait, and a second Save is ignored (a second
      write would give the new lines new ids). */
  let saving = false;

  const hold = transcriptEditorHold();
  $: hold.set(`${book}:${pageId}`, visible);
  onDestroy(() => hold.release());

  export async function open() {
    loading = true;
    try {
      const doc = await getPage(book, pageId);
      if (!doc || !doc.transcript || !doc.transcript.lines || doc.transcript.lines.length === 0) {
        showToast({ text: `${pageNameNow(book, pageId)} has no transcript to edit yet. Transcribe it first.`, kind: 'info' });
        return;
      }
      base = doc.transcript.lines;
      saveError = '';
      // The dialog's line shape, sketch lines' kind and box included (v3.30.1: this path
      // had its own copy without them, so a sketch showed as text and saved as text).
      lines = savedLinesForEditor(doc.transcript.lines);
      visible = true;
    } catch (error) {
      log(`Could not load the transcript of ${pageNameNow(book, pageId)}: ${error.message}`, 'error');
      showToast({ text: `Couldn’t open the transcript of ${pageNameNow(book, pageId)}: ${error.message}`, kind: 'error' });
    } finally {
      loading = false;
    }
  }

  function save(event) {
    return write(event.detail);
  }

  /** Not written: say why in the dialog, which stays open with the edits. */
  function notSaved(text) {
    saveError = text;
  }

  async function write(result) {
    if (saving) return;
    saving = true;
    try {
      await writeOnce(result);
    } finally {
      saving = false;
    }
  }

  async function writeOnce(result) {
    const { lines: editedLines, deletedLineIds, deletedInk } = result;
    saveError = '';
    const name = pageNameNow(book, pageId);
    // A Library draft on this page would write its own copy over this one.
    if (isViewerPageDirty(String(book), String(pageId))) {
      notSaved(`Not saved: ${name} has unsaved transcript edits in the Library. Save or cancel them first.`);
      return;
    }
    try {
      const doc = await getPage(book, pageId);
      if (!doc) {
        notSaved(`Not saved: couldn’t read ${name} from the data folder.`);
        return;
      }
      const { lines: newLines, lineIdRemap } = buildEditedTranscript(editedLines, base, doc.transcript?.lines || [], randomId);
      // lineId remap, the deleted lines' ink (Not text or unlinked), other dead links scrubbed
      const relinked = relinkAfterEdit(doc.strokes,
        { liveIds: new Set(newLines.map((l) => l.id)), remap: lineIdRemap, deletedLineIds, deletedInk });
      const now = new Date().toISOString();
      const nextDoc = {
        ...doc,
        metadata: { ...(doc.metadata || {}), lastUpdated: now },
        transcript: { lastTranscribed: now, lines: withKindBounds(newLines, relinked.strokes) },
        strokes: relinked.strokes
      };
      // The dialog's result is the final transcript, so it is written as is
      // (savePageToFolder would merge it with the disk's).
      await savePage(book, pageId, nextDoc);
      syncCanvasAfterPageWrite(book, pageId, { strokes: relinked.strokes, textlessIds: relinked.textless, unlinkedIds: relinked.unlinked });
      refreshAfterSave([{ book, pageId }])
        .catch((e) => log(`Could not refresh the Library after the save: ${e.message}`, 'warning'));
      visible = false;
      log(`Saved transcript of ${name} (${newLines.length} line${newLines.length === 1 ? '' : 's'})`, 'success');
      dispatch('saved', { lines: newLines });
    } catch (error) {
      log(`Could not save the transcript of ${name}: ${error.message}`, 'error');
      notSaved(`Not saved: ${error.message}.`);
    }
  }

  function randomId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const a = new Uint8Array(16);
    (typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(a) : a.fill(Math.floor(Math.random() * 256)));
    a[6] = (a[6] & 0x0f) | 0x40;
    a[8] = (a[8] & 0x3f) | 0x80;
    const hex = [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
</script>

<TranscriptionEditorModal bind:visible {book} {page} {pageId} {lines} confirmLabel="Save"
  closeOnSave={false} error={saveError} busy={saving} on:save={save} on:close={() => (saveError = '')} />
