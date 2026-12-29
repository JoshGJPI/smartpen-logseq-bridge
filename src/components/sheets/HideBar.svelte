<!-- HideBar.svelte: over the sheet while strokes are being hidden: the tools, what the last loop came to, and the ways back. -->
<script>
  import { onMount } from 'svelte';
  import { hidingPlaced, hideTool, hideNote, setHideTool, stopHiding, hideWritten, writtenShowing, showAllStrokes } from '$stores/sheet-hide.js';
  import { hiddenStrokes, hasRule } from '$lib/sheets/hide.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import SolidButton from '../ui/SolidButton.svelte';

  const TOOLS = [
    { id: 'hide', label: 'Hide', title: 'Hide strokes (H)' },
    { id: 'show', label: 'Bring back', title: 'Bring hidden strokes back (B)' },
    { id: 'only', label: 'Keep only', title: 'Keep what a loop holds, hide the rest (K)' }
  ];
  $: hidden = $hidingPlaced ? hiddenStrokes($hidingPlaced.ink, $hidingPlaced.item).length : 0;
  $: written = $hidingPlaced ? writtenShowing($hidingPlaced) : 0;
  $: hint = $hideTool === 'hide' ? 'Draw a loop around strokes, or click one'
    : $hideTool === 'only' ? 'Draw a loop around what to keep'
      : hidden ? 'Draw a loop around pink strokes, or click one' : 'Nothing is hidden';

  let el;
  onMount(() => el.focus({ preventScroll: true })); // the keyboard goes where the tools are
</script>

<!-- A press on the bar is not one on the sheet, and leaves the keyboard alone, so Space still moves the paper. -->
<div class="hide-bar" role="toolbar" aria-label="Hide strokes" tabindex="-1" bind:this={el}
  on:pointerdown|stopPropagation on:mousedown|preventDefault>
  <Segmented label="Tool" value={$hideTool} onChange={setHideTool} items={TOOLS} />
  <span class="hint" class:note={$hideNote} role="status">{$hideNote || hint}</span>
  {#if written}
    <TextButton tone="link" title="Hide the ink linked to this page’s transcript" on:click={hideWritten}>Hide written lines ({written.toLocaleString()})</TextButton>
  {/if}
  <span class="count">{hidden.toLocaleString()} hidden</span>
  <TextButton disabled={!$hidingPlaced || !hasRule($hidingPlaced.item)} title="Bring every hidden stroke back"
    on:click={() => showAllStrokes($hidingPlaced.item.id)}>Show all</TextButton>
  <SolidButton small title="Done (Esc)" on:click={stopHiding}>Done</SolidButton>
</div>

<style>
  .hide-bar {
    position: absolute; top: 10px; left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; align-items: center;
    gap: 4px 10px; width: max-content; max-width: calc(100% - 20px); padding: 6px 10px; border: 1px solid var(--link);
    border-radius: var(--radius); background: var(--paper); box-shadow: var(--shadow-menu); font-size: 13.5px; cursor: default;
  }
  .hide-bar:focus { outline: none; }
  .hint { min-width: 270px; color: var(--text-soft); }
  .hint.note { color: var(--attention); }
  .count { font-variant-numeric: tabular-nums; white-space: nowrap; }
</style>
