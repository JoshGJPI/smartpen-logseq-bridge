<!-- ItemArrange.svelte: line the selected items up (one alone: inside the margins), space them evenly, and their place in the stack. -->
<script>
  import { sheet, selectedItems } from '$stores/sheets.js';
  import { selectedMovable } from '$stores/sheet-move.js';
  import { alignSelected, spreadSelected, restackSelected } from '$stores/sheet-actions.js';
  import Icon from '../ui/Icon.svelte';
  import TextButton from '../ui/TextButton.svelte';

  const ALIGN = [['left', 'Align left'], ['center', 'Align centers'], ['right', 'Align right'], ['top', 'Align top'], ['middle', 'Align middles'], ['bottom', 'Align bottom']];
  $: many = $selectedItems.size > 1;
  $: off = !$selectedMovable.length;
  $: few = off || $selectedItems.size < 3;
</script>

<h4>Arrange</h4>
<div class="icons" role="group" aria-label="Align">
  {#each ALIGN as [how, label]}
    {@const title = many ? label : `${label} in the margins`}
    <button type="button" {title} aria-label={title} disabled={off} on:click={() => alignSelected(how)}><Icon name="align-{how}" /></button>
  {/each}
</div>
{#if many}
  <div class="words">
    <TextButton tone="link" disabled={few} title="The same gap between three or more, side by side" on:click={() => spreadSelected('x')}>Space evenly across</TextButton>
    <TextButton tone="link" disabled={few} title="The same gap between three or more, one below the other" on:click={() => spreadSelected('y')}>Space evenly down</TextButton>
  </div>
{/if}
{#if $sheet.items.length > 1}
  <div class="words">
    <TextButton tone="link" disabled={off} title="Above the next item it overlaps (Ctrl ])" on:click={() => restackSelected('forward')}>Bring forward</TextButton>
    <TextButton tone="link" disabled={off} title="Below the next item it overlaps (Ctrl [)" on:click={() => restackSelected('back')}>Send back</TextButton>
    <TextButton tone="link" disabled={off} title="Above everything (Ctrl Shift ])" on:click={() => restackSelected('front')}>To front</TextButton>
    <TextButton tone="link" disabled={off} title="Below everything (Ctrl Shift [)" on:click={() => restackSelected('bottom')}>To back</TextButton>
  </div>
{/if}

<style>
  .icons { display: flex; gap: 2px; margin-left: -6px; }
  button { display: inline-flex; padding: 6px; border: none; border-radius: var(--radius); background: none; color: var(--text); cursor: pointer; }
  button:hover:not(:disabled) { background: var(--hover); }
  button:disabled { opacity: 0.5; cursor: default; }
  .words { display: flex; flex-wrap: wrap; gap: 2px 8px; margin: 4px 0 0 -6px; }
</style>
