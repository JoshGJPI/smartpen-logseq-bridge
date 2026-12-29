<!-- SheetDialog.svelte: a new sheet's name, size and way up; with `rename`, only the name. -->
<script>
  import { onMount } from 'svelte';
  import { SHEET_SIZES, DEFAULT_SIZE, sizeLabel } from '$lib/sheets/sizes.js';
  import Dialog from '../dialog/Dialog.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import SolidButton from '../ui/SolidButton.svelte';

  export let rename = false;
  export let name = '';
  /** ({ name, size, landscape }) => Promise|void; the host closes */
  export let onSubmit;
  export let onClose;

  let size = DEFAULT_SIZE;
  let landscape = false;
  let busy = false;
  let input;
  const GROUPS = [...new Set(SHEET_SIZES.map((s) => s.group))];

  onMount(() => input.select());

  async function submit() {
    if (busy || !name.trim()) return;
    busy = true;
    await onSubmit({ name: name.trim(), size, landscape });
    busy = false;
  }
</script>

<Dialog title={rename ? 'Rename sheet' : 'New sheet'} width="420px" {busy} on:close={onClose}>
  <form id="sheet-form" on:submit|preventDefault={submit}>
    <label>Name <input type="text" bind:value={name} bind:this={input} maxlength="120" /></label>
    {#if !rename}
      <label>Paper
        <select bind:value={size}>
          {#each GROUPS as g}<optgroup label={g}>{#each SHEET_SIZES.filter((s) => s.group === g) as s (s.id)}<option value={s.id}>{sizeLabel(s.id)}</option>{/each}</optgroup>{/each}
        </select>
      </label>
      <Segmented label="Way up" value={landscape ? 'l' : 'p'} onChange={(v) => { landscape = v === 'l'; }}
        items={[{ id: 'p', label: 'Portrait' }, { id: 'l', label: 'Landscape' }]} />
    {/if}
  </form>
  <svelte:fragment slot="footer">
    <SolidButton kind="outline" on:click={onClose}>Cancel</SolidButton>
    <SolidButton disabled={busy || !name.trim()} on:click={submit}>{rename ? 'Rename' : 'Make sheet'}</SolidButton>
  </svelte:fragment>
</Dialog>

<style>
  form { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
  label { display: flex; flex-direction: column; gap: 4px; width: 100%; font-size: 13.5px; color: var(--text-soft); }
  input, select {
    width: 100%; padding: 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper);
    color: var(--text); font: inherit; font-size: 14px;
  }
</style>
