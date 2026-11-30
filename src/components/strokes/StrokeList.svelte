<!--
  StrokeList.svelte - the Editor's "On canvas" tab (v4.0.0, V4-22; tab id
  `strokes`, the label is LeftPanel's). One row per page on the canvas
  (StrokePageCard): show / hide tick (the same shownPages store as the bottom
  bar's Pages ▾), unsaved counts, tags, Load missing strokes and Remove from
  canvas ✕. A row opens to its strokes; clicking one selects it.
-->
<script>
  import { strokes } from '$stores/strokes.js';
  import { selectionCount } from '$stores/selection.js';
  import { pendingChanges } from '$stores/pending-changes.js';
  import { shownPages, showAllPages } from '$stores/canvas-pages.js';
  import { pageTags } from '$stores/tags.js';
  import { canvasPageRows } from '$lib/canvas-pages.js';
  import { plural } from '$lib/plural.js';
  import StrokePageCard from './StrokePageCard.svelte';

  $: rows = canvasPageRows($strokes, { changes: $pendingChanges, shown: $shownPages, tags: $pageTags });
  $: shownCount = rows.filter((r) => r.shown).length;
  $: keys = rows.map((r) => r.key);
</script>

<div class="oc">
  {#if rows.length === 0}
    <p class="oc-empty">Nothing on the canvas. Load a day from the Timeline, or a page from the Library or the Pages tab.</p>
  {:else}
    <div class="oc-head">
      <span>
        {rows.length} {plural(rows.length, 'page')} · {$strokes.length} {plural($strokes.length, 'stroke')}{#if $selectionCount} · {$selectionCount} selected{/if}
      </span>
      <span class="oc-show">
        Show
        <button on:click={() => showAllPages(true, keys)} disabled={shownCount === rows.length}>all</button>
        <button on:click={() => showAllPages(false, keys)} disabled={shownCount === 0}>none</button>
      </span>
    </div>
    <div class="oc-rows">
      {#each rows as row (row.key)}
        <StrokePageCard {row} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .oc { display: flex; flex-direction: column; gap: 8px; height: 100%; min-height: 0; }
  .oc-empty { margin: 16px 8px; font-size: 0.8rem; color: var(--text-secondary); text-align: center; }
  .oc-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 0.75rem; color: var(--text-secondary); }
  .oc-show { display: flex; align-items: center; gap: 4px; }
  .oc-show button {
    padding: 2px 8px;
    font-size: 0.7rem;
    font-family: inherit;
    border: 1px solid var(--border);
    border-radius: 3px;
    background: var(--bg-secondary);
    color: var(--text-primary);
    cursor: pointer;
  }
  .oc-show button:disabled { opacity: 0.45; cursor: not-allowed; }
  .oc-rows { display: flex; flex-direction: column; gap: 4px; overflow-y: auto; min-height: 0; }
</style>
