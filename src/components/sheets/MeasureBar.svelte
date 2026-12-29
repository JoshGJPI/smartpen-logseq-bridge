<!-- MeasureBar.svelte: over the sheet while two points are picked: what to do next, the distance, and for a known length the box to type it in. -->
<script>
  import { onMount } from 'svelte';
  import { measuring, points, stopMeasuring, setKnownLength, scaleItem, dropPoints } from '$stores/sheet-measure.js';
  import { distanceText } from '$lib/sheets/measure.js';
  import SolidButton from '../ui/SolidButton.svelte';

  $: known = $measuring?.kind === 'known';
  $: ({ a, b } = $points);
  $: said = a && b && !known ? distanceText(a, b, scaleItem(a, b)) : null;
  $: hint = !a ? (known ? 'Click one end of a length you know, such as a dimension line' : 'Click two points. The nearest ink is taken')
    : !b ? 'Click the other end' : '';

  let text = '';
  let why = '';
  $: if (!b) why = '';
  function set() {
    why = setKnownLength(text);
  }
  function onKey(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    dropPoints();
    el?.focus({ preventScroll: true });
  }

  let el;
  onMount(() => el.focus({ preventScroll: true })); // the keyboard goes where the tool is
  const start = (input) => { input.select(); };
</script>

<div class="measure-bar" role="toolbar" aria-label={known ? 'Mark a known length' : 'Measure'} tabindex="-1" bind:this={el} on:pointerdown|stopPropagation>
  {#if hint}
    <span class="hint" role="status">{hint}</span>
  {:else if known}
    <form on:submit|preventDefault={set}>
      <label>That length is <input type="text" bind:value={text} use:start placeholder={'12\'-6"'} autocomplete="off" spellcheck="false" aria-invalid={!!why} on:keydown={onKey} on:input={() => { why = ''; }} /></label>
      <SolidButton small type="submit">Set</SolidButton>
      {#if why}<span class="bad" role="alert">{why}</span>{/if}
    </form>
  {:else if said}
    <span class="said" role="status"><b>{said.length}</b><span>Across {said.across}</span><span>Down {said.down}</span></span>
  {/if}
  <SolidButton small kind="outline" title="{known ? 'Cancel' : 'Done'} (Esc)" on:click={stopMeasuring}>{known ? 'Cancel' : 'Done'}</SolidButton>
</div>

<style>
  .measure-bar {
    position: absolute; top: 10px; left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; align-items: center;
    gap: 4px 14px; width: max-content; max-width: calc(100% - 20px); padding: 6px 10px 6px 14px; border: 1px solid var(--link);
    border-radius: var(--radius); background: var(--paper); box-shadow: var(--shadow-menu); font-size: 13.5px; cursor: default; user-select: text;
  }
  .measure-bar:focus { outline: none; }
  .hint { color: var(--text-soft); }
  form, label, .said { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
  .said { gap: 4px 16px; font-variant-numeric: tabular-nums; }
  .said span { color: var(--text-soft); }
  input { width: 90px; padding: 4px 7px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text); font: inherit; }
  .bad { color: var(--error); }
</style>
