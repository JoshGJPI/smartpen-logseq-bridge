<!--
  TranscriptPane.svelte — view / edit / copy a page's transcript in the Library reader.

  Display mode: TranscriptLines (indented lines, task glyphs, clickable with
                `tasks` (v3.4.0), the empty state, in Ink + text the line → ink
                hover, and on a page whose lines aren't linked the "↻ Lines
                aren't linked to their ink yet. [Relink…]" note at the top).
  Toolbar:      Edit, and the one Transcript ⋯ (v4.0.0, V4-17,
                lib/transcript-menu.js): Edit lines… · Relink… · Re-transcribe…
                · Mark sketch · Copy as markdown, each with its "when to use"
                line, or the reason it is off. The ink actions are the host's
                (`actions`, PageSpreadView); Edit and Copy are this pane's.
  Edit mode:    TranscriptEditPane (Library Edit: the Edit dialog's keys, Undo,
                Split, Save). E in the reader and Edit lines… arrive as
                `readerEditRequest` (stores/viewer.js), taken here.
  Copy:         the whole transcript; each top- and second-level line also has
                its own copy (that line and everything under it, subtreeLines),
                as LogSeq-pasteable markdown.
-->
<script>
  import { TASK_DRAFT_LOCK } from '$lib/tasks.js';
  import { onDestroy } from 'svelte';
  import { log, viewerDirtyPages, transcriptEditorHold } from '$stores';
  import { readerEditRequest, readerEditFor } from '$stores/viewer.js';
  import { pageNameNow } from '$stores/book-aliases.js';
  import { linesToLogseqMarkdown, subtreeLines } from '$lib/viewer/transcript-markdown.js';
  import { copyMarkdown } from '$lib/clipboard.js';
  import { transcriptMenuItems, toOverflowItems } from '$lib/transcript-menu.js';
  import TranscriptLines from '../transcription/TranscriptLines.svelte';
  import TranscriptEditPane from './TranscriptEditPane.svelte';
  import OverflowMenu from './OverflowMenu.svelte';
  import MarginPage from '../ui/MarginPage.svelte';

  /** @type {Array<{id:string,text:string,indentLevel:number,checked:boolean|null}>} */
  export let lines = [];
  export let book;
  export let page;
  /** `${book}:${page}` — used for dirty tracking */
  export let pageKey;
  /** (book, page, lines) => void — lets the parent update the store after save */
  export let onSaved = () => {};
  /** (editing:boolean) => void — lets the reader show this page's strokes alongside while editing */
  export let onEditingChange = () => {};
  /** Ink + text, trusted page: (line|null) => void. Passed on to TranscriptLines. */
  export let onHoverLine = null;
  /** Ink + text, untrusted page: why lines aren't linked. */
  export let linkNote = '';
  /** Empty state's "Transcribe in Editor"; null hides it. */
  export let onTranscribe = null;
  /** A global search hit's line (trusted pages only), passed to TranscriptLines. */
  export let focusLineId = null;
  /** Task markers are clickable (v3.4.0): ticks write the PageDoc at once. */
  export let tasks = false;
  /** The Transcript ⋯'s page facts (lib/transcript-menu.js ctx, without lines): `{ hasInk, trusted, suffixed, myscript, sketchOff }`. */
  export let menuCtx = {};
  /** The host's ink actions for the menu: `{ relink?, retranscribe?, sketch? }` (absent = not offered). */
  export let actions = {};
  /** The linkNote's Relink… button; null hides it. */
  export let onRelink = null;
  /** Focus mode's side column: `{ page, title }` heads the transcript instead of the word, and the column scrolls, not the pane. */
  export let heading = null;

  // A draft on this page would write the old state back over a tick.
  $: taskLock = $viewerDirtyPages.has(pageKey) ? TASK_DRAFT_LOCK : '';

  let editing = false;

  function startEdit() {
    if (editing) return;
    editing = true;
    onEditingChange(true);
  }

  function closeEdit(saved) {
    editing = false;
    onEditingChange(false);
    if (saved) onSaved(book, page, saved);
  }

  // E in the reader, or Edit lines… (stores/viewer.js); this pane may mount after the request.
  $: if ($readerEditRequest && $readerEditRequest.book === String(book) && $readerEditRequest.pageId === String(page)) {
    const fresh = readerEditFor($readerEditRequest, book, page);
    readerEditRequest.set(null);
    if (fresh) startEdit();
  }

  function copy() {
    copyMarkdown(linesToLogseqMarkdown(lines), `transcript of ${pageNameNow(book, page)}`, log);
  }

  // One node and its children, e.g. a meeting's notes at the foot of a page.
  function copyBranch(i) {
    const branch = subtreeLines(lines, i);
    const n = branch.filter((l) => (l.text || '').trim() !== '').length;
    copyMarkdown(linesToLogseqMarkdown(branch), `"${(lines[i].text || '').trim()}" (${n} line${n === 1 ? '' : 's'}) from ${pageNameNow(book, page)}`, log);
  }

  $: hasContent = lines.some((l) => (l.text || '').trim() !== '');
  $: menuItems = toOverflowItems(
    transcriptMenuItems({ hasLines: hasContent, editEmpty: true, ...menuCtx }),
    { edit: startEdit, copy, ...actions }
  );

  // If this pane is torn down while still editing (e.g. the spread is
  // reconfigured), let Book View drop the paired strokes view.
  // While Edit is open (dirty or not) Claude's edits are refused on this page:
  // the draft would write its copy back over them (v3.18.0).
  const editorHold = transcriptEditorHold();
  $: editorHold.set(pageKey, editing);

  onDestroy(() => {
    editorHold.release();
    if (editing) onEditingChange(false);
  });
</script>

<div class="transcript-pane" class:column={!!heading}>
  {#if editing}
    <TranscriptEditPane {lines} {book} {page} {pageKey} onClose={closeEdit} />
  {:else}
    <div class="tp-toolbar">
      {#if heading}
        <h3 class="tp-head"><span class="tp-page">{heading.page}</span>{heading.title}</h3>
      {:else}
        <span class="tp-title">Transcript</span>
      {/if}
      <div class="tp-actions">
        <button type="button" class="tp-btn quiet" on:click={startEdit} title="Edit the transcript's lines: merge, split, delete, move (E)">Edit</button>
        <span class="tp-menu"><OverflowMenu quiet label="Transcript actions" items={menuItems} /></span>
      </div>
    </div>
    <div class="tp-body tp-lines"><MarginPage margin={heading ? 34 : 44}>
      <TranscriptLines {lines} onCopyLine={copyBranch} {onHoverLine} {linkNote} {onRelink} {onTranscribe} onAddTranscript={startEdit} focusId={focusLineId}
        taskBook={tasks ? book : null} taskPageId={tasks ? page : null} {taskLock} />
    </MarginPage></div>
  {/if}
</div>

<style>
  .transcript-pane {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    background: var(--page);
  }
  /* In focus mode's column both pages' transcripts follow each other and the column scrolls. */
  .transcript-pane.column { flex: 1 1 100%; min-width: 0; }
  .transcript-pane.column :global(.tp-body) { flex: none; overflow: visible; }

  .transcript-pane :global(.tp-toolbar) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 10px 4px 16px;
    border-bottom: 1px solid var(--rule);
    flex-shrink: 0;
  }
  .transcript-pane :global(.tp-title) {
    font-weight: 600;
    font-size: 13px;
    color: var(--text-soft);
  }
  /* Which page, and an editor's Save, stay in view while the column scrolls. */
  .column :global(.tp-toolbar) { align-items: flex-end; position: sticky; top: 0; z-index: 2; background: var(--page); }
  .tp-head { min-width: 0; margin: 0; font-size: 17px; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
  .tp-page { display: block; font-family: var(--font-mono); font-size: 13px; font-weight: 400; color: var(--text-soft); }
  /* Edit mode's buttons wrap onto a second row in a half-width spread page. */
  .transcript-pane :global(.tp-actions) { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }

  /* Global under .tp-actions: TranscriptEditToolbar's buttons share these. */
  .transcript-pane :global(.tp-actions) :global(.tp-btn) {
    padding: 4px 12px;
    white-space: nowrap;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    cursor: pointer;
    font-size: 12px;
    color: var(--text-soft);
    transition: background-color 0.15s;
  }
  .transcript-pane :global(.tp-actions) :global(.tp-btn:hover:not(:disabled)) { background: var(--hover); border-color: var(--rule); }
  .transcript-pane :global(.tp-actions) :global(.tp-btn.quiet) { padding: 4px 6px; border-color: transparent; background: none; font-size: 13px; }
  .transcript-pane :global(.tp-actions) :global(.tp-btn.primary) { background: var(--link); border-color: var(--link); color: var(--paper); }
  .transcript-pane :global(.tp-actions) :global(.tp-btn.primary:hover:not(:disabled)) { background: var(--link-hover); }
  .transcript-pane :global(.tp-actions) :global(.tp-btn.muted) { color: var(--text-soft); }
  .transcript-pane :global(.tp-actions) :global(.tp-btn.danger) { color: var(--error); }
  .transcript-pane :global(.tp-actions) :global(.tp-btn.danger:hover:not(:disabled)) { background: var(--error-fill); border-color: color-mix(in srgb, var(--error) 35%, transparent); }
  .transcript-pane :global(.tp-actions) :global(.tp-btn:disabled) { opacity: 0.5; cursor: not-allowed; }

  .tp-menu { display: inline-flex; }
  .transcript-pane :global(.tp-body) {
    flex: 1;
    overflow-y: auto;
    padding: 12px 14px;
    font-size: 14px;
    line-height: 1.6;
    color: var(--text);
  }
  /* Read, not edited: ruled rows down to the pane's edges, with the red line (MarginPage). */
  .transcript-pane .tp-lines { padding: 0; line-height: 1.5; }
</style>
