<!--
  Dialog.svelte: the one dialog shell (v4.0.0, V4-14; rules in lib/dialog-shell.js).

  Title, ✕, a scrolling body (default slot) and a footer slot; `aria-modal`, so window shortcuts stand
  down under it (modalOpen). Escape (topmost dialog only, never when defaultPrevented, mid-IME or busy)
  and ✕ dispatch `close`; the host decides whether to ask first. A backdrop click dispatches `close`
  only when nothing would be lost (`dirty` false) and the dialog isn't busy.

  Usage:
    <Dialog title="Import from pen" width="520px" {busy} dirty={changed} on:close={cancel}>
      …body…
      <svelte:fragment slot="footer"><button>…</button></svelte:fragment>
    </Dialog>
  The host mounts it only while open ({#if open}).
-->
<script>
  import { createEventDispatcher, onDestroy, onMount } from 'svelte';
  import { pushDialog, popDialog, isTopDialog, escapeCloses, backdropCloses } from '$lib/dialog-shell.js';

  /** Sentence case, no emoji (dialog style rules). */
  export let title = '';
  /** Optional line under the title. */
  export let subtitle = '';
  export let width = '480px';
  /** Max height of the whole dialog. */
  export let maxHeight = '86vh';
  /** Something is running: Escape, ✕ and the backdrop don't close. */
  export let busy = false;
  /** Something would be lost: the backdrop doesn't close (Escape / ✕ still ask the host). */
  export let dirty = false;
  /** 'dialog' or 'alertdialog'. */
  export let role = 'dialog';
  /** Extra class on the box. */
  let className = '';
  export { className as class };

  const dispatch = createEventDispatcher();
  const titleId = `dlg-title-${Math.random().toString(36).slice(2, 8)}`;
  let id = null;

  onMount(() => { id = pushDialog(); });
  onDestroy(() => { if (id != null) popDialog(id); });

  function requestClose() {
    if (busy) return;
    dispatch('close');
  }

  function onKey(e) {
    if (!escapeCloses(e, { top: id != null && isTopDialog(id), busy })) return;
    e.preventDefault();
    dispatch('close');
  }

  function onBackdrop() {
    if (backdropCloses({ dirty, busy })) dispatch('close');
  }
</script>

<svelte:window on:keydown={onKey} />

<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
<div class="dlg-backdrop" on:click|self={onBackdrop}>
  <div
    class="dlg {className}"
    {role}
    aria-modal="true"
    aria-labelledby={title ? titleId : undefined}
    style="width: min({width}, 94vw); max-height: {maxHeight};"
  >
    <header class="dlg-head">
      <div class="dlg-titles">
        {#if title}<h2 class="dlg-title" id={titleId}>{title}</h2>{/if}
        {#if subtitle}<p class="dlg-sub">{subtitle}</p>{/if}
      </div>
      <slot name="head" />
      <button type="button" class="dlg-x" aria-label="Close" title="Close (Esc)" disabled={busy} on:click={requestClose}>✕</button>
    </header>
    <div class="dlg-body"><slot /></div>
    {#if $$slots.footer}
      <footer class="dlg-foot"><slot name="footer" /></footer>
    {/if}
  </div>
</div>

<style>
  .dlg-backdrop {
    position: fixed;
    inset: 0;
    background: var(--scrim);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }
  .dlg {
    display: flex;
    flex-direction: column;
    background: var(--bg-primary);
    color: var(--text-primary);
    border: 1px solid var(--border);
    border-radius: 0;
    box-shadow: var(--shadow-dialog);
    font-size: 13px;
    overflow: hidden;
  }
  .dlg-head {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 14px 16px 10px;
    border-bottom: 1px solid var(--border);
  }
  .dlg-titles { flex: 1; min-width: 0; }
  .dlg-title { margin: 0; font-size: 15px; font-weight: 600; }
  .dlg-sub { margin: 3px 0 0; font-size: 12px; color: var(--text-secondary); }
  .dlg-x {
    border: none;
    background: none;
    color: var(--text-secondary);
    font-size: 15px;
    line-height: 1;
    padding: 2px 4px;
    cursor: pointer;
    border-radius: var(--radius);
  }
  .dlg-x:hover:not(:disabled) { background: var(--bg-tertiary); color: var(--text-primary); }
  .dlg-x:disabled { opacity: 0.4; cursor: default; }
  .dlg-body { flex: 1; min-height: 0; overflow: auto; padding: 12px 16px; }
  .dlg-foot {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
    padding: 10px 16px;
    border-top: 1px solid var(--border);
  }
  /* Shared button look for footers (opt in with these classes). */
  .dlg :global(.dlg-btn) {
    padding: 6px 14px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--bg-tertiary);
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .dlg :global(.dlg-btn:disabled) { opacity: 0.5; cursor: default; }
  .dlg :global(.dlg-btn.primary) { background: var(--accent); border-color: var(--accent); color: var(--paper); }
  .dlg :global(.dlg-btn.danger) { background: var(--destructive); border-color: var(--destructive); color: var(--paper); }
  .dlg :global(.dlg-btn.danger:hover:not(:disabled)) { background: var(--destructive-hover); border-color: var(--destructive-hover); }
  .dlg :global(.dlg-foot-note) { margin-right: auto; font-size: 12px; color: var(--text-secondary); }
</style>
