<!--
  CreatePageDialog.svelte - Save copies as page… (v3.31.0, V4-05): the Editor's copies (Duplicate,
  Ctrl D) written to a page of the data folder. The save is append-only, so the only choice on an
  existing page is where the copies go: at the top left or below the existing ink (lib/create-page.js;
  before 3.31 "Overwrite" claimed to replace the page and didn't). The notebook takes a volume key
  ("388v2") and the page a suffixed id ("151b"). The copies are written to disk only, never put back on
  the canvas (the canvas would remap them to the active volume and read them as unsaved); a toast
  names the page and opens it. On the dialog shell since v4.0.0 (V4-14).
-->
<script>
  import { debug } from '$lib/debug.js';
  import { pastedStrokes, pastedSelection, getPastedAsNewPage, clearPastedStrokes, log, savedPages, openPageInLibrary } from '$stores';
  import { showToast } from '$stores/toast.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { compareBookKeys } from '$lib/volumes.js';
  import { getPage } from '$lib/storage/local-store.js';
  import { savePageToFolder } from '$lib/storage/save-page.js';
  import { refreshAfterSave } from '$lib/storage/refresh.js';
  import { parsePageTarget, placeCopies, copiesLabel } from '$lib/create-page.js';
  import { pageLabel, pageKeyLabel, notebookName } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import Dialog from './Dialog.svelte';

  export let isOpen = false;

  let bookText = '';
  let pageText = '';
  let placement = 'below';
  let isSaving = false;
  let error = '';

  $: target = parsePageTarget(bookText, pageText);
  $: notebooks = [...new Set($savedPages.map((p) => String(p.book)))].sort(compareBookKeys);
  $: pagesOfBook = target.book
    ? $savedPages.filter((p) => String(p.book) === target.book).map((p) => String(p.pageId ?? p.page))
      .sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b))
    : [];
  $: existing = target.book && target.pageId
    ? $savedPages.find((p) => String(p.book) === target.book && String(p.pageId ?? p.page) === target.pageId) || null
    : null;
  $: name = target.book && target.pageId ? pageLabel(target.book, target.pageId, $bookAliases) : '';

  // The copies saved: the selected ones if any, otherwise all.
  $: hasSelection = $pastedSelection.size > 0;
  $: count = hasSelection ? $pastedSelection.size : $pastedStrokes.length;
  $: canSave = !!target.book && !!target.pageId && !target.error && count > 0 && !isSaving && $dataFolderReady;

  function close() {
    if (isSaving) return;
    isOpen = false;
    bookText = '';
    pageText = '';
    placement = 'below';
    error = '';
  }

  async function save() {
    if (!canSave) return;
    const { book, pageId, page } = target;
    isSaving = true;
    error = '';
    try {
      const copies = getPastedAsNewPage(book, page, hasSelection ? $pastedSelection : null);
      const doc = existing && placement === 'below' ? await getPage(book, pageId) : null;
      const placed = placeCopies(copies, doc?.strokes || null, existing ? placement : 'top');
      debug('[create-page] saving', placed.length, 'copies to', book, pageId, placement);
      const result = await savePageToFolder({ book, page: pageId, activeStrokes: placed, deletedStrokeIds: new Set(), pageTranscription: null });
      if (!result.success) throw new Error(result.error || 'Failed to save the copies');
      const where = existing ? (placement === 'below' ? ' below its ink' : ' at its top left') : ' (new page)';
      log(`Saved ${copiesLabel(placed.length)} to ${pageLabel(book, pageId, $bookAliases)}${where}`, 'success');
      refreshAfterSave([{ book, page: pageId }]);
      // The copies stay off the canvas (review fix): addOfflineStrokes() would remap them to the active
      // volume (copies saved to 388 showing, unsaved, under 388v2) and mark them unsaved. They are on
      // disk; the toast says where and opens the page.
      showToast({
        text: `Saved ${copiesLabel(placed.length)} to ${pageLabel(book, pageId, $bookAliases)}${where}.`,
        kind: 'success',
        actions: [{ label: 'Open page', run: () => openPageInLibrary(book, pageId) }]
      });
      if (hasSelection) {
        const done = $pastedSelection;
        pastedStrokes.update((all) => all.filter((_, i) => !done.has(i)));
        pastedSelection.set(new Set());
      } else {
        clearPastedStrokes();
      }
      // The save is over: drop the busy flag first, or close() refuses and the dialog stays open (v4.0.0 fix).
      isSaving = false;
      close();
    } catch (err) {
      error = `Not saved: ${err.message}`;
      log(`Save copies as page failed: ${err.message}`, 'error');
    } finally {
      isSaving = false;
    }
  }
