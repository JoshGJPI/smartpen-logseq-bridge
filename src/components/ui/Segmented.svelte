<!--
  Segmented.svelte: one choice of a few, as words on one underline; the chosen one is bold with a dark underline
  (orange is kept for tabs: where you are, not how it looks).

  Props:
    items     [{ id, label, title?, disabled? }]
    value     the chosen id
    onChange  (id) => void; not called for the one already chosen
    label     aria-label of the group
-->
<script>
  export let items = [];
  export let value = null;
  export let onChange = () => {};
  export let label = '';
</script>

<div class="segmented" role="group" aria-label={label}>
  {#each items as it (it.id)}
    <button type="button" class:on={it.id === value} aria-pressed={it.id === value} disabled={it.disabled} title={it.title}
      on:click={() => { if (it.id !== value) onChange(it.id); }}>{it.label}</button>
  {/each}
</div>

<style>
  .segmented { display: inline-flex; }
  button {
    padding: 4px 12px 5px; border: none; background: none; box-shadow: inset 0 -2px 0 var(--rule);
    color: var(--text-soft); font-size: 13.5px; line-height: 1.5; white-space: nowrap; cursor: pointer;
  }
  button:hover:not(:disabled) { color: var(--text); background: var(--hover); }
  button.on { color: var(--text); font-weight: 600; box-shadow: inset 0 -2px 0 var(--text); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:focus-visible { outline-offset: -2px; }
</style>
