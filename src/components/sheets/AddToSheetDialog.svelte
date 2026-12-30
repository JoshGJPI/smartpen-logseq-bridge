<!-- AddToSheetDialog.svelte: the Editor's selection ⋯ → Add to sheet…: which sheet the strokes go on, or a new one. One instance, in App. -->
<script>
  import { addToSheetDialog, addSelectionTo } from '$stores/sheet-add.js';
  import { sheetList, sheetListError, loadSheetList, openSheetId } from '$stores/sheets.js';
  import { nextSheetName } from '$stores/sheet-actions.js';
  import { DEFAULT_PAPER, sizeLabel, hasPaper } from '$lib/sheets/sizes.js';
  import { plural } from '$lib/plural.js';
  import Dialog from '../dialog/Dialog.svelte';
  import SolidButton from '../ui/SolidButton.svelte';
  import SheetFields from './SheetFields.svelte';

  const NEW = '';
  let target = null; // a sheet's id, NEW, or null until the list is read
  let name = '';
  let paper = DEFAULT_PAPER;
  let bad = false;
  let busy = false;

  $: d = $addToSheetDialog;
  $: if (d) start();
  $: choices = ($sheetList || []).filter((s) => s.state === 'ok' && !s.frozen);
  $: ready = target !== null && (target !== NEW || (!bad && !!name.trim()));

  async function start() {
    target = null;
    await loadSheetList();
    // The sheet looked at last, else the one changed last.
    const open = ($sheetList || []).filter((s) => s.state === 'ok' && !s.frozen);
    target = (open.find((s) => s.id === $openSheetId) || open[0])?.id ?? NEW;
    name = nextSheetName();
    paper = DEFAULT_PAPER;
    bad = false;
  }
  const close = () => addToSheetDialog.set(null);
  async function submit() {
    if (busy || !ready) return;
    busy = true;
    await addSelectionTo(target === NEW ? { name: name.trim(), ...paper } : target);
    busy = false;
  }
</script>

{#if d}
  <Dialog title="Add to sheet" width="440px" {busy} on:close={close}>
    <form on:submit|preventDefault={submit}>
      <p>{d.taken.toLocaleString()} selected {plural(d.taken, 'stroke')}{d.sources.length > 1 ? `, as ${d.sources.length} items, one for each page` : ''}.
        {#if d.left}{d.left.toLocaleString()} {d.left === 1 ? 'is' : 'are'} left out: not in {d.left === 1 ? 'its' : 'their'} page’s file as {d.left === 1 ? 'it is' : 'they are'} now. Save first to have {d.left === 1 ? 'it' : 'them'} too.{/if}</p>
      {#if target !== null}
        <label>Sheet
          <select bind:value={target}>
            <option value={NEW}>New sheet</option>
            {#each choices as s (s.id)}<option value={s.id}>{s.name || 'Untitled sheet'}{hasPaper(s) ? ` · ${sizeLabel(s)}` : ''}</option>{/each}
          </select>
        </label>
        {#if target === NEW}<SheetFields bind:name bind:paper bind:bad />{/if}
        <button type="submit" hidden aria-hidden="true" tabindex="-1"></button><!-- so Enter in Name makes it -->
      {/if}
      {#if $sheetListError}<p class="bad" role="alert">The sheets can’t be listed: {$sheetListError}</p>{/if}
    </form>
    <svelte:fragment slot="footer">
      <SolidButton kind="outline" on:click={close}>Cancel</SolidButton>
      <SolidButton disabled={busy || !ready} on:click={submit}>{target === NEW ? 'Make sheet' : 'Add'}</SolidButton>
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  form { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
  p { margin: 0; line-height: 1.5; }
  .bad { color: var(--error); }
  label { display: flex; flex-direction: column; gap: 4px; width: 100%; font-size: 13.5px; color: var(--text-soft); }
  select { width: 100%; padding: 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text); font: inherit; font-size: 14px; }
</style>
