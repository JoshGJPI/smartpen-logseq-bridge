<!-- ItemProps.svelte: the selected item's title, place, size and crop. A locked item, and a frozen sheet, take no change. -->
<script>
  import { sheet, editSheet } from '$stores/sheets.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { sourceText } from '$lib/sheets/source.js';
  import { canEditItem, editItem, setLocked, setTitle, setCrop } from '$lib/sheets/edits.js';
  import { moveTo, rescale, resizeTo, centerIn, fitTo, isInside } from '$lib/sheets/layout.js';
  import { drawArea, hasBorder } from '$lib/sheets/sizes.js';
  import { pageLabel } from '../../utils/formatting.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import InchField from './InchField.svelte';
  import ItemScale from './ItemScale.svelte';

  /** One of stores/sheet-ink.js placedItems. */
  export let placed;

  $: ({ item, geo, box } = placed);
  $: off = !canEditItem($sheet, item);
  $: area = drawArea($sheet);
  // With room below for the title under it.
  $: room = { ...area, y1: area.y1 - (box.under || 0) };
  $: from = sourceText(item.source, pageLabel(item.source.book, item.source.page, $bookAliases));
  const edit = (fn) => editSheet((s) => editItem(s, item.id, fn));
</script>

<h3>{item.title || from}</h3>
{#if item.locked && !$sheet.frozen}
  <p class="locked">Locked. <TextButton tone="link" on:click={() => editSheet((s) => setLocked(s, item.id, false))}>Unlock</TextButton></p>
{/if}
<label class="wide">Title
  <input type="text" value={item.title} placeholder={from} disabled={off} maxlength="120" on:change={(e) => editSheet((s) => setTitle(s, item.id, e.currentTarget.value))} />
</label>
{#if item.title}<p class="from">{from}</p>{/if}

<div class="pairs">
  <InchField label="X" value={box.x} disabled={off} onCommit={(x) => edit((i) => moveTo(i, geo, { x }))} />
  <InchField label="Y" value={box.y} disabled={off} onCommit={(y) => edit((i) => moveTo(i, geo, { y }))} />
  <InchField label="W" value={box.w} positive disabled={off} onCommit={(w) => edit((i) => resizeTo(i, geo, { w }))} />
  <InchField label="H" value={box.h} positive disabled={off} onCommit={(h) => edit((i) => resizeTo(i, geo, { h }))} />
</div>
<div class="enlarged"><InchField label="Enlarged" value={item.scale} percent disabled={off} onCommit={(v) => edit((i) => rescale(i, geo, v))} /></div>
<p class="hint">100% is the size it was drawn.</p>
{#if !isInside(box, area)}<p class="outside">It goes past the {hasBorder($sheet) ? 'dashed line' : 'margin'}.</p>{/if}

<div class="place">
  <TextButton tone="link" disabled={off} on:click={() => edit((i) => fitTo(i, geo, room))}>{hasBorder($sheet) ? 'Fit inside' : 'Fit to margins'}</TextButton>
  <TextButton tone="link" disabled={off} on:click={() => edit((i) => centerIn(i, geo, room))}>Center</TextButton>
  <TextButton tone="link" disabled={off} on:click={() => edit((i) => centerIn(i, geo, area, { down: false }))}>Center across</TextButton>
</div>

<h4>Crop to</h4>
<Segmented label="Crop to" value={item.crop} onChange={(v) => editSheet((s) => setCrop(s, item.id, v))}
  items={[{ id: 'ink', label: 'Shown ink', disabled: off }, { id: 'page', label: 'Whole page', disabled: off }]} />

<ItemScale {placed} />

<style>
  h3 { overflow-wrap: anywhere; }
  .locked { display: flex; align-items: center; margin: -4px 0 8px; color: var(--text-soft); }
  .from { margin: -6px 0 12px; color: var(--text-soft); }
  .enlarged { width: 60%; margin-top: 10px; }
  .outside { margin: 8px 0 0; color: var(--attention); }
  .place { display: flex; flex-wrap: wrap; gap: 2px 8px; margin: 10px 0 0 -6px; }
</style>
