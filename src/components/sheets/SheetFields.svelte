<!-- SheetFields.svelte: a sheet's name and, for a new one, its paper. -->
<script>
  import { onMount } from 'svelte';
  import PaperSize from './PaperSize.svelte';

  export let name = '';
  /** `{ w, h }`, inches */
  export let paper = null;
  export let nameOnly = false;
  /** True while a size box holds something that isn't one. */
  export let bad = false;

  let input;
  onMount(() => input.select());
</script>

<label>Name <input type="text" bind:value={name} bind:this={input} maxlength="120" /></label>
{#if !nameOnly}<PaperSize w={paper.w} h={paper.h} bind:bad onChange={(p) => { paper = { ...paper, ...p }; }} />{/if}

<style>
  label { display: flex; flex-direction: column; gap: 4px; width: 100%; font-size: 13.5px; color: var(--text-soft); }
  input {
    width: 100%; padding: 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper);
    color: var(--text); font: inherit; font-size: 14px;
  }
</style>
