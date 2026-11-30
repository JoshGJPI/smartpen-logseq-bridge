<!--
  FolderPathField.svelte: a folder path box that edits a draft, never the live folder (v3.31.0, V4-01).
  Enter or Use dispatches `use` with the typed path; Escape puts the live path back. The parent
  verifies and applies (lib/folder-draft.js), so a half-typed path is never the live folder.
  v4.0.0: `pending` (bind it) is true while the box holds a path not applied, so the Settings modal can
  ask before closing; `result` is the last Use / Verify / Browse outcome, shown as a line under the box
  (lib/settings-results.js folderResultLine, V4-15).
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { folderDraftState } from '$lib/folder-draft.js';

  export let id;
  export let label;
  export let placeholder = '';
  /** The live (applied) folder. */
  export let live = '';
  export let busy = false;
  /** Out: the box holds a path that isn't the live one (or is blank). */
  export let pending = false;
  /** `{ ok, text }` or null: the last check's result line. */
  export let result = null;

  const dispatch = createEventDispatcher();

  let draft = live;
  let lastLive = live;
  // The live folder changed elsewhere (Browse…, another window): follow it unless the user is mid-edit.
  $: if (live !== lastLive) {
    if (folderDraftState(draft, lastLive) === 'same') draft = live;
    lastLive = live;
  }

  $: state = folderDraftState(draft, live);
  $: pending = state !== 'same';

  function use() {
    if (busy || state === 'empty') return;
    dispatch('use', draft);
  }

  function onKeydown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      use();
    } else if (e.key === 'Escape' && state !== 'same') {
      e.preventDefault();
      e.stopPropagation();
      draft = live;
    }
  }
</script>

<div class="input-group">
  <label for={id}>{label}</label>
  <div class="row">
    <input type="text" {id} bind:value={draft} {placeholder} on:keydown={onKeydown} />
    <button class="btn btn-secondary use" on:click={use} disabled={busy || state === 'empty' || !draft}
      title={state === 'same' ? 'Check the folder again' : 'Use this folder'}>
      {busy ? 'Checking…' : state === 'same' ? 'Verify' : 'Use'}
    </button>
  </div>
  {#if result && !busy}
    <p class="result" class:bad={!result.ok} role="status">{result.text}</p>
  {/if}
  {#if state === 'pending'}
    <p class="pending">Not applied yet: press Enter or Use. Escape puts back the folder in use.</p>
  {:else if state === 'empty'}
    <p class="pending">A blank folder isn't applied. Escape puts back the folder in use.</p>
  {/if}
</div>

<style>
  .row {
    display: flex;
    gap: 6px;
  }
  .row input {
    flex: 1;
    min-width: 0;
  }
  .use {
    flex-shrink: 0;
  }
  .result {
    margin: 4px 0 0;
    font-size: 0.78rem;
    color: var(--success, #4ade80);
    overflow-wrap: anywhere;
  }
  .result.bad { color: var(--error, #ef4444); }
  .pending {
    margin: 4px 0 0;
    font-size: 0.75rem;
    color: var(--warning, #f59e0b);
  }
</style>
