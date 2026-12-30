<!--
  PrintOptions.svelte — the Print dialog's options and first-sheet sketch: what
  prints (Strokes | Transcript | Both), paper, layout, ink size, line width (mm on the sheet),
  how Pressure ink prints (only when the job has some), ruling, labels. The sheet itself shows in the dialog's preview. Every choice writes straight to `printOptions` (remembered).

  Project blocks (v5.1.0): with project items in the list, a row of its own picks
  Ink (each block's strokes as a band, stacked), Text (the blocks' lines, sketches drawn) or Whole pages
  (the usual Print choice); the usual row shows only when something follows it.

  Selected strokes in the list always print as ink (a saved transcript can't be
  matched to selected ink); with Transcript or Both a hint says so.
-->
<script>
  import { setPrintOptions, printHasPressure } from '$stores/print.js';
  import { PAPER_SIZES, PAPER_IDS, LAYOUTS, LINE_WIDTH_MM, layoutLabel } from '$lib/print/print-layout.js';
  import { LINE_STYLES } from '$lib/line-styles.js';
  import { plural } from '$lib/plural.js';

  /** normalizePrintOptions() shape */
  export let opts;
  /** the resolved sheet (for the Auto label), or null while it is worked out */
  export let sheet = null;
  /** how many pages the job has (for the transcript warning) */
  export let pageCount = 0;
  /** pages with no transcript (for the warning beside Transcript / Both) */
  export let untranscribed = 0;
  /** selected-strokes items in the list (they print ink only) */
  export let selectionCount = 0;
  /** project items in the list (print-project.js) */
  export let projectCount = 0;

  const CONTENT_CHOICES = [['both', 'Ink + text'], ['strokes', 'Ink'], ['transcript', 'Text']];
  const PROJECT_CHOICES = [
    ['ink', 'Ink', "Only the project's strokes, each block cut out and stacked, life size"],
    ['text', 'Text', "Only the project's lines, as typed text"],
    ['pages', 'Whole pages', 'Every page whole, as the Print choice below says']
  ];

  $: asPages = projectCount > 0 && opts.projectContent === 'pages';
  // The usual Print row matters only for whole pages; ink options whenever ink prints.
  $: general = pageCount > 0 || selectionCount > 0 || asPages;
  // Ink size and ruling are for ink on its whole paper; project bands and sketches print life size with no ruling.
  $: inkShown = selectionCount > 0 || ((pageCount > 0 || asPages) && opts.content !== 'transcript');
  $: widthShown = inkShown || (projectCount > 0 && !asPages);
</script>

