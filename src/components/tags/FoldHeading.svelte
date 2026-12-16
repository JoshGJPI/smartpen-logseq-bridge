<!--
  FoldHeading.svelte — a tag page's group heading (v4.0.0, V4-26): the label, a count, and,
  when `onToggle` is given, a caret button that folds the group (the tag home's group
  headers, TagCardGrid, look the same). Without `onToggle` it is a plain heading.
-->
<script>
  export let label = '';
  /** Shown after the label, quieter ("12 pages"). */
  export let count = '';
  export let open = true;
  /** () => void; null = not foldable. */
  export let onToggle = null;
</script>

<h3 class="fh">
  {#if onToggle}
    <button type="button" class="fh-btn" aria-expanded={open} on:click={onToggle}
      title={open ? `Fold ${label}` : `Show ${label}`}>
      <span class="caret" class:shut={!open} aria-hidden="true">▾</span>
      {label}
      {#if count}<span class="n">{count}</span>{/if}
    </button>
  {:else}
    {label}
    {#if count}<span class="n">{count}</span>{/if}
  {/if}
</h3>

<style>
  .fh { margin: 0 0 8px; font-family: var(--font-head); font-size: 16px; font-weight: 600; color: var(--text); }
  .n { color: var(--text-soft); font-weight: 400; letter-spacing: 0; text-transform: none; }
  .fh-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 6px 2px 2px;
    margin-left: -2px;
    border: none;
    border-radius: var(--radius);
    background: transparent;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    color: inherit;
    cursor: pointer;
  }
  .fh-btn:hover, .fh-btn:focus-visible { color: var(--text); background: var(--hover); outline: none; }
  .caret { display: inline-block; width: 10px; font-size: 12px; transition: transform 0.12s; }
  .caret.shut { transform: rotate(-90deg); }
</style>
