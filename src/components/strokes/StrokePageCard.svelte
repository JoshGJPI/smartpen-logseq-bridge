<!--
  StrokePageCard.svelte - one page in the On canvas tab (StrokeList, v4.0.0):
  show / hide tick, the page's name, its stroke count, unsaved work
  (+new, −marked for deletion, ● other changes), tags, Load missing strokes
  (adds the page's saved strokes the canvas doesn't have, e.g. after a
  Timeline load of one day) and ✕ Remove from canvas (asks when unsaved,
  stores/canvas.js confirmAndUnloadPage). Opened, it lists the strokes with
  time, points and flags (lib/canvas-pages.js strokeRows); a click selects one
  on the canvas, Ctrl+click toggles it.
-->
<script>
  import Icon from '../ui/Icon.svelte';
  import { strokes } from '$stores/strokes.js';
  import { selectedIndices, selectFromBox } from '$stores/selection.js';
  import { deletedIndices, pendingChanges } from '$stores/pending-changes.js';
  import { togglePageShown } from '$stores/canvas-pages.js';
  import { confirmAndUnloadPage } from '$stores/canvas.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { log } from '$stores/ui.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import { strokeRows, lineIndex } from '$lib/canvas-pages.js';
  import { getPage } from '$lib/storage/local-store.js';
  import { importStrokesFromFolder } from '$lib/storage/load-page.js';
  import { plural } from '$lib/plural.js';

  /** lib/canvas-pages.js canvasPageRows() row */
  export let row;

  const STEP = 300;
  let open = false;
  let limit = STEP;
  let lines = new Map();
  let loading = false;

  $: name = pageLabel(row.book, row.page, $bookAliases);
  $: list = open
    ? strokeRows($strokes, row.indices, {
        deleted: $deletedIndices,
        selected: $selectedIndices,
        change: $pendingChanges.get(`B${row.book}/P${row.page}`),
        lines
      })
    : [];

  async function toggleOpen() {
    open = !open;
    limit = STEP;
    if (open) {
      try {
        const doc = await getPage(row.book, row.page);
        lines = lineIndex(doc?.transcript?.lines);
      } catch {
        lines = new Map();
      }
    }
  }

  async function loadMissing() {
    loading = true;
    try {
      const doc = await getPage(row.book, row.page);
      if (!doc) {
        log(`${name} isn't saved in the data folder yet`, 'info');
        return;
      }
      const res = await importStrokesFromFolder({ book: row.book, page: row.page, pageDoc: doc });
      if (res?.success && !res.imported) log(`${name}: every saved stroke is already on the canvas`, 'info');
    } finally {
      loading = false;
    }
  }

  function pick(e, index) {
    selectFromBox([index], e.ctrlKey || e.metaKey ? 'toggle' : 'replace');
  }
</script>

<div class="pc" class:hidden-page={!row.shown}>
  <div class="pc-row">
    <button class="pc-open" on:click={toggleOpen} aria-expanded={open} aria-label="{open ? 'Close' : 'Open'} the stroke list of {name}">{open ? '▾' : '▸'}</button>
    <input type="checkbox" checked={row.shown} on:change={() => togglePageShown(row.key)} title="Show this page on the canvas" aria-label="Show {name}" />
    <span class="pc-name" title={pageKeyLabel(row.book, row.page)}>{name}</span>
    <span class="pc-n">{row.count}</span>
    {#if row.added}<span class="pc-badge add" title="{row.added} new {plural(row.added, 'stroke')}, not saved">+{row.added}</span>{/if}
    {#if row.deleted}<span class="pc-badge del" title="{row.deleted} {plural(row.deleted, 'stroke')} marked for deletion">−{row.deleted}</span>{/if}
    {#if row.other}<span class="pc-badge other" title="{row.other} other unsaved {plural(row.other, 'change')} (points, flags, times, volume)">●</span>{/if}
    {#if row.tagCount}<span class="pc-tags" title="{row.tagCount} {plural(row.tagCount, 'tag')}"><Icon name="tag" size={13} /> {row.tagCount}</span>{/if}
    <button class="pc-x" on:click={() => confirmAndUnloadPage(row.book, row.page)}
      title="Remove {name} from the canvas (saved data is not deleted)" aria-label="Remove {name} from the canvas">✕</button>
  </div>

  {#if open}
    <div class="pc-body">
      <button class="pc-load" on:click={loadMissing} disabled={!$dataFolderReady || loading}
        title={$dataFolderReady ? 'Add the saved strokes of this page that the canvas is missing' : 'Pick a data folder first'}>
        {loading ? 'Loading…' : 'Load missing strokes'}
      </button>
      <ul class="pc-strokes">
        {#each list.slice(0, limit) as s (s.index)}
          <li>
            <button class="pc-stroke" class:sel={s.selected} on:click={(e) => pick(e, s.index)} title="Select this stroke (Ctrl+click toggles)">
              <span class="t">{s.time || '—'}</span>
              <span class="p">{s.points} pts</span>
              <span class="f">{s.flags.join(' · ')}</span>
            </button>
          </li>
        {/each}
      </ul>
      {#if list.length > limit}
        <button class="pc-more" on:click={() => (limit += STEP)}>Show {Math.min(STEP, list.length - limit)} more of {list.length - limit}</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .pc { border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-secondary); }
  .pc.hidden-page .pc-name { color: var(--text-secondary); }
  .pc-row { display: flex; align-items: center; gap: 6px; padding: 5px 6px; font-size: 0.78rem; }
  .pc-open, .pc-x {
    border: none;
    background: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0 3px;
    font-size: 12px;
  }
  .pc-x { margin-left: 2px; }
  .pc-x:hover { color: var(--destructive); }
  .pc-row input { margin: 0; }
  .pc-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
  .pc-n { color: var(--text-secondary); font-variant-numeric: tabular-nums; }
  .pc-badge { font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .pc-badge.add { color: var(--success); }
  .pc-badge.del { color: var(--destructive); }
  .pc-badge.other { color: var(--attention); }
  .pc-tags { display: inline-flex; align-items: center; gap: 3px; font-size: 12px; color: var(--text-secondary); }
  .pc-body { padding: 0 6px 6px 26px; }
  .pc-load, .pc-more {
    margin: 2px 0 4px;
    padding: 3px 8px;
    font-size: 12px;
    font-family: inherit;
    border: 1px solid var(--border);
    border-radius: 3px;
    background: var(--bg-tertiary);
    color: var(--text-primary);
    cursor: pointer;
  }
  .pc-load:disabled { opacity: 0.45; cursor: not-allowed; }
  .pc-strokes { list-style: none; margin: 0; padding: 0; max-height: 320px; overflow-y: auto; }
  .pc-stroke {
    display: flex;
    gap: 8px;
    width: 100%;
    padding: 2px 4px;
    text-align: left;
    font-size: 12px;
    font-family: inherit;
    background: transparent;
    border: none;
    border-radius: 3px;
    color: var(--text-primary);
    cursor: pointer;
  }
  .pc-stroke:hover { background: var(--bg-tertiary); }
  .pc-stroke.sel { background: color-mix(in srgb, var(--link) 15%, transparent); }
  .pc-stroke .t { font-variant-numeric: tabular-nums; }
  .pc-stroke .p { color: var(--text-secondary); min-width: 4em; }
  .pc-stroke .f { color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
