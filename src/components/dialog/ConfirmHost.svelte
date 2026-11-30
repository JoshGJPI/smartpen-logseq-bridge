<!--
  ConfirmHost.svelte: the one in-app confirm (v3.31.0, V4-02; stores/confirm.js). Mounted once in App.
  The cancel answer (Keep editing) has focus, so Enter never destroys work; Escape and the backdrop
  also keep. Above every other dialog; it takes every key before them while open and keeps focus on
  its buttons.
-->
<script>
  import { onMount, tick } from 'svelte';
  import { confirmRequest, answerConfirm, registerConfirmHost } from '$stores/confirm.js';
  import { confirmKeyAction } from '$lib/confirm-keys.js';

  let keepBtn;

  onMount(() => registerConfirmHost());

  $: if ($confirmRequest) focusKeep();
  async function focusKeep() {
    await tick();
    keepBtn?.focus();
  }

  let box;

  // Mounted with App, so this listener runs before any dialog's. While a question is open no key
  // reaches the dialog behind it (lib/confirm-keys.js): Tab stays on the two buttons, Enter / Space
  // press the focused one, Escape keeps, the rest is swallowed.
  function onKey(e) {
    if (!$confirmRequest) return;
    const buttons = box ? [...box.querySelectorAll('button')] : [];
    const action = confirmKeyAction(e.key, { onButton: buttons.includes(document.activeElement) });
    e.stopImmediatePropagation();
    if (action === 'press') return;   // the button's own click; nothing else hears it
    e.preventDefault();
    if (action === 'keep') answerConfirm(false);
    else if (action === 'tab' && buttons.length) {
      const i = buttons.indexOf(document.activeElement);
      const next = i < 0 ? 0 : (i + (e.shiftKey ? buttons.length - 1 : 1)) % buttons.length;
      buttons[next].focus();
    }
  }
  // keyup / keypress too, so a handler behind that listens to those hears nothing either.
  function swallow(e) {
    if ($confirmRequest) e.stopImmediatePropagation();
  }
</script>

<svelte:window on:keydown|capture={onKey} on:keyup|capture={swallow} on:keypress|capture={swallow} />

{#if $confirmRequest}
  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
  <div class="cf-backdrop" on:click|self={() => answerConfirm(false)}>
    <div class="cf" bind:this={box} role="alertdialog" aria-modal="true" aria-labelledby="cf-title" aria-describedby="cf-msg">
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
  .cf-btn.danger { background: var(--destructive); border-color: var(--destructive); color: #fff; }
  .cf-btn.danger:hover { background: var(--destructive-hover); border-color: var(--destructive-hover); }
</style>
