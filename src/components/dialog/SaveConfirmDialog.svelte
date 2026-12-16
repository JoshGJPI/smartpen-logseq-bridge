<!--
  SaveConfirmDialog.svelte - What the Editor's Save will change, page by page,
  computed against the files on disk (lib/storage/page-changes.js); the ticked
  pages go to the save (stores/canvas-save.js, via ActionBar). Rows are
  SaveChangeRow.svelte.

  v4.0.0 (V4-20): on the one dialog shell (Dialog.svelte). The summary is one
  sentence of only the non-zero kinds, and the rows use the same words
  (lib/save-summary.js). The point-rewrite warning is red (the one permanent
  change), the others amber. A move source page is required: its box is locked.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import {
    getActiveStrokesForPage, getDeletedStrokeIdsForPage, getMovedAwayStrokeIdsForPage,
    getRetimedAwayStrokeIdsForPage
  } from '$stores/pending-changes.js';
  import { getBookAlias } from '$stores/book-aliases.js';
  import {
    computePageChangesFolder as computePageChanges, hasPageChanges, sumSelectedChanges
  } from '$lib/storage/page-changes.js';
  import { savePageRefs } from '$lib/canvas-save-plan.js';
  import { saveSummarySentence, saveButtonLabel } from '$lib/save-summary.js';
  import { compareBookKeys } from '$lib/volumes.js';
  import { plural } from '$lib/plural.js';
  import { strokes, pageTranscriptions } from '$stores';
  import Dialog from './Dialog.svelte';
  import SelectAllBar from './SelectAllBar.svelte';
  import SaveChangeRow from './SaveChangeRow.svelte';

  export let visible = false;

  const dispatch = createEventDispatcher();

  let isLoading = true;
  let loadError = null;
  let changesList = [];
  let selectedPages = new Set(); // pageKeys ticked for save
  let run = 0;                   // the latest computeChanges(); older results are dropped

  $: totals = sumSelectedChanges(changesList, selectedPages);
  $: moveSourceCount = changesList.filter((item) => item.isMoveSource).length;

  $: if (visible) computeChanges();

  async function computeChanges() {
    const thisRun = ++run;
    isLoading = true;
    loadError = null;
    changesList = [];

    const transcriptions = [...$pageTranscriptions.values()];
    const promises = savePageRefs($strokes).map(({ key, book, page, isMoveSource }) => {
      const transcription = transcriptions.find((t) => t.pageInfo.book === book && t.pageInfo.page === page) || null;
      return computePageChanges(
        book, page,
        getActiveStrokesForPage(book, page),
        transcription,
        getDeletedStrokeIdsForPage(book, page),
        getMovedAwayStrokeIdsForPage(book, page),
        getRetimedAwayStrokeIdsForPage(book, page)
      ).then((changes) => ({ ...changes, pageKey: key, book, page, bookAlias: getBookAlias(book), isMoveSource }));
    });

    try {
      const results = await Promise.all(promises);
      if (thisRun !== run) return;
      // Book key order (NCode book, then volume), then page.
      changesList = results
        .filter(hasPageChanges)
        .sort((a, b) => compareBookKeys(a.book, b.book) || (a.page - b.page));
      selectedPages = new Set(changesList.map((item) => item.pageKey));
    } catch (error) {
      if (thisRun !== run) return;
      loadError = error?.message || String(error);
    } finally {
      if (thisRun === run) isLoading = false;
    }
  }

  function handleConfirm() {
    // Unticked pages that still have changes keep the canvas dirty after the save.
    const leftUnsaved = changesList.filter((item) => !selectedPages.has(item.pageKey)).map((item) => item.pageKey);
    dispatch('confirm', { selectedPages: Array.from(selectedPages), leftUnsaved });
  }

  function handleCancel() {
    dispatch('cancel');
  }

  /**
   * Move sources stay ticked: saving the target without the source is what
   * leaves a stroke in two volumes at once.
   */
  function togglePageSelection(item) {
    if (item.isMoveSource && selectedPages.has(item.pageKey)) return;
    selectedPages = new Set(selectedPages);
    if (selectedPages.has(item.pageKey)) selectedPages.delete(item.pageKey);
    else selectedPages.add(item.pageKey);
  }

  function selectAll() {
    selectedPages = new Set(changesList.map((item) => item.pageKey));
  }

  function selectNone() {
    selectedPages = new Set(changesList.filter((item) => item.isMoveSource).map((item) => item.pageKey));
  }
