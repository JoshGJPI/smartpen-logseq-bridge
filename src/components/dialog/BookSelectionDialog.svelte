<!--
  BookSelectionDialog.svelte - Import from pen: pick the notebooks to bring in. Named by notebook
  (v3.31.0, V4-07; lib/pen-memory.js), with the NCode id, the pen's page count and what the data
  folder already holds as secondary text. On the dialog shell since v4.0.0 (V4-14). Opened by
  pen-sdk.js through stores/ui.js openBookSelectionDialog(); every notebook starts ticked.
-->
<script>
  import { bookSelectionDialog } from '$stores/ui.js';
  import { savedPages } from '$stores';
  import { bookAliases } from '$stores/book-aliases.js';
  import { penBookStatus, penBookName, importNotebooksLabel } from '$lib/pen-memory.js';
  import Dialog from './Dialog.svelte';
  import SelectAllBar from './SelectAllBar.svelte';
  import PenBookRow from '../pen/PenBookRow.svelte';

  $: ({ isOpen, books, onConfirm, onCancel } = $bookSelectionDialog);
  $: nameOf = (k) => $bookAliases[k] || null;
  $: rows = (books || []).map((note) => {
    const st = penBookStatus(note, $savedPages);
    return { name: penBookName(st.ncode, st.keys, nameOf), meta: metaText(note, st) };
  });

  let selected = new Set();
  let shownFor = null;

  // Every notebook ticked each time the dialog opens with a list (not on every render).
  $: if (isOpen && books !== shownFor) {
    shownFor = books;
    selected = new Set((books || []).map((_, i) => i));
  }
  $: if (!isOpen) shownFor = null;

  function toggle(i) {
    const s = new Set(selected);
    s.has(i) ? s.delete(i) : s.add(i);
    selected = s;
  }

  function metaText(note, st) {
    const onPen = note.PageCount ? ` · ${note.PageCount} ${note.PageCount === 1 ? 'page' : 'pages'} on the pen` : '';
    const folder = st.pages ? `${st.pages} ${st.pages === 1 ? 'page' : 'pages'} in the data folder` : 'nothing in the data folder yet';
    return `NCode ${note.Note}${onPen} · ${folder}`;
  }

  const confirm = () => onConfirm(books.filter((_, i) => selected.has(i)));
</script>

{#if isOpen}
  <Dialog title="Import from pen" width="560px" dirty={selected.size > 0} on:close={() => onCancel()}>
    <p class="note">The pen holds {books.length} {books.length === 1 ? 'notebook' : 'notebooks'}. Pick the ones to import:</p>
    <SelectAllBar selected={selected.size} total={books.length}
      on:all={() => (selected = new Set(books.map((_, i) => i)))} on:none={() => (selected = new Set())} />
    <div class="list">
      {#each books as note, i}
        <PenBookRow name={rows[i]?.name} meta={rows[i]?.meta} checked={selected.has(i)} on:toggle={() => toggle(i)} />
      {/each}
    </div>
    <svelte:fragment slot="footer">
      <button class="dlg-btn" on:click={() => onCancel()}>Cancel</button>
      <button class="dlg-btn primary" on:click={confirm} disabled={selected.size === 0}>{importNotebooksLabel(selected.size)}</button>
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .note { margin: 0 0 10px; color: var(--text-secondary); }
  .list { display: flex; flex-direction: column; gap: 6px; }
</style>
