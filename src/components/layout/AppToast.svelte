<!--
  AppToast.svelte: the shared status toast (v3.31.0, stores/toast.js). Mounted once in App, so it shows
  in every destination. It pauses while hovered, offers the toast's action buttons and Undo, and takes
  Ctrl Z for that Undo while it shows (standing down while typing, mid-IME, under a modal, or when the
  key was already handled). Since v4.0.0 (V4-15) it is the only toast: task changes (was TaskToast) and
  Claude's edits (was McpEditToast) show here too.
-->
<script>
  import { onDestroy } from 'svelte';
  import { toast, dismissToast, undoToast } from '$stores/toast.js';
  import { isTypingTarget, modalOpen } from '$lib/left-panel.js';

  let timer = null;
  let hovered = false;
  let shownId = null;

  $: schedule($toast, hovered);

  function schedule(t, hover) {
    clearTimeout(timer);
    if (!t) return;
    if (t.id !== shownId) shownId = t.id;
    if (hover || !(t.ms > 0)) return;
    const id = t.id;
    timer = setTimeout(() => dismissToast(id), t.ms);
  }

  function onKey(e) {
    if (!$toast || !$toast.undo || e.defaultPrevented || e.isComposing) return;
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
    if (isTypingTarget(e.target) || modalOpen()) return;
    e.preventDefault();
    undoToast();
  }

  async function run(a) {
    dismissToast($toast?.id);
    await a.run();
  }

  onDestroy(() => clearTimeout(timer));
</script>

<svelte:window on:keydown={onKey} />

{#if $toast}
  <div class="app-toast {$toast.kind}" role="status" on:mouseenter={() => (hovered = true)} on:mouseleave={() => (hovered = false)}>
    <span class="txt">{$toast.text}</span>
    {#each $toast.actions as a}
      <button type="button" on:click={() => run(a)}>{a.label}</button>
    {/each}
    {#if $toast.undo}
      <button type="button" on:click={undoToast} title="Undo (Ctrl Z)">Undo</button>
      <kbd class="hint" aria-hidden="true">Ctrl Z</kbd>
    {/if}
    <button type="button" class="x" on:click={() => dismissToast()} aria-label="Dismiss">✕</button>
  </div>
{/if}

<style>
  .app-toast {
    position: fixed;
    left: 50%;
    bottom: 20px;
    transform: translateX(-50%);
    /* Above every dialog and prompt (Edit transcript 9999, line prompts 10050), below ConfirmHost (10100),
       so a toast's Undo is seen while a dialog is open (v4.0.0 review fix). */
    z-index: 10090;
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 8px 12px 8px 14px;
    border-radius: var(--radius);
    background: var(--text);
    color: var(--paper);
    font-size: 12.5px;
    box-shadow: var(--shadow-menu);
    max-width: min(640px, calc(100vw - 32px));
  }
  .app-toast.warning { border-left: 3px solid var(--attention); }
  .app-toast.error { border-left: 3px solid var(--error); }
  .app-toast.success { border-left: 3px solid var(--success); }
  .txt { line-height: 1.35; }
  button {
    padding: 0;
    border: none;
    background: none;
    color: var(--select);
    text-decoration: underline;
    text-underline-offset: 2px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  button:hover { color: var(--paper); }
  .x { font-weight: 400; color: var(--rule); text-decoration: none; }
  .hint {
    margin-left: -6px;
    padding: 0 4px;
    border: 1px solid var(--bar);
    border-radius: 3px;
    font-size: 12px;
    font-family: inherit;
    color: var(--rule);
    white-space: nowrap;
  }
</style>
