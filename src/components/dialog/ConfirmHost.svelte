<!--
  ConfirmHost.svelte: the one in-app confirm (v3.31.0, V4-02; stores/confirm.js). Mounted once in App.
  The cancel answer (Keep editing) has focus, so Enter never destroys work; Escape and the backdrop
  also keep. Above every other dialog, and it takes Escape before them.
-->
<script>
  import { onMount, tick } from 'svelte';
  import { confirmRequest, answerConfirm, registerConfirmHost } from '$stores/confirm.js';

  let keepBtn;

  onMount(() => registerConfirmHost());

  $: if ($confirmRequest) focusKeep();
  async function focusKeep() {
    await tick();
    keepBtn?.focus();
  }

  function onKey(e) {
    if (!$confirmRequest || e.key !== 'Escape') return;
    e.preventDefault();
    // Mounted with App, so this listener runs before any dialog's: the dialog behind keeps its edits.
    e.stopImmediatePropagation();
    answerConfirm(false);
  }
</script>

<svelte:window on:keydown|capture={onKey} />

{#if $confirmRequest}
  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
  <div class="cf-backdrop" on:click|self={() => answerConfirm(false)}>
    <div class="cf" role="alertdialog" aria-modal="true" aria-labelledby="cf-title" aria-describedby="cf-msg">
      {#if $confirmRequest.title}<p class="cf-title" id="cf-title">{$confirmRequest.title}</p>{/if}
      <p class="cf-msg" id="cf-msg">{$confirmRequest.message}</p>
      <div class="cf-actions">
        <button class="cf-btn" bind:this={keepBtn} on:click={() => answerConfirm(false)}>
          {$confirmRequest.cancelLabel}
        </button>
        <button class="cf-btn" class:danger={$confirmRequest.destructive} on:click={() => answerConfirm(true)}>
          {$confirmRequest.confirmLabel}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .cf-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10100;
  }
  .cf {
    width: min(420px, 92vw);
    background: var(--bg-primary, #fff);
    color: var(--text-primary, #222);
    border: 1px solid var(--border, #ddd);
    border-radius: 10px;
    padding: 16px 18px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
    font-size: 13px;
  }
  .cf-title { margin: 0 0 6px; font-weight: 600; font-size: 14px; }
  .cf-msg { margin: 0 0 14px; color: var(--text-secondary, #666); white-space: pre-line; word-break: break-word; }
  .cf-actions { display: flex; justify-content: flex-end; gap: 8px; }
  .cf-btn {
    padding: 6px 14px;
    border-radius: 6px;
    border: 1px solid var(--border, #ddd);
    background: var(--bg-tertiary, #fff);
    color: inherit;
    cursor: pointer;
    font: inherit;
  }
  .cf-btn:focus-visible { outline: 2px solid var(--accent, #4a7cf7); outline-offset: 1px; }
  .cf-btn.danger { background: #c0392b; border-color: #c0392b; color: #fff; }
</style>