<div class="form">
  {#if projectCount}
    <div class="row">
      <span class="lbl" id="print-project">Project blocks</span>
      <div class="seg" role="group" aria-labelledby="print-project">
        {#each PROJECT_CHOICES as [id, text, title] (id)}
          <button type="button" class:on={opts.projectContent === id} aria-pressed={opts.projectContent === id} {title}
            on:click={() => setPrintOptions({ projectContent: id })}>{text}</button>
        {/each}
      </div>
    </div>
  {/if}
  {#if general}
  <div class="row">
    <span class="lbl" id="print-content">Print</span>
    <div class="seg" role="group" aria-labelledby="print-content">
      {#each CONTENT_CHOICES as [id, text] (id)}
        <button type="button" class:on={opts.content === id} aria-pressed={opts.content === id}
          on:click={() => setPrintOptions({ content: id })}>{text}</button>
      {/each}
    </div>
  </div>
  {/if}
  {#if general && opts.content !== 'strokes' && selectionCount}
    <p class="hint">Selected strokes print as ink only.</p>
  {/if}
  {#if general && opts.content !== 'strokes' && untranscribed}
    <p class="hint">{untranscribed} of {pageCount} {plural(pageCount, 'page')} {untranscribed === 1 ? 'has' : 'have'} no transcript{opts.content === 'both' ? ' and print ink only' : ''}.</p>
  {/if}

  <label class="row">
    <span class="lbl">Paper</span>
    <select value={opts.paper} on:change={(e) => setPrintOptions({ paper: e.currentTarget.value })}>
      {#each PAPER_IDS as id (id)}<option value={id}>{PAPER_SIZES[id].label}</option>{/each}
    </select>
  </label>

  <label class="row">
    <span class="lbl">Layout</span>
    <select value={opts.layout} on:change={(e) => setPrintOptions({ layout: e.currentTarget.value })}>
      {#each LAYOUTS as l (l.id)}
        <option value={l.id}>{l.id === 'auto' && sheet ? `Auto (${layoutLabel(sheet.layout)})` : l.label}</option>
      {/each}
    </select>
  </label>

  {#if inkShown}
    <label class="row">
      <span class="lbl">Ink size</span>
      <select value={opts.inkScale} on:change={(e) => setPrintOptions({ inkScale: e.currentTarget.value })}>
        <option value="fit">Fit to the space</option>
        <option value="actual">Actual size (smaller only if it won't fit)</option>
      </select>
    </label>
  {/if}
  {#if widthShown}
    <label class="row" title="Pen line width on the printed sheet, the same at any page size">
      <span class="lbl">Line width</span>
      <input type="range" min={LINE_WIDTH_MM.min} max={LINE_WIDTH_MM.max} step={LINE_WIDTH_MM.step} value={opts.lineWidthMm}
        on:input={(e) => setPrintOptions({ lineWidthMm: e.currentTarget.value })} />
      <span class="mm">{opts.lineWidthMm.toFixed(2)} mm</span>
      <button type="button" class="reset" disabled={opts.lineWidthMm === LINE_WIDTH_MM.default}
        title="Back to {LINE_WIDTH_MM.default} mm" on:click={() => setPrintOptions({ lineWidthMm: LINE_WIDTH_MM.default })}>Reset</button>
    </label>
  {/if}
  {#if widthShown && $printHasPressure}
    <label class="row" title="How Pressure ink prints. Fine keeps the strokes of a dense drawing apart; other lines don't change">
      <span class="lbl">Thick and thin</span>
      <select value={opts.pressureStyle} on:change={(e) => setPrintOptions({ pressureStyle: e.currentTarget.value })}>
        <option value="own">My Pressure ink settings</option>
        {#each LINE_STYLES as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
      </select>
    </label>
  {/if}
  {#if inkShown}
    <label class="check">
      <input type="checkbox" checked={opts.background} on:change={(e) => setPrintOptions({ background: e.currentTarget.checked })} />
      Print the notebook's ruling (page background)
    </label>
  {/if}
  <label class="check">
    <input type="checkbox" checked={opts.labels} on:change={(e) => setPrintOptions({ labels: e.currentTarget.checked })} />
    Label each page (notebook, page, date written)
  </label>
  <label class="check">
    <input type="checkbox" checked={opts.openWhenDone} on:change={(e) => setPrintOptions({ openWhenDone: e.currentTarget.checked })} />
    Open the PDF when it's saved
  </label>
</div>

<style>
  .form { display: flex; flex-direction: column; gap: 10px; }
  .row { display: flex; align-items: center; gap: 12px; }
  .lbl { width: 96px; flex-shrink: 0; color: var(--text-secondary); font-size: 0.85rem; }
  select {
    flex: 1; min-width: 0; padding: 5px 8px; border: 1px solid var(--border); border-radius: var(--radius);
    background: var(--bg-secondary); color: var(--text-primary); font-size: 0.85rem;
  }
  input[type='range'] { flex: 1; min-width: 0; accent-color: var(--selected-line); }
  .mm { width: 62px; white-space: nowrap; color: var(--text-primary); font-size: 0.85rem; font-variant-numeric: tabular-nums; text-align: right; }
  .reset {
    padding: 2px 8px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-secondary);
    color: var(--text-secondary); font-size: 0.75rem; cursor: pointer;
  }
  .reset:disabled { opacity: 0.4; cursor: default; }
  .seg { display: flex; }
  .seg button {
    padding: 5px 14px; color: var(--text-secondary);
    font-size: 0.85rem; cursor: pointer;
    background: none;
    border: none;
    border-bottom: 2px solid var(--rule);
  }
  .seg button:hover { color: var(--text-primary); }
  .seg button.on { background: none; color: var(--text); font-weight: 600; border-bottom-color: var(--text); }
  .check { display: flex; align-items: center; gap: 8px; color: var(--text-primary); font-size: 0.85rem; cursor: pointer; }
  .hint { margin: -4px 0 0 108px; color: var(--warning); font-size: 0.78rem; }

</style>
