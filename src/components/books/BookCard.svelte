<!--
  BookCard.svelte: one notebook in Settings → Notebooks (split out of BooksTab in v4.0.0).

  Headed by the notebook's name with "B388" small beside it (LIB-12). "Capturing to" switches between
  the volumes that exist; starting a new one is its own button with a confirm (V4-16), since it changes
  where every future stroke from this paper is saved. Each volume row: name (✎ rename, ✕ remove the
  name, asked first), type (BookTypeField), page count; under it, the dates of a planner (PlannerField).
-->
<script>
  import Icon from '../ui/Icon.svelte';
  import { bookAliases, setBookAlias, removeBookAlias, log } from '$stores';
  import { setActiveVolume } from '$stores/volumes.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { confirmAction } from '$stores/confirm.js';
  import { setAlias as folderSetAlias, removeAlias as folderRemoveAlias } from '$lib/storage/local-store.js';
  import { makeBookKey, bookDirName } from '$lib/volumes.js';
  import { notebookName } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import BookTypeField from './BookTypeField.svelte';
  import PlannerField from './PlannerField.svelte';

  /** `{ ncodeBook, active, rows: [{ key, volume, pages, ownAlias, displayName, isActive }], nextVolume, totalPages }` */
  export let book;

  /** The notebook's id with its volume, for logs and tooltips: "B388", "B388 · Vol 2". Re-made when the
      names bump (that is when "Vol 1" can appear), so tooltips that call it redraw (v3.32.0). */
  $: idName = idNamer($bookAliases);
  function idNamer() {
    return (key) => notebookName(key, {});
  }

  $: title = notebookName(String(book.ncodeBook), $bookAliases, { volume: false });

  /** Book keys currently being renamed. */
  let editingKeys = new Set();
  let aliasInputs = {};
  let inputEls = {};

  function startEditing(key, current) {
    aliasInputs[key] = current || '';
    editingKeys = new Set(editingKeys).add(key);
    // Focus after the input exists.
    queueMicrotask(() => inputEls[key]?.focus());
  }

  function cancelEditing(key) {
    const next = new Set(editingKeys);
    next.delete(key);
    editingKeys = next;
  }

  async function saveAlias(key) {
    const alias = (aliasInputs[key] || '').trim();
    if (!alias) {
      log('Notebook name cannot be empty', 'warning');
      return;
    }
    setBookAlias(key, alias);
    if ($dataFolderReady) {
      try {
        await folderSetAlias(key, alias);
        log(`Named ${idName(key)}: ${alias}`, 'success');
      } catch (err) {
        log(`Failed to save name for ${idName(key)}: ${err.message}`, 'error');
        removeBookAlias(key);   // roll back the in-memory change
        return;
      }
    } else {
      log(`Named ${idName(key)} in memory. Set a data folder to keep it.`, 'info');
    }
    cancelEditing(key);
  }

  async function clearAlias(key) {
    const ok = await confirmAction({
      title: 'Remove this name?',
      message: `${idName(key)} will no longer be called "${$bookAliases[key]}". Its pages don't change.`,
      confirmLabel: 'Remove name',
      cancelLabel: 'Keep it'
    });
    if (!ok) return;
    removeBookAlias(key);
    aliasInputs[key] = '';
    if ($dataFolderReady) {
      try {
        await folderRemoveAlias(key);
        log(`Removed name for ${idName(key)}`, 'success');
      } catch (err) {
        log(`Failed to remove name for ${idName(key)}: ${err.message}`, 'error');
      }
    }
  }

  function handleKeydown(event, key) {
    if (event.key === 'Enter') {
      saveAlias(key);
    } else if (event.key === 'Escape') {
      // The field's own Escape: it never also closes Settings.
      event.preventDefault();
      event.stopPropagation();
      cancelEditing(key);
    }
  }

  /** Switch between volumes that exist: applies on pick, as before. */
  function handleVolumeChange(event) {
    setActiveVolume(book.ncodeBook, Number(event.currentTarget.value));
  }

  /** Start a new volume: asked first (V4-16; was a select option that applied on pick). */
  async function startVolume() {
    const v = book.nextVolume;
    const dir = bookDirName(makeBookKey(book.ncodeBook, v));
    const ok = await confirmAction({
      title: `Start Vol ${v}?`,
      message: `New strokes on this paper will go to Vol ${v} (pages/${dir}/). Existing pages stay where they are. `
        + 'You can switch back with "Capturing to" at any time.',
      confirmLabel: `Start Vol ${v}`,
      destructive: false
    });
    if (ok) await setActiveVolume(book.ncodeBook, v);
  }
