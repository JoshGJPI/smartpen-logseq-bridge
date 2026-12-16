<!--
  PenMemoryDialog.svelte - Manage pen memory: delete notebooks from the pen (v3.31.0, V4-07; on the
  dialog shell since v4.0.0, V4-14).

  Each notebook is named as the rest of the app names it and says what the data folder holds of it
  (lib/pen-memory.js). The dialog first shows the folder rule, then asks the pen for each notebook's
  page list (pen-sdk.js requestPenPageLists; v4.0.0) and compares page by page: saved / partly saved
  / not saved. Delete waits for that check. A notebook that isn't saved (pages missing, nothing in
  the folder, or new strokes from it unsaved on the canvas) needs its own "Delete anyway" tick, and
  the delete itself asks once more (confirmAction). The result is a toast.
-->
<script>
  import { onDestroy } from 'svelte';
  import { penConnected } from '$stores/pen.js';
  import { log } from '$stores/ui.js';
  import { savedPages, pendingChanges } from '$stores';
  import { bookAliases } from '$stores/book-aliases.js';
  import { confirmAction } from '$stores/confirm.js';
  import { showToast } from '$stores/toast.js';
  import {
    deleteBooksFromPen, requestPenNoteList, cancelPenNoteList, requestPenPageLists, cancelPenPageLists
  } from '$lib/pen-sdk.js';
  import { penBookStatus, penBookName, penBookStatusText, canDeleteFromPen, deleteNotebooksLabel } from '$lib/pen-memory.js';
  import Dialog from './Dialog.svelte';
  import SelectAllBar from './SelectAllBar.svelte';
  import PenBookRow from '../pen/PenBookRow.svelte';

  export let visible = false;
  export let onClose = () => {};

  /** 'idle' | 'loading' | 'selection' | 'deleting' | 'error' */
  let state = 'idle';
  let books = [];
  /** NCode book → the pen's page list, or null (unknown: the folder rule). */
  let penPages = new Map();
  let checking = false;
  let selected = new Set();
  /** Indices of risky notebooks whose "Delete anyway" is ticked. */
  let anyway = new Set();
  let errorMessage = '';
  /** Bumped on close, so a load still running for a closed dialog drops its answer. */
  let run = 0;

  $: if (visible && $penConnected && state === 'idle') loadBooks();

  async function loadBooks() {
    const my = ++run;
    state = 'loading';
    errorMessage = '';
    try {
      log('Asking the pen which notebooks it holds…', 'info');
      const list = await requestPenNoteList();
      if (my !== run) return;
      books = list;
      selected = new Set();
      anyway = new Set();
      penPages = new Map();
      state = 'selection';
      log(books.length ? `Found ${books.length} ${books.length === 1 ? 'notebook' : 'notebooks'} in pen memory` : 'No notebooks in pen memory', 'info');
      if (books.length) {
        checking = true;
        const lists = await requestPenPageLists(books);
        if (my !== run) return;
        penPages = lists;
        checking = false;
      }
    } catch (error) {
      if (my !== run) return;
      checking = false;
      errorMessage = error.message;
      state = 'error';
      log(`Couldn't read pen memory: ${error.message}`, 'error');
    }
  }

  // What the data folder holds of each notebook, and its name (the NCode id is secondary).
  $: statuses = books.map((b) => penBookStatus(b, $savedPages, [...$pendingChanges.values()], penPages.get(String(b.Note)) ?? null));
  $: nameOf = (k) => $bookAliases[k] || null;
  $: names = statuses.map((st) => penBookName(st.ncode, st.keys, nameOf));
  $: canDelete = !checking && canDeleteFromPen(selected, statuses, anyway);
  $: saveable = books.map((_, i) => i).filter((i) => !statuses[i]?.risky);

  function without(set, i) { const s = new Set(set); s.delete(i); return s; }

  function toggle(i) {
    if (selected.has(i)) { selected = without(selected, i); anyway = without(anyway, i); }
    else selected = new Set([...selected, i]);
  }

  function toggleAnyway(i) {
    anyway = anyway.has(i) ? without(anyway, i) : new Set([...anyway, i]);
  }

  // Select all takes only the saved notebooks: an unsaved one is always a choice of its own.
  const selectAll = () => { selected = new Set(saveable); };
  const selectNone = () => { selected = new Set(); anyway = new Set(); };

  async function handleDelete() {
    if (!canDelete) return;
    const picked = books.filter((_, i) => selected.has(i));
    const list = [...selected].map((i) => `• ${names[i]}`).join('\n');
    const ok = await confirmAction({
      title: 'Delete from the pen?',
      message: `${list}\n\nThis can’t be undone: the pen’s copy is removed for good.`,
      confirmLabel: deleteNotebooksLabel(picked.length),
      cancelLabel: 'Keep them',
      destructive: true
    });
    if (!ok) return;
    state = 'deleting';
    try {
      const r = await deleteBooksFromPen(picked);
      const done = r.deletedBooks?.length || 0;
      const failed = r.failedBooks?.length || 0;
      showToast({
        text: `Deleted ${done} ${done === 1 ? 'notebook' : 'notebooks'} from the pen.`
          + (failed ? ` ${failed} couldn’t be deleted (see the Activity Log).` : ''),
        kind: failed ? 'warning' : 'success'
      });
      // The delete is over: leave 'deleting' first, or close() refuses (it guards a running delete)
      // and the dialog stays on "Deleting from the pen…" (v4.0.0 fix).
      state = 'selection';
      close();
    } catch (error) {
      errorMessage = error.message;
      state = 'error';
      log(`Deleting from the pen failed: ${error.message}`, 'error');
    }
  }

  function close() {
    if (state === 'deleting') return;
    run++;
    cancelPenNoteList();
    cancelPenPageLists();
    visible = false;
    state = 'idle';
    books = [];
    penPages = new Map();
    checking = false;
    selected = new Set();
    anyway = new Set();
    errorMessage = '';
    onClose();
  }

  onDestroy(() => { cancelPenNoteList(); cancelPenPageLists(); });
