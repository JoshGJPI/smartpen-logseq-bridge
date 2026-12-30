<!-- SheetDialog.svelte: a new sheet's name and paper; with `rename`, only the name. -->
<script>
  import { DEFAULT_PAPER } from '$lib/sheets/sizes.js';
  import Dialog from '../dialog/Dialog.svelte';
  import SolidButton from '../ui/SolidButton.svelte';
  import SheetFields from './SheetFields.svelte';

  export let rename = false;
  export let name = '';
  /** ({ name, w, h }) => Promise|void; the host closes */
  export let onSubmit;
  export let onClose;

  let paper = DEFAULT_PAPER;
  let bad = false;
  let busy = false;

  async function submit() {
    if (busy || bad || !name.trim()) return;
    busy = true;
    await onSubmit({ name: name.trim(), ...paper });
    busy = false;
  }
</script>

<Dialog title={rename ? 'Rename sheet' : 'New sheet'} width="420px" {busy} on:close={onClose}>
  <form on:submit|preventDefault={submit}>
    <SheetFields bind:name bind:paper bind:bad nameOnly={rename} />
    <button type="submit" hidden aria-hidden="true" tabindex="-1"></button><!-- so Enter in Name makes it -->
  </form>
  <svelte:fragment slot="footer">
    <SolidButton kind="outline" on:click={onClose}>Cancel</SolidButton>
    <SolidButton disabled={busy || bad || !name.trim()} on:click={submit}>{rename ? 'Rename' : 'Make sheet'}</SolidButton>
  </svelte:fragment>
</Dialog>

<style>
  form { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
</style>
