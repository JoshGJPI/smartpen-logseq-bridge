<!-- SheetFields.svelte: a sheet's name and, for a new one, its paper and way up. -->
<script>
  import { onMount } from 'svelte';
  import { SHEET_SIZES, sizeLabel } from '$lib/sheets/sizes.js';
  import Segmented from '../ui/Segmented.svelte';

  export let name = '';
  export let size;
  export let landscape = false;
  export let nameOnly = false;

  const GROUPS = [...new Set(SHEET_SIZES.map((s) => s.group))];
  let input;
  onMount(() => input.select());
</script>

<label>Name <input type="text" bind:value={name} bind:this={input} maxlength="120" /></label>
{#if !nameOnly}
  <label>Paper
    <select bind:value={size}>
      {#each GROUPS as g}<optgroup label={g}>{#each SHEET_SIZES.filter((s) => s.group === g) as s (s.id)}<option value={s.id}>{sizeLabel(s.id)}</option>{/each}</optgroup>{/each}
    </select>
  </label>
  <Segmented label="Way up" value={landscape ? 'l' : 'p'} onChange={(v) => { landscape = v === 'l'; }}
    items={[{ id: 'p', label: 'Portrait' }, { id: 'l', label: 'Landscape' }]} />
{/if}

<style>
  label { display: flex; flex-direction: column; gap: 4px; width: 100%; font-size: 13.5px; color: var(--text-soft); }
  input, select {
    width: 100%; padding: 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper);
    color: var(--text); font: inherit; font-size: 14px;
  }
</style>
