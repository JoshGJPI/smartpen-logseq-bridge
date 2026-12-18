<!--
  SolidButton.svelte: a framed button for what a screen is for. One 'primary' per screen or dialog. Clicks are
  forwarded (on:click); any other attribute goes on the <button>.

  Props:
    kind      'primary' (filled, default) | 'outline' (the second action) | 'danger' (filled, deletes)
    small     a lower one for toolbars (28 px instead of 32 px)
    disabled
  Method: focus().
-->
<script>
  export let kind = 'primary';
  export let small = false;
  export let disabled = false;

  let el;
  export function focus() { el?.focus(); }
</script>

<button bind:this={el} type="button" class="solid-button {kind}" class:small {disabled} {...$$restProps} on:click><slot /></button>

<style>
  .solid-button {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 16px;
    border: 1.5px solid var(--link); border-radius: var(--radius); background: var(--link); color: var(--paper);
    font-size: 13.5px; font-weight: 600; white-space: nowrap; cursor: pointer;
  }
  .small { height: 28px; padding: 0 12px; font-size: 13px; }
  .solid-button:hover:not(:disabled) { background: var(--link-hover); border-color: var(--link-hover); }
  .outline { background: transparent; color: var(--link); }
  .outline:hover:not(:disabled) { background: var(--select); color: var(--link-hover); }
  .danger { background: var(--destructive); border-color: var(--destructive); }
  .danger:hover:not(:disabled) { background: var(--destructive-hover); border-color: var(--destructive-hover); }
  .solid-button:disabled { opacity: 0.5; cursor: default; }
</style>
