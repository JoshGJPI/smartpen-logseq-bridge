<!-- SheetExportDialog.svelte: the open sheet as a PDF of another size, a PNG or an SVG (stores/sheet-export.js). -->
<script>
  import { sheet, selectedItems } from '$stores/sheets.js';
  import { sheetBusy } from '$stores/sheet-actions.js';
  import { placedItems } from '$stores/sheet-ink.js';
  import { saveSheetPdf, saveSheetPicture, inkNow, exportProgress } from '$stores/sheet-export.js';
  import { sheetDims } from '$lib/sheets/sizes.js';
  import { scaleOf } from '$lib/sheets/drawing-scale.js';
  import { formatInches } from '$lib/sheets/inches.js';
  import { pictureArea } from '$lib/sheets/html.js';
  import { planTiles } from '$lib/sheets/tiles.js';
  import { DPI_CHOICES, DEFAULT_DPI, pixelSize } from '$lib/sheets/png.js';
  import { plural } from '$lib/plural.js';
  import Dialog from '../dialog/Dialog.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import SolidButton from '../ui/SolidButton.svelte';

  export let onClose;

  let kind = 'pdf';
  let pages = 'full';
  let what = $selectedItems.size ? 'selected' : 'sheet';
  let paper = 'white';
  let dpi = DEFAULT_DPI;

  const by = ({ w, h }) => `${formatInches(w)} × ${formatInches(h)}`;
  $: dims = sheetDims($sheet);
  $: tiles = planTiles(dims);
  $: chosen = $selectedItems.size;
  $: only = what === 'selected' && chosen ? $selectedItems : null;
  $: area = $placedItems && pictureArea($sheet, inkNow(), only);
  $: sizes = area ? DPI_CHOICES.map((d) => ({ dpi: d, ...pixelSize(area, d) })) : [];
  // The resolution asked for, or the finest this size allows.
  $: px = sizes.find((s) => s.dpi === dpi && s.ok) || sizes.filter((s) => s.ok).at(-1);
  $: busy = $sheetBusy !== '';
  $: stated = $sheet.items.some((i) => i.under?.scale && scaleOf(i));
  $: ready = kind === 'pdf' || !!area && (kind === 'svg' || !!px);

  const PDF_HINT = {
    full: () => `One page, ${by(dims)}, true to size.`,
    half: () => `One page, ${by({ w: dims.w / 2, h: dims.h / 2 })}. Every length is half.`,
    letter: (t) => `True to size over ${t.across * t.down} Letter ${plural(t.across * t.down, 'page')}, ${t.across} across and ${t.down} down. Print at 100%, cut along the marks and lay the pieces edge to edge.`
  };

  async function save() {
    if (busy || !ready) return;
    const saved = kind === 'pdf' ? await saveSheetPdf(pages) : await saveSheetPicture(kind, { only, transparent: paper === 'none', dpi: px?.dpi });
    if (saved) onClose();
  }
</script>

<Dialog title="Export sheet" width="460px" {busy} on:close={onClose}>
  <div class="rows">
    <Segmented label="File" value={kind} onChange={(v) => { kind = v; }}
      items={[{ id: 'pdf', label: 'PDF' }, { id: 'png', label: 'PNG picture' }, { id: 'svg', label: 'SVG drawing' }]} />
    {#if kind === 'pdf'}
      <div>
        <h4>Size</h4>
        <Segmented label="Size" value={pages} onChange={(v) => { pages = v; }}
          items={[{ id: 'full', label: 'Full size' }, { id: 'half', label: 'Half size' }, { id: 'letter', label: 'On Letter pages' }]} />
      </div>
      <p>{PDF_HINT[pages](tiles)}{pages === 'half' && stated ? ' Scales under the drawings are the ones of this half-size print.' : ''}</p>
    {:else}
      <div>
        <h4>What</h4>
        <Segmented label="What" value={only ? 'selected' : 'sheet'} onChange={(v) => { what = v; }}
          items={[{ id: 'sheet', label: 'Whole sheet' }, { id: 'selected', label: `Selected (${chosen})`, disabled: !chosen, title: chosen ? undefined : 'Select items on the sheet first' }]} />
      </div>
      <div>
        <h4>Paper</h4>
        <Segmented label="Paper" value={paper} onChange={(v) => { paper = v; }}
          items={[{ id: 'white', label: 'White' }, { id: 'none', label: 'Transparent' }]} />
      </div>
      {#if kind === 'png'}
        <label>Resolution
          <select value={px?.dpi} on:change={(e) => { dpi = Number(e.currentTarget.value); }}>
            {#each sizes as s (s.dpi)}<option value={s.dpi} disabled={!s.ok}>{s.dpi} dots per inch{s.ok ? '' : ' (too large)'}</option>{/each}
          </select>
        </label>
      {/if}
      {#if !area}
        <p class="bad">Nothing chosen can be drawn.</p>
      {:else if kind === 'svg'}
        <p>{by(area)}, true to size, for Illustrator, Inkscape or a browser.</p>
      {:else if px}
        {#if $sheet.template === 'block' && !only}<p>A PNG is black, white and gray. Colors in your title block print in a PDF or SVG.</p>{/if}
        <p>{px.w.toLocaleString()} × {px.h.toLocaleString()} pixels, {by(area)}.{px.dpi < dpi ? ` ${dpi} dots per inch is too large for this size.` : ''}</p>
      {:else}
        <p class="bad">Too large for a picture.</p>
      {/if}
    {/if}
  </div>
  <svelte:fragment slot="footer">
    <SolidButton kind="outline" disabled={busy} on:click={onClose}>Cancel</SolidButton>
    <SolidButton disabled={busy || !ready} on:click={save}>{!busy ? kind === 'pdf' ? 'Save PDF…' : 'Save…' : $sheetBusy === 'export' && kind === 'png' && $exportProgress ? `Saving… ${Math.round($exportProgress * 100)}%` : 'Saving…'}</SolidButton>
  </svelte:fragment>
</Dialog>

<style>
  .rows { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
  h4 { margin: 0 0 2px; font-size: 13.5px; font-weight: 400; color: var(--text-soft); }
  p { margin: 0; line-height: 1.5; color: var(--text-soft); }
  .bad { color: var(--error); }
  label { display: flex; flex-direction: column; gap: 4px; width: 100%; font-size: 13.5px; color: var(--text-soft); }
  select { width: 100%; padding: 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text); font: inherit; font-size: 14px; }
</style>
