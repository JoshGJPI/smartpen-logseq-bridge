<!--
  PenBookRow.svelte - one notebook on the pen, as Import from pen and Manage pen memory list it
  (v4.0.0, V4-14; was inline in both dialogs): a checkbox, the notebook's name (lib/pen-memory.js
  penBookName), the NCode id and details as secondary text, and an optional status line.
-->
<script>
  import { createEventDispatcher } from 'svelte';

  export let name = '';
  export let checked = false;
  export let disabled = false;
  /** Secondary line: "NCode 3017 · 12 pages on the pen". */
  export let meta = '';
  /** Optional status line (what the data folder holds of it). */
  export let status = '';
  /** Status in the warning colour. */
  export let risky = false;

  const dispatch = createEventDispatcher();
</script>

<label class="pbr" class:on={checked}>
  <input type="checkbox" {checked} {disabled} on:change={() => dispatch('toggle')} />
  <span class="info">
    <span class="name" title={name}>{name}</span>
    {#if meta}<span class="meta">{meta}</span>{/if}
    {#if status}<span class="status" class:risky>{status}</span>{/if}
  </span>
</label>
<slot />

<style>
  .pbr {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px 10px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-secondary);
    cursor: pointer;
  }
  .pbr:hover { border-color: var(--accent); }
  .pbr.on { border-color: var(--accent); background: var(--bg-tertiary); }
  input { margin-top: 2px; cursor: pointer; flex-shrink: 0; }
  .info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .name { font-weight: 600; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .meta { font-size: 12px; color: var(--text-secondary); }
  .status { font-size: 12px; color: var(--success); }
  .status.risky { color: var(--warning); }
</style>