</script>

{#if isOpen}
  <Dialog title="Save copies as a page" width="480px" busy={isSaving} dirty={!!(bookText || pageText)} on:close={close}>
        {#if !$dataFolderReady}
          <div class="warning"><strong>No data folder</strong><p>Pick a data folder in Settings before saving copies.</p></div>
        {/if}

        <p class="info">
          Save <strong>{hasSelection ? `${count} selected` : `all ${count}`}</strong> {count === 1 ? 'copy' : 'copies'} to a page.
          Nothing on the page is removed.
        </p>

        <div class="form-row">
          <label>
            Notebook
            <input list="cp-notebooks" bind:value={bookText} placeholder="388 or 388v2" disabled={isSaving} />
            <datalist id="cp-notebooks">
              {#each notebooks as b}<option value={b}>{notebookName(b, $bookAliases)}</option>{/each}
            </datalist>
          </label>
          <label>
            Page
            <input list="cp-pages" bind:value={pageText} placeholder="12 or 151b" disabled={isSaving || !target.book} />
            <datalist id="cp-pages">
              {#each pagesOfBook as p}<option value={p}></option>{/each}
            </datalist>
          </label>
        </div>

        {#if target.error}<p class="error">{target.error}</p>{/if}

        {#if existing}
          <p class="page-exists-info" title={pageKeyLabel(target.book, target.pageId)}>
            {name} has {existing.strokeCount ?? 0} {plural(existing.strokeCount ?? 0, 'stroke')}. Add the copies:
          </p>
          <div class="placement" role="radiogroup" aria-label="Where the copies go">
            <label><input type="radio" bind:group={placement} value="top" disabled={isSaving} /> at the top left (over any ink there)</label>
            <label><input type="radio" bind:group={placement} value="below" disabled={isSaving} /> below the existing ink</label>
          </div>
        {:else if name}
          <p class="hint">A new page, <span title={pageKeyLabel(target.book, target.pageId)}>{name}</span>, with the copies at its top left.</p>
        {/if}

        {#if error}<p class="error">{error}</p>{/if}
    <svelte:fragment slot="footer">
      <button class="dlg-btn" on:click={close} disabled={isSaving}>Cancel</button>
      <button class="dlg-btn primary" on:click={save} disabled={!canSave}>
        {isSaving ? 'Saving…' : `Save ${copiesLabel(count)}`}
      </button>
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .warning { background: color-mix(in srgb, var(--attention) 10%, transparent); border-left: 3px solid var(--warning); padding: 10px 14px; margin-bottom: 14px; border-radius: var(--radius); }
  .warning strong { display: block; color: var(--warning); margin-bottom: 4px; }
  .warning p { margin: 0; color: var(--text-secondary); font-size: 12px; line-height: 1.4; }
  .info { margin: 0 0 12px; color: var(--text-secondary); line-height: 1.5; }
  .info strong { color: var(--text-primary); }
  .form-row { display: flex; gap: 16px; margin-bottom: 14px; }
  .form-row label { flex: 1; display: flex; flex-direction: column; gap: 6px; color: var(--text-secondary); font-weight: 500; }
  .form-row input { padding: 8px 10px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-tertiary); color: var(--text-primary); font-size: 14px; width: 100%; box-sizing: border-box; }
  .form-row input:focus { outline: none; border-color: var(--accent); background: var(--bg-primary); }
  .form-row input:disabled { opacity: 0.5; cursor: not-allowed; }
  .page-exists-info { background: color-mix(in srgb, var(--link) 10%, transparent); border-left: 3px solid var(--accent); padding: 8px 12px; margin-bottom: 10px; border-radius: var(--radius); font-size: 12px; }
  .error { color: var(--error); font-size: 12px; margin: 12px 0 0; padding: 8px 12px; background: color-mix(in srgb, var(--error) 10%, transparent); border-radius: var(--radius); border-left: 3px solid var(--error); }
  .hint { margin: 14px 0 0; font-size: 12px; color: var(--text-secondary); line-height: 1.4; }
  .placement { display: flex; flex-direction: column; gap: 4px; margin: 4px 0 12px; font-size: 12px; }
  .placement label { display: flex; gap: 6px; align-items: center; cursor: pointer; }
</style>
