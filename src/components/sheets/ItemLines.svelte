<!--
  ItemLines.svelte: how the lines of the selected items are drawn: pressure, style, weight, and what enlarging does. A choice
  goes to all of them that may be changed; where they differ none is marked. Never written to the page.
-->
<script>
  import { get } from 'svelte/store';
  import { sheet, editSheet, endSheetMerge } from '$stores/sheets.js';
  import { sketchProfile } from '$stores/sketch.js';
  import { canEditItem, setInkAll, MIN_WEIGHT, MAX_WEIGHT } from '$lib/sheets/edits.js';
  import { LINE_STYLES, GROW } from '$lib/sheets/ink.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';

  /** As in placedItems, at least one; typed words left out. */
  export let list;

  $: free = list.filter((p) => canEditItem($sheet, p.item));
  $: off = !free.length;
  $: shown = off ? list : free;
  $: looks = shown.map((p) => p.item.ink);
  /** What they all have, or null. */
  const common = (all, key) => (all.every((l) => l[key] === all[0][key]) ? all[0][key] : null);
  $: pressure = common(looks, 'pressure');
  $: style = common(looks, 'style');
  $: grow = common(looks, 'grow');
  $: weights = looks.map((l) => Math.round(l.weight * 100));
  $: [least, most] = [Math.min(...weights), Math.max(...weights)];
  // Between them: a slider says nothing when put where it already is, so neither end could be chosen for all.
  $: thumb = (least + most) / 2;

  const idsOf = (some) => new Set(some.map((p) => p.item.id));
  const set = (patch, { of = free, merge } = {}) => editSheet((s) => setInkAll(s, idsOf(of), patch, get(sketchProfile)), { merge });

  // Items whose lines come out even though thick and thin is asked for, and why.
  $: flat = shown.filter((p) => p.ink && p.item.ink.pressure !== 'off' && !p.ink.pressed);
  $: unmarked = shown.filter((p) => p.ink?.pressed && p.item.ink.pressure === 'marked' && !p.ink.marked);
  $: many = shown.length > 1;
  /** Of several: how many have none of `what`. */
  const lacking = (n, all, what) => (n === all ? `None of them has ${what}, so their lines are even.`
    : `${n} of ${all} ${n === 1 ? 'has' : 'have'} no ${what}, so ${n === 1 ? 'its' : 'their'} lines are even.`);
</script>

<h4>Lines{many ? ` of ${shown.length} items` : ''}</h4>
<Segmented label="Pressure" value={pressure} onChange={(v) => set({ pressure: v })} items={[
  { id: 'marked', label: 'As marked', title: 'Only ink marked as Pressure ink gets thick and thin lines', disabled: off },
  { id: 'all', label: 'All ink', title: 'Every stroke with recorded pressure. Marks nothing on the page', disabled: off },
  { id: 'off', label: 'Even', title: 'One line width', disabled: off }]} />
{#if unmarked.length}
  <p class="hint">{many ? lacking(unmarked.length, shown.length, 'ink marked as Pressure ink') : 'No ink on this page is marked as Pressure ink, so its lines are even.'}
    {#if !off}<TextButton tone="link" title={many ? 'Only where none is marked' : ''} on:click={() => set({ pressure: 'all' }, { of: unmarked })}>Use all ink</TextButton>{/if}</p>
{/if}
{#if flat.length}
  <p class="hint">{many ? lacking(flat.length, shown.length, 'recorded pressure') : 'No pressure was recorded on this page, so its lines are even.'}</p>
{/if}

<label class="wide style">Thick and thin
  <select value={style ?? ''} disabled={off || pressure === 'off'} on:change={(e) => set({ style: e.currentTarget.value })}>
    {#if style === null}<option value="" disabled>Different styles</option>{/if}
    {#each LINE_STYLES as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
    <option value="own">My Pressure ink settings</option>
  </select>
</label>
{#if style === 'own' && pressure !== 'off'}
  <p class="hint copy">A copy, so changing the app’s settings later doesn’t change this sheet.
    {#if !off}<TextButton tone="link" on:click={() => set({ style: 'own' })}>Copy again</TextButton>{/if}</p>
{/if}

<label class="wide">Weight: {least === most ? '' : `${least}% to `}{most}%
  <input type="range" min={MIN_WEIGHT * 100} max={MAX_WEIGHT * 100} step="5" value={thumb} disabled={off}
    on:input={(e) => set({ weight: Number(e.currentTarget.value) / 100 }, { merge: `weight:${[...idsOf(free)]}` })} on:change={endSheetMerge} />
</label>

<span class="lab">Enlarging</span>
<Segmented tight label="Enlarging" value={Object.keys(GROW).find((k) => GROW[k] === grow) ?? null} onChange={(k) => set({ grow: GROW[k] })} items={[
  { id: 'thickens', label: 'Thickens', title: 'Lines get thicker as much as the drawing grows, like a photographic enlargement', disabled: off },
  { id: 'between', label: 'In between', title: 'Lines get thicker, but less than the drawing grows', disabled: off },
  { id: 'keeps', label: 'Keeps width', title: `Ordinary lines print ${$sheet.lineWidthMm} mm wide at 100% weight`, disabled: off }]} />

<style>
  .style { margin-top: 12px; }
  .copy { margin: -6px 0 12px; }
  .lab { display: block; margin-bottom: 2px; color: var(--text-soft); }
  input { accent-color: var(--link); }
</style>
