<!--
  TextButton.svelte: a button that is only its words (and an icon), no frame. Clicks are forwarded (on:click); any other
  attribute (title, aria-label, aria-expanded, data-fold …) goes on the <button>.

  Props:
    tone      'text' (default) | 'soft' | 'link' | 'danger'
    icon      a name from Icon.svelte, before the words
    caret     a small down arrow after them (it opens a menu)
    pressed   true / false for a toggle (aria-pressed, filled when on); leave null for a plain button
    disabled
  Method: focus().
-->
<script>
  import Icon from './Icon.svelte';

  export let tone = 'text';
  export let icon = null;
  export let caret = false;
  export let pressed = null;
  export let disabled = false;

  let el;
  export function focus() { el?.focus(); }
</script>

<button bind:this={el} type="button" class="text-button {tone}" class:on={pressed} aria-pressed={pressed ?? undefined} {disabled} {...$$restProps} on:click>
  {#if icon}<Icon name={icon} size={16} />{/if}<slot />{#if caret}<Icon name="down" size={14} />{/if}
</button>

<style>
  .text-button {
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 6px; border: none; border-radius: var(--radius);
    background: none; color: var(--text); font-size: 13.5px; line-height: 1.5; white-space: nowrap; cursor: pointer;
  }
  .soft { color: var(--text-soft); }
  .link { color: var(--link); }
  .danger { color: var(--destructive); }
  .text-button:hover:not(:disabled) { background: var(--hover); }
  .link:hover:not(:disabled) { background: none; text-decoration: underline; }
  .text-button.on { background: var(--select); font-weight: 600; }
  .text-button:disabled { opacity: 0.5; cursor: default; }
</style>
