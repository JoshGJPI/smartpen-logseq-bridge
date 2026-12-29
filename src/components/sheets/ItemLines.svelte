<!-- ItemLines.svelte: how the selected item's lines are drawn: pressure, style, weight, and what enlarging does. Never written to the page. -->
<script>
  import { get } from 'svelte/store';
  import { sheet, editSheet, endSheetMerge } from '$stores/sheets.js';
  import { sketchProfile } from '$stores/sketch.js';
  import { canEditItem, setInk, MIN_WEIGHT, MAX_WEIGHT } from '$lib/sheets/edits.js';
  import { LINE_STYLES } from '$lib/sheets/ink.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';

  export let placed;

  $: ({ item, ink } = placed);
  $: look = item.ink;
  $: off = !canEditItem($sheet, item);
  const set = (patch, merge) => editSheet((s) => setInk(s, item.id, patch, get(sketchProfile)), { merge });
</script>

<h4>Lines</h4>
<Segmented label="Pressure" value={look.pressure} onChange={(pressure) => set({ pressure })} items={[
  { id: 'marked', label: 'As marked', title: 'Only ink marked as Pressure ink gets thick and thin lines', disabled: off },
  { id: 'all', label: 'All ink', title: 'Every stroke with recorded pressure. Marks nothing on the page', disabled: off },
  { id: 'off', label: 'Even', title: 'One line width', disabled: off }]} />
{#if ink && look.pressure !== 'off' && !ink.pressed}
  <p class="hint">No pressure was recorded on this page, so its lines are even.</p>
{:else if ink && look.pressure === 'marked' && !ink.marked}
  <p class="hint">No ink on this page is marked as Pressure ink, so its lines are even.
    {#if !off}<TextButton tone="link" on:click={() => set({ pressure: 'all' })}>Use all ink</TextButton>{/if}</p>
{/if}

<label class="wide style">Thick and thin
  <select value={look.style} disabled={off || look.pressure === 'off'} on:change={(e) => set({ style: e.currentTarget.value })}>
    {#each LINE_STYLES as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
    <option value="own">My Pressure ink settings</option>
  </select>
</label>
{#if look.style === 'own' && look.pressure !== 'off'}
  <p class="hint copy">A copy, so changing the app’s settings later doesn’t change this sheet.
    {#if !off}<TextButton tone="link" on:click={() => set({ style: 'own' })}>Copy again</TextButton>{/if}</p>
{/if}

<label class="wide">Weight: {Math.round(look.weight * 100)}%
  <input type="range" min={MIN_WEIGHT * 100} max={MAX_WEIGHT * 100} step="5" value={look.weight * 100} disabled={off}
    on:input={(e) => set({ weight: Number(e.currentTarget.value) / 100 }, `weight:${item.id}`)} on:change={endSheetMerge} />
</label>

<span class="lab">Enlarging</span>
<Segmented label="Enlarging" value={look.grow ? 'grow' : 'keep'} onChange={(v) => set({ grow: v === 'grow' })} items={[
  { id: 'grow', label: 'Thickens lines', title: 'Like a photographic enlargement', disabled: off },
  { id: 'keep', label: 'Keeps line width', title: `Ordinary lines print ${$sheet.lineWidthMm} mm wide at 100% weight`, disabled: off }]} />

<style>
  .style { margin-top: 12px; }
  .copy { margin: -6px 0 12px; }
  .lab { display: block; margin-bottom: 2px; color: var(--text-soft); }
  input { accent-color: var(--link); }
</style>