</script>

<div class="book-card" class:has-volumes={book.rows.length > 1}>
  <div class="book-head">
    <span class="book-name" title={title}>{title}</span>
    <span class="book-id" title="NCode notebook {book.ncodeBook}">B{book.ncodeBook}</span>
    <span class="book-summary">
      {book.rows.length} {plural(book.rows.length, 'volume')} · {book.totalPages} {plural(book.totalPages, 'page')}
    </span>
  </div>

  <div class="capture-row">
    <span class="capture-label">Capturing to</span>
    <select
      class="volume-select"
      value={book.active}
      disabled={!$dataFolderReady || book.rows.length < 2}
      on:change={handleVolumeChange}
      title={$dataFolderReady
        ? 'Which physical notebook new strokes from this paper belong to'
        : 'Choosing a volume needs a data folder to keep it'}
    >
      {#each book.rows as row (row.key)}
        <option value={row.volume}>Vol {row.volume}</option>
      {/each}
    </select>
    <code class="dest-path">pages/{bookDirName(makeBookKey(book.ncodeBook, book.active))}/</code>
    <button type="button" class="start-vol" on:click={startVolume} disabled={!$dataFolderReady}
      title={$dataFolderReady
        ? 'A second copy of this notebook: new strokes from this paper go to a new volume'
        : 'Starting a volume needs a data folder to keep it'}>Start Vol {book.nextVolume}…</button>
  </div>

  <div class="volume-rows">
    {#each book.rows as row (row.key)}
      {@const isEditing = editingKeys.has(row.key)}
      <div class="volume-row" class:active={row.isActive}>
        <span class="vol-tag" title="Another copy of the same notebook paper. Pages are kept apart by volume.">Vol {row.volume}</span>

        {#if isEditing}
          <input
            type="text"
            class="alias-input"
            bind:this={inputEls[row.key]}
            bind:value={aliasInputs[row.key]}
            on:keydown={(e) => handleKeydown(e, row.key)}
            placeholder="Name this notebook…"
            maxlength="50"
          />
          <button class="icon-btn confirm" on:click={() => saveAlias(row.key)} title="Save name">✓</button>
          <button class="icon-btn" on:click={() => cancelEditing(row.key)} title="Cancel" aria-label="Cancel">✕</button>
        {:else}
          <span class="vol-name" class:unnamed={!row.ownAlias} title={row.displayName}>{row.displayName}</span>
          {#if row.isActive}
            <span class="capturing-chip" title="New pen strokes from this paper are saved to this volume">capturing</span>
          {/if}
          <BookTypeField bookKey={row.key} />
          <span class="page-count">{row.pages} pp</span>
          <button class="icon-btn" on:click={() => startEditing(row.key, row.ownAlias)}
            title={row.ownAlias ? `Rename ${idName(row.key)}` : `Name ${idName(row.key)}`} aria-label={row.ownAlias ? `Rename ${idName(row.key)}` : `Name ${idName(row.key)}`}><Icon name="edit" size={14} /></button>
          {#if row.ownAlias}
            <button class="icon-btn remove" on:click={() => clearAlias(row.key)} title="Remove this name" aria-label="Remove this name">✕</button>
          {/if}
        {/if}
      </div>
      <PlannerField bookKey={row.key} />
    {/each}
  </div>
</div>

<style>
  .book-card {
    border: 1px solid var(--border); border-radius: var(--radius); padding: 10px 12px; background: var(--bg-secondary);
  }
  /* A book with more than one volume is the case this screen exists for. */
  .book-card.has-volumes { border-color: color-mix(in srgb, var(--sketch) 40%, transparent); }
  .book-head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 8px; }
  .book-name {
    font-size: 0.95rem; font-weight: 600; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis;
    white-space: nowrap; min-width: 0;
  }
  .book-id { font-size: 12px; font-family: var(--font-mono); color: var(--text-secondary); }
  .book-summary { font-size: 12px; color: var(--text-secondary); }
  .capture-row {
    display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-bottom: 9px; margin-bottom: 9px;
    border-bottom: 1px solid var(--border);
  }
  .capture-label {
    font-size: 12px; color: var(--text-secondary);
  }
  .volume-select {
    padding: 3px 6px; font-size: 0.75rem; background: var(--bg-primary); border: 1px solid var(--border);
    border-radius: var(--radius); color: var(--text-primary); cursor: pointer;
  }
  .volume-select:disabled { opacity: 0.5; cursor: not-allowed; }
  /* The destination folder is the thing that makes routing unambiguous — the
     failure volumes exist to prevent is writing into the wrong notebook. */
  .dest-path { font-size: 12px; font-family: var(--font-mono); color: var(--text-secondary); }
  .volume-rows { display: flex; flex-direction: column; gap: 4px; }
  .volume-row {
    display: flex; align-items: center; gap: 7px; padding: 4px 6px; border-radius: var(--radius); min-height: 30px;
  }
  .volume-row.active { background: color-mix(in srgb, var(--sketch) 8%, transparent); }
  .vol-tag {
    flex-shrink: 0; font-size: 12px; font-family: var(--font-mono);
    color: var(--text-secondary); min-width: 18px;
  }
  .vol-name {
    flex: 1; min-width: 0; font-size: 0.8rem; color: var(--text-primary); overflow: hidden;
    text-overflow: ellipsis; white-space: nowrap;
  }
  /* An inherited or absent name reads as provisional, so it is visibly not a
     name the user chose. */
  .vol-name.unnamed { color: var(--text-secondary); font-style: italic; }
  .capturing-chip {
    flex-shrink: 0; font-size: 12px; padding: 1px 6px;
    border-radius: var(--radius); background: color-mix(in srgb, var(--sketch) 20%, transparent); color: var(--sketch);
  }
  .page-count {
    flex-shrink: 0; font-size: 12px; font-family: var(--font-mono);
    color: var(--text-secondary); font-variant-numeric: tabular-nums;
  }
  .alias-input {
    flex: 1; min-width: 0; padding: 3px 7px; font-size: 0.78rem; background: var(--bg-primary);
    border: 1px solid var(--accent); border-radius: var(--radius); color: var(--text-primary);
  }
  .icon-btn {
    flex-shrink: 0; padding: 2px 6px; font-size: 0.75rem; background: transparent;
    border: 1px solid var(--border); border-radius: var(--radius); color: var(--text-secondary); cursor: pointer;
    transition: background-color 0.15s;
  }
  .icon-btn:hover { color: var(--text-primary); border-color: var(--text-secondary); }
  .icon-btn.confirm:hover { color: var(--success); border-color: var(--success); }
  .icon-btn.remove:hover { color: var(--error); border-color: var(--error); }
  .book-summary { margin-left: auto; }
  .start-vol {
    margin-left: auto; padding: 3px 10px; font: inherit; font-size: 0.75rem; background: var(--bg-tertiary);
    border: 1px solid var(--border); border-radius: var(--radius); color: var(--text-primary); cursor: pointer;
  }
  .start-vol:hover:not(:disabled) { background: var(--border); }
  .start-vol:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
