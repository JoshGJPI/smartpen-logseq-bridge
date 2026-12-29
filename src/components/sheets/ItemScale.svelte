<!--
  ItemScale.svelte: the title printed under the selected item, and its drawing scale from a length known in the sketch. Folded
  away until wanted: a finished drawing has neither.
-->
<script>
  import { sheet, editSheet } from '$stores/sheets.js';
  import { measuring, startKnownLength, stopMeasuring } from '$stores/sheet-measure.js';
  import { canEditItem, editItem, setKnown, setUnder } from '$lib/sheets/edits.js';
  import { rescale } from '$lib/sheets/layout.js';
  import { DRAWING_SCALES, scaleOf, standardScale, aboutScale, enlargementFor, formatFeet } from '$lib/sheets/drawing-scale.js';
  import { scaleLine } from '$lib/sheets/titles.js';
  import TextButton from '../ui/TextButton.svelte';

  /** One of stores/sheet-ink.js placedItems. */
  export let placed;

  const GROUPS = [...new Set(DRAWING_SCALES.map((d) => d.group))];
  $: ({ item, geo } = placed);
  $: off = !canEditItem($sheet, item);
  $: paper = scaleOf(item);
  $: now = paper && standardScale(paper);
  $: marking = $measuring?.kind === 'known';
  $: under = item.under;
  const setTitleUnder = (patch) => editSheet((s) => setUnder(s, item.id, patch));
  const wasOpen = !!(placed.item.known || placed.item.under);

  function toScale(e) {
    const d = DRAWING_SCALES.find((x) => x.id === e.currentTarget.value);
    if (d) editSheet((s) => editItem(s, item.id, (i) => rescale(i, geo, enlargementFor(i, d.paper))));
  }
</script>

<details open={wasOpen}>
  <summary>Title and scale</summary>

  <label class="check"><input type="checkbox" checked={!!under} disabled={off} on:change={(e) => setTitleUnder(e.currentTarget.checked ? {} : null)} /> Print a title under it</label>
  {#if under}
    <div class="number"><label>Number <input type="text" value={under.number} maxlength="6" disabled={off} on:change={(e) => setTitleUnder({ number: e.currentTarget.value })} /></label></div>
    <p class="hint">{item.title ? '' : 'Its words are the Title above, empty now. '}Second line: “{scaleLine(item)}”.</p>
    <label class="check" title={paper ? undefined : 'Mark a known length first'}><input type="checkbox" checked={under.scale} disabled={off || !paper} on:change={(e) => setTitleUnder({ scale: e.currentTarget.checked })} /> State the scale instead of NTS</label>
  {/if}

  <span class="lab">Drawing scale</span>
  {#if paper}
    <label class="wide"><span class="hidden">Drawing scale</span>
      <select value={now?.id ?? ''} disabled={off} on:change={toScale}>
        {#if !now}<option value="" disabled>{aboutScale(paper)}</option>{/if}
        {#each GROUPS as g}<optgroup label={g}>{#each DRAWING_SCALES.filter((d) => d.group === g) as d (d.id)}<option value={d.id}>{d.label}</option>{/each}</optgroup>{/each}
      </select>
    </label>
    <p class="hint first">From {formatFeet(item.known.feet, 1 / 16)} marked in the sketch. It is freehand, so only about right elsewhere.</p>
  {:else}
    <p class="hint first">Not to scale. Mark a length you know in it, and it can print at a standard scale.</p>
  {/if}
  <div class="acts">
    <TextButton tone="link" disabled={off || !placed.ink} on:click={() => (marking ? stopMeasuring() : startKnownLength(item.id))}>{marking ? 'Cancel marking' : paper ? 'Mark another length…' : 'Mark a known length…'}</TextButton>
    {#if paper}<TextButton tone="link" disabled={off} title="Forget the length. The size stays" on:click={() => editSheet((s) => setKnown(s, item.id, null))}>Clear</TextButton>{/if}
  </div>
</details>

<style>
  details { margin-top: 20px; padding-top: 14px; border-top: 1px solid var(--rule-soft); }
  summary { font-size: 14px; font-weight: 600; cursor: pointer; }
  .check { display: flex; align-items: center; gap: 7px; margin: 10px 0 8px; }
  .check input { width: auto; accent-color: var(--link); }
  .number label { display: flex; align-items: center; gap: 7px; width: 60%; color: var(--text-soft); }
  .lab { display: block; margin: 16px 0 4px; color: var(--text-soft); }
  p.hint.first { margin-top: 0; }
  .acts { display: flex; flex-wrap: wrap; gap: 2px 8px; margin: 6px 0 0 -6px; }
  .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