</script>

{#if visible}
  <Dialog title="Manage pen memory" width="560px" busy={state === 'deleting'} dirty={selected.size > 0} on:close={close}>
    {#if state === 'loading' || state === 'idle'}
      <p class="note">Loading notebooks from the pen…</p>
    {:else if state === 'deleting'}
      <p class="note">Deleting from the pen… A full pen can take a few minutes to erase.</p>
    {:else if state === 'error'}
      <p class="err" role="alert">{errorMessage}</p>
    {:else if books.length === 0}
      <p class="note">The pen holds no notebooks.</p>
    {:else}
      <p class="note">Pick notebooks to delete from the pen:</p>
      <SelectAllBar selected={selected.size} total={books.length}
        on:all={selectAll} on:none={selectNone} />
      <div class="list">
        {#each books as book, i}
          <PenBookRow name={names[i]} checked={selected.has(i)} meta="NCode {book.Note}"
            status={penBookStatusText(statuses[i])} risky={statuses[i]?.risky} on:toggle={() => toggle(i)}>
            {#if selected.has(i) && statuses[i]?.risky}
              <label class="anyway">
                <input type="checkbox" checked={anyway.has(i)} on:change={() => toggleAnyway(i)} />
                Delete anyway: I know {names[i]} isn’t saved
              </label>
            {/if}
          </PenBookRow>
        {/each}
      </div>
      <p class="warn">Deleting can’t be undone. Import unsaved notebooks and save them first.</p>
    {/if}

    <svelte:fragment slot="footer">
      {#if checking}<span class="dlg-foot-note">Checking the pen’s pages…</span>{/if}
      {#if state === 'error'}
        <button class="dlg-btn" on:click={close}>Close</button>
        <button class="dlg-btn primary" on:click={loadBooks}>Try again</button>
      {:else}
        <button class="dlg-btn" on:click={close} disabled={state === 'deleting'}>Cancel</button>
        <button class="dlg-btn danger" on:click={handleDelete} disabled={!canDelete || state !== 'selection'}
          title={checking ? 'Checking which pages are saved…' : selected.size && !canDelete ? 'Tick “Delete anyway” for each unsaved notebook' : null}>
          {deleteNotebooksLabel(selected.size)}
        </button>
      {/if}
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .note { margin: 0 0 10px; color: var(--text-secondary); }
  .err { margin: 0; padding: 10px 12px; border-radius: var(--radius); color: var(--error); background: color-mix(in srgb, var(--error) 10%, transparent); }
  .list { display: flex; flex-direction: column; gap: 6px; }
  .anyway { display: flex; align-items: center; gap: 6px; margin: -2px 0 2px 30px; font-size: 12px; color: var(--warning); cursor: pointer; }
  .warn { margin: 12px 0 0; font-size: 12px; color: var(--warning); }
</style>
