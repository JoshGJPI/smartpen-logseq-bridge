<!--
  DeleteLinesPrompt.svelte - what Delete asks before deleting transcript lines
  (v3.20.0, lib/delete-lines.js deletePrompt): for a line with children,
  Delete line (its children move up a level) or Delete block (they go too); for
  task lines, a confirm naming the tasks, since their state goes with them.
  Used by the Edit Transcription dialog and Library Edit. Owns no state.
-->
<script>
  import { onMount } from 'svelte';
  import { taskConfirmText, sketchConfirmText } from '$lib/delete-lines.js';

  /** deletePrompt()'s result */
  export let prompt;
  /** (block: boolean) => void */
  export let onChoose = () => {};
  export let onCancel = () => {};

  let firstBtn;
  onMount(() => firstBtn?.focus());

  $: lineAsk = taskConfirmText(prompt.lineTasks);
  $: blockAsk = taskConfirmText(prompt.blockTasks);
  // Sketch lines (v3.24.0): their strokes are unlinked, never deleted.
  $: lineSketch = sketchConfirmText(prompt.lineSketches);
  $: blockSketch = sketchConfirmText(prompt.blockSketches);
  const inkNote = (n) => (n === 1 ? 'Its strokes stay on the page, unlinked.' : 'Their strokes stay on the page, unlinked.');
  const stateNote = (n) => (n === 1 ? 'Its state goes with it.' : 'Their state goes with them.');
  $: label = prompt.text.length > 70 ? prompt.text.slice(0, 67) + '…' : prompt.text;

  // Ahead of the dialog / reader behind it: Escape cancels here only.
  function onKey(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    onCancel();
  }
</script>

<svelte:window on:keydown|capture={onKey} />

<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
<div class="dlp-backdrop" on:click|self={onCancel}>
  <div class="dlp" role="alertdialog" aria-modal="true" aria-label="Delete lines">
    {#if prompt.askBlock}
      <p class="dlp-title">Delete “{label}”?</p>
      <p class="dlp-sub">It has {prompt.childCount} {prompt.childCount === 1 ? 'line' : 'lines'} under it.</p>
      <button class="dlp-choice" bind:this={firstBtn} on:click={() => onChoose(false)}>
        <strong>Delete line</strong>
        <span>Its {prompt.childCount === 1 ? 'line moves' : 'lines move'} up one level.</span>
        {#if lineAsk}<span class="dlp-task">{lineAsk.replace(/\?$/, '.')} {stateNote(prompt.lineTasks.length)}</span>{/if}
        {#if lineSketch}<span class="dlp-task">{lineSketch.replace(/\?$/, '.')} {inkNote((prompt.lineSketches || []).length)}</span>{/if}
      </button>
      <button class="dlp-choice" on:click={() => onChoose(true)}>
        <strong>Delete block</strong>
        <span>The line and the {prompt.childCount} under it go.</span>
        {#if blockAsk}<span class="dlp-task">{blockAsk.replace(/\?$/, '.')} {stateNote(prompt.blockTasks.length)}</span>{/if}
        {#if blockSketch}<span class="dlp-task">{blockSketch.replace(/\?$/, '.')} {inkNote((prompt.blockSketches || []).length)}</span>{/if}
      </button>
      <div class="dlp-actions"><button class="dlp-btn" on:click={onCancel}>Cancel</button></div>
    {:else}
      <p class="dlp-title">{lineAsk || lineSketch}</p>
      <p class="dlp-sub">{#if lineAsk}{stateNote(prompt.lineTasks.length)}{/if}{#if lineAsk && lineSketch} {lineSketch}{/if}{#if lineSketch} {inkNote((prompt.lineSketches || []).length)}{/if}</p>
      <div class="dlp-actions">
        <button class="dlp-btn" on:click={onCancel}>Cancel</button>
        <button class="dlp-btn danger" bind:this={firstBtn} on:click={() => onChoose(false)}>Delete</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .dlp-backdrop {
    position: fixed;
    inset: 0;
    background: var(--scrim);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10050;
  }
  .dlp {
    width: min(420px, 92vw);
    background: var(--bg-primary);
    color: var(--text-primary);
    border: 1px solid var(--border);
    border-radius: 0;
    padding: 16px 18px;
    box-shadow: var(--shadow-dialog);
    font-size: 13px;
  }
  .dlp-title { margin: 0 0 4px; font-weight: 600; font-size: 14px; word-break: break-word; }
  .dlp-sub { margin: 0 0 12px; color: var(--text-secondary); }
  .dlp-choice {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 100%;
    text-align: left;
    margin-bottom: 8px;
    padding: 8px 10px;
    background: var(--bg-secondary);
    color: inherit;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    cursor: pointer;
    font: inherit;
  }
  .dlp-choice:hover, .dlp-choice:focus-visible { border-color: var(--accent); }
  .dlp-choice span { color: var(--text-secondary); font-size: 12px; }
  .dlp-choice .dlp-task { color: var(--attention); }
  .dlp-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
  .dlp-btn {
    padding: 6px 14px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--bg-tertiary);
    color: inherit;
    cursor: pointer;
    font: inherit;
  }
  .dlp-btn.danger { background: var(--destructive); border-color: var(--destructive); color: var(--paper); }
  .dlp-btn.danger:hover { background: var(--destructive-hover); border-color: var(--destructive-hover); }
</style>
