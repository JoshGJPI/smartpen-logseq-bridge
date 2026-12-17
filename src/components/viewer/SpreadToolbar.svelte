<!--
  SpreadToolbar.svelte — the Library reader's shared controls (reading-first
  package D), shown in the pane toolbar between the breadcrumb (which says
  "P101–P102 of N") and View ▾: Book | Tag order (v3.2.0, only when the page
  was opened from a tag's pages or a filtered grid), Go to page while the pages
  panel isn't showing its own, and zoom
  − % + Fit for both pages at once, then ‹ › to turn pages (they were strips over the ink). Rotation is per page (each page's corner);
  Load into Editor is per page (each page's header).
-->
<script>
  import { leftPanelCollapsed, panelTab, viewerSelection } from '$stores';
  import { readerActions } from '$stores/focus-mode.js';
  import Icon from '../ui/Icon.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import GoToPage from './GoToPage.svelte';
  /** "62%" / "62% · 58%", or '' when no page shows ink (zoom hidden). */
  export let zoomLabel = '';
  /** ('in'|'out'|'fit') => void */
  export let onZoom = () => {};
  /** (text) => boolean: false when no such page. */
  export let onGoTo = () => true;
  /** 'book' | 'tag', or null to hide the toggle (nothing to read in Tag order). */
  export let order = null;
  /** Name of the tagged pages Tag order walks, for the tooltip. */
  export let orderLabel = '';
  /** ('book'|'tag') => void */
  export let onOrder = () => {};

  const ORDERS = [
    { id: 'book', label: 'Notebook', title: "←/→ turn through this page's notebook" },
    { id: 'tag', label: 'Tag', title: '' }
  ];
  $: orders = ORDERS.map((o) => (o.id === 'tag' ? { ...o, title: `←/→ turn through ${orderLabel || 'the tagged pages'}, notebook then page` } : o));

  // The pages panel has the Go to page box while it shows; only one at a time, so G has one place to go.
  $: panelHasGo = !$leftPanelCollapsed && $panelTab === 'contents';
</script>

<div class="st">
  {#if order}
    <Segmented label="Turn pages in" items={orders} value={order} onChange={onOrder} />
  {/if}

  {#if !panelHasGo}<GoToPage {onGoTo} />{/if}

  {#if zoomLabel}
    <div class="st-zoom" role="group" aria-label="Zoom both pages">
      <button type="button" on:click={() => onZoom('out')} title="Zoom out">&#x2212;</button>
      <span class="st-pct">{zoomLabel}</span>
      <button type="button" on:click={() => onZoom('in')} title="Zoom in">&#x2B;</button>
      <button type="button" on:click={() => onZoom('fit')} title="Fit each page">Fit</button>
    </div>
  {/if}
  {#if $readerActions && $viewerSelection}
    <div class="st-zoom" role="group" aria-label="Turn the page">
      <button type="button" disabled={!$readerActions.hasPrev} on:click={() => $readerActions.turn('prev')} title="Previous page (←)" aria-label="Previous page"><Icon name="back" /></button>
      <button type="button" disabled={!$readerActions.hasNext} on:click={() => $readerActions.turn('next')} title="Next page (→)" aria-label="Next page"><Icon name="forward" /></button>
    </div>
  {/if}
</div>

<style>
  .st { display: flex; align-items: center; gap: 14px; flex-shrink: 0; }
  .st-zoom { display: flex; align-items: center; }
  .st-zoom button {
    min-width: 26px; padding: 4px 6px; border: none; border-radius: var(--radius); background: none;
    color: var(--text); font-size: 13.5px; line-height: 1.5; cursor: pointer;
  }
  .st-zoom button:disabled { opacity: 0.35; cursor: default; }
  .st-zoom button:hover:not(:disabled) { background: var(--hover); }
  .st-pct {
    min-width: 42px; text-align: center; font-size: 13px; color: var(--text-soft); font-variant-numeric: tabular-nums; white-space: nowrap;
  }
</style>
