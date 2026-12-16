<!--
  ExportSvgDialog.svelte - the Editor's Export SVG: the selected strokes grouped by page, a stroke
  width, and one SVG file per page (names: lib/svg-export.js). On the dialog shell since v4.0.0
  (V4-14). Opened through the svgExportDialog store; the renderer draws the SVG.
-->
<script>
  import { svgExportDialog, closeSvgExportDialog, bookAliases } from '$stores';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { svgFileName, exportFilesLabel } from '$lib/svg-export.js';
  import Dialog from './Dialog.svelte';

  export let renderer = null;

  // Stroke width (default 0.5, much thinner than the old hardcoded 2)
  let strokeWidth = 0.5;

  $: isOpen = $svgExportDialog.isOpen;
  $: pageGroups = $svgExportDialog.pageGroups;
  $: totalStrokes = $svgExportDialog.strokes.length;

  function handleExport() {
    if (!renderer || pageGroups.length === 0) return;
    for (const group of pageGroups) {
      downloadFile(renderer.exportSVG(group.strokes, strokeWidth), svgFileName(group, $bookAliases), 'image/svg+xml');
    }
    closeSvgExportDialog();
  }

  function downloadFile(content, filename, mimeType) {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
</script>

{#if isOpen}
  <Dialog title="Export SVG" width="500px" on:close={closeSvgExportDialog}>
    <div class="summary">
      <span><b>{totalStrokes}</b> strokes</span>
      <span><b>{pageGroups.length}</b> {pageGroups.length === 1 ? 'page' : 'pages'}</span>
      <span><b>{pageGroups.length}</b> {pageGroups.length === 1 ? 'file' : 'files'}</span>
    </div>

    <label class="width-label" for="stroke-width">Stroke width</label>
    <div class="width-row">
      <input id="stroke-width" type="range" min="0.1" max="4" step="0.1" bind:value={strokeWidth} />
      <input type="number" min="0.1" max="4" step="0.1" bind:value={strokeWidth} class="width-number" aria-label="Stroke width" />
    </div>
    <svg class="preview" width="200" height="24" viewBox="0 0 200 24" aria-hidden="true">
      <path d="M 10 12 C 50 4, 80 20, 120 12 S 170 4, 190 12" stroke="var(--text-primary)" stroke-width={strokeWidth}
        fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </svg>

    <ul class="pages">
      {#each pageGroups as group}
        <li>
          <span class="name" title={pageKeyLabel(group.book, group.page)}>{pageLabel(group.book, group.page, $bookAliases)}</span>
          <span class="n">{group.strokes.length} strokes</span>
        </li>
      {/each}
    </ul>

    <svelte:fragment slot="footer">
      {#if pageGroups.length > 1}<span class="dlg-foot-note">One SVG file per page.</span>{/if}
      <button class="dlg-btn" on:click={closeSvgExportDialog}>Cancel</button>
      <button class="dlg-btn primary" on:click={handleExport} disabled={totalStrokes === 0}>{exportFilesLabel(pageGroups.length)}</button>
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .summary { display: flex; gap: 20px; padding: 10px 12px; margin-bottom: 14px; border-radius: var(--radius); background: var(--bg-secondary); color: var(--text-secondary); }
  .summary b { color: var(--text-primary); font-size: 15px; }
  .width-label { display: block; margin-bottom: 6px; font-weight: 500; }
  .width-row { display: flex; align-items: center; gap: 10px; }
  .width-row input[type='range'] { flex: 1; accent-color: var(--accent); }
  .width-number {
    width: 64px; padding: 4px 6px; border-radius: var(--radius); border: 1px solid var(--border);
    background: var(--bg-tertiary); color: var(--text-primary); font: inherit;
  }
  .preview { display: block; margin: 8px 0 14px; }
  .pages { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border); border-radius: var(--radius); max-height: 200px; overflow: auto; }
  .pages li { display: flex; justify-content: space-between; gap: 10px; padding: 6px 10px; border-bottom: 1px solid var(--border); }
  .pages li:last-child { border-bottom: none; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .n { color: var(--text-secondary); flex-shrink: 0; }
</style>
