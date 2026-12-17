<!--
  FoldHeading.svelte — a tag page's group heading (v4.0.0, V4-26): the label, a count, and,
  when `onToggle` is given, a caret button that folds the group (the tag home's groups, TagCardGrid, use it too).
  Without `onToggle` it is a plain heading.

  Field Book slice 6: slab on a ruled line; on a ruled page (ui/MarginPage) the caret sits left of the red line.
  Slot: controls at the right end of the line.
-->
<script>
  import Icon from '../ui/Icon.svelte';

  export let label = '';
  /** Shown after the label, quieter ("12 pages"). */
  export let count = '';
  export let open = true;
  /** () => void; null = not foldable. */
  export let onToggle = null;
</script>

<div class="fh">
  <h3>
    {#if onToggle}
      <button type="button" class="fh-btn" aria-expanded={open} on:click={onToggle} title={open ? `Fold ${label}` : `Show ${label}`}>
        <span class="caret" class:shut={!open}><Icon name="down" size={18} /></span>{label}
        {#if count}<span class="n">{count}</span>{/if}
      </button>
    {:else}
      {label}
      {#if count}<span class="n">{count}</span>{/if}
    {/if}
  </h3>
  <span class="grow"></span>
  <slot />
</div>

<style>
  .fh { display: flex; align-items: center; flex-wrap: wrap; gap: 2px 14px; margin-left: -21px; padding: 14px 0 4px 21px; border-bottom: 1px solid var(--rule); }
  h3 { font-size: 18px; font-weight: 600; line-height: 26px; }
  .grow { flex: 1; }
  .n { margin-left: 8px; font-family: var(--font-body); font-size: 13.5px; font-weight: 400; color: var(--text-soft); }
  .fh-btn { position: relative; padding: 0; border: none; background: none; color: inherit; font: inherit; cursor: pointer; }
  .fh-btn:hover .caret { color: var(--text); background: var(--hover); }
  /* Left of the red line: 24 px of gap, the line, and the caret's own box. */
  .caret { position: absolute; top: 1px; left: -62px; display: inline-flex; padding: 3px; border-radius: var(--radius); color: var(--text-soft); transition: transform 0.12s; }
  .caret.shut { transform: rotate(-90deg); }
</style>
