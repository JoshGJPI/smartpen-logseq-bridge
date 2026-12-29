<!-- SheetDialog.svelte: a new sheet's name, size and way up; with `rename`, only the name. -->
<script>
  import { DEFAULT_SIZE } from '$lib/sheets/sizes.js';
  import Dialog from '../dialog/Dialog.svelte';
  import SolidButton from '../ui/SolidButton.svelte';
  import SheetFields from './SheetFields.svelte';

  export let rename = false;
  export let name = '';
  /** ({ name, size, landscape }) => Promise|void; the host closes */
  export let onSubmit;
  export let onClose;

  let size = DEFAULT_SIZE;
  let landscape = false;
  let busy = false;

  async function submit() {
    if (busy || !name.trim()) return;
    busy = true;
    await onSubmit({ name: name.trim(), size, landscape });
    busy = false;
  }
</script>

<Dialog title={rename ? 'Rename sheet' : 'New sheet'} width="420px" {busy} on:close={onClose}>
  <form on:submit|preventDefault={submit}>
    <SheetFields bind:name bind:size bind:landscape nameOnly={rename} />
  </form>
  <svelte:fragment slot="footer">
    <SolidButton kind="outline" on:click={onClose}>Cancel</SolidButton>
    <SolidButton disabled={busy || !name.trim()} on:click={submit}>{rename ? 'Rename' : 'Make sheet'}</SolidButton>
  </svelte:fragment>
</Dialog>

<style>
  form { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
</style>