</script>

{#if visible}
  <Dialog title="Save changes" width="620px" on:close={handleCancel}>
    {#if isLoading}
      <p class="sc-muted">Working out what would change…</p>
    {:else if loadError}
      <p class="sc-warn amber">Couldn't work out what would change: {loadError}</p>
    {:else if changesList.length === 0}
      <p class="sc-muted">Nothing to save: the pages on the canvas match the data folder.</p>
    {:else}
      <p class="sc-summary">{saveSummarySentence(totals)}</p>

      {#if changesList.length > 1}
        <SelectAllBar selected={selectedPages.size} total={changesList.length} label="pages" on:all={selectAll} on:none={selectNone} />
      {/if}

      <div class="sc-list">
        {#each changesList as item (item.pageKey)}
          <SaveChangeRow {item} selected={selectedPages.has(item.pageKey)} on:toggle={() => togglePageSelection(item)} />
        {/each}
      </div>

      {#if totals.strokeEdits > 0}
        <p class="sc-warn red">
          {totals.strokeEdits} {plural(totals.strokeEdits, 'stroke')} had points deleted or snapped. Saving
          <strong>rewrites their stored point data</strong>; the old points are gone for good. Stroke ids,
          transcript links and Pressure ink are kept.
        </p>
      {/if}
      {#if totals.strokeMoves > 0}
        <p class="sc-warn amber">
          {totals.strokeMoves} {plural(totals.strokeMoves, 'stroke')} moved to another volume. The
          {plural(moveSourceCount, 'page')} they left {moveSourceCount === 1 ? 'is' : 'are'} saved too (marked
          <em>required</em>), or the strokes would stay in both volumes. A page left with no strokes has its
          transcript moved with them and its file removed.
        </p>
      {/if}
      {#if totals.strokeDeletions > 0}
        <p class="sc-warn amber">
          {totals.strokeDeletions} deleted {plural(totals.strokeDeletions, 'stroke')}
          {totals.strokeDeletions === 1 ? 'is' : 'are'} removed from the saved pages.
        </p>
      {/if}
    {/if}

    <svelte:fragment slot="footer">
      <span class="dlg-foot-note">Tags, rotation and sketches were saved when made.</span>
      <button class="dlg-btn" on:click={handleCancel}>Cancel</button>
      <button class="dlg-btn primary" on:click={handleConfirm} disabled={isLoading || selectedPages.size === 0}>
        {isLoading ? 'Loading…' : saveButtonLabel(selectedPages.size)}
      </button>
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .sc-summary { margin: 0 0 10px; font-size: 0.9rem; font-weight: 600; color: var(--text-primary); }
  .sc-muted { color: var(--text-secondary); text-align: center; padding: 24px 8px; margin: 0; }
  .sc-list { display: flex; flex-direction: column; gap: 6px; margin: 8px 0; }
  .sc-warn {
    margin: 8px 0 0;
    padding: 8px 10px;
    border-radius: var(--radius);
    font-size: 0.8rem;
    line-height: 1.45;
  }
  .sc-warn.amber { background: color-mix(in srgb, var(--attention) 12%, transparent); border: 1px solid color-mix(in srgb, var(--attention) 45%, transparent); }
  /* The one permanent change: captured point data is overwritten. */
  .sc-warn.red { background: color-mix(in srgb, var(--error) 12%, transparent); border: 1px solid var(--destructive); color: var(--text-primary); }
</style>
