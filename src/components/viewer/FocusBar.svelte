<!--
  FocusBar.svelte — focus mode's one 48 px bar: Leave focus, the notebook and the pages shown, Go to page (G), then what
  can be shown beside the pages: Pages P · Transcript T · Details I · One page 1. Fit shows only while a page is zoomed
  by hand (+ − and the wheel zoom). BookViewer does the work.
-->
<script>
  import { FOCUS_PARTS } from '$lib/viewer/focus-mode.js';
  import GoToPage from './GoToPage.svelte';
  import TextButton from '../ui/TextButton.svelte';

  export let parts = {};
  /** The notebook's name, or what Tag order reads through. */
  export let name = '';
  /** { names: 'P41 · P42', where: '41–42 of 44' } */
  export let place = null;
  export let zoomed = false;
  export let onLeave = () => {};
  /** (part id) => void */
  export let onToggle = () => {};
  /** (text) => boolean */
  export let onGoTo = () => true;
  export let onFit = () => {};
</script>

<header class="fb">
  <TextButton title="Back to the Library reader (Esc or F)" on:click={() => onLeave()}>Leave focus <kbd>Esc</kbd></TextButton>
  <span class="fb-name" title={name}>{name}</span>
  {#if place}
    <span class="fb-pages">{place.names}</span>
    <span class="fb-where">{place.where}</span>
  {/if}
  <GoToPage {onGoTo} compact />
  <span class="fb-end" role="group" aria-label="Show beside the pages">
    {#if zoomed}<TextButton tone="link" title="Fit each page to its sheet (0)" on:click={() => onFit()}>Fit <kbd>0</kbd></TextButton>{/if}
    {#each FOCUS_PARTS as p (p.id)}
      <TextButton pressed={!!parts[p.id]} title="{p.title} ({p.key})" on:click={() => onToggle(p.id)}>{p.label} <kbd>{p.key}</kbd></TextButton>
    {/each}
  </span>
</header>

<style>
  .fb {
    flex: none; height: 48px; display: flex; align-items: center; gap: 16px; padding: 0 14px 0 18px; min-width: 0;
    background: var(--page); border-bottom: 1px solid var(--rule); white-space: nowrap;
  }
  .fb-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; font-family: var(--font-head); font-size: 18px; font-weight: 600; }
  .fb-pages { word-spacing: -0.3em; font-family: var(--font-mono); font-size: 14px; }
  .fb-where { margin-left: -6px; font-size: 13px; color: var(--text-soft); }
  .fb-end { margin-left: auto; display: flex; gap: 4px; }
  .fb :global(.text-button) { padding: 6px 10px; }
  kbd { font-size: 12px; font-weight: 400; color: var(--text-soft); }
</style>
