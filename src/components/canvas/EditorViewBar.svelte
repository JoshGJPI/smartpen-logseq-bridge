<!--
  EditorViewBar.svelte: the thin bar under the Editor's canvas (v4.0.0; Field Book), view controls only. Left: zoom and
  Fit (CanvasControls), Strokes | Text with Copy in the text view, Ink roles, Pressure ink style, Layout (page order,
  reset the view, the page positions and the page sizes). Right: Pages (PageSelector: show, hide, remove, Close all
  pages) and the `pages` slot (Export). Nothing here changes a stroke; the selection's and the pages' tools are on the
  row above the canvas. One line, never wrapped: it folds to fit (lib/fold-to-fit.js), first the Ink roles legend, then
  labels whose icon and tooltip stay. Ink roles (ED-10, lib/ink-roles.js) colours the ink by what Transcribe does with
  it; drawing only. The work is StrokeCanvas's, through the props.
-->
<script>
  import CanvasControls from './CanvasControls.svelte';
  import PageSelector from './PageSelector.svelte';
  import SketchStylePopover from './SketchStylePopover.svelte';
  import { useCustomPositions, hasScaledPages } from '$stores';
  import { showInkRoles } from '$stores/ink-roles.js';
  import { INK_ROLES } from '$lib/ink-roles.js';
  import { foldToFit } from '$lib/fold-to-fit.js';
  import Segmented from '../ui/Segmented.svelte';
  import Icon from '../ui/Icon.svelte';
  import { canvasPageOrder, setCanvasPageOrder } from '$stores/timeline.js';

  const ROLES_TITLE = 'Ink roles: colour the ink by what Transcribe does with it. '
    + INK_ROLES.map((r) => `${r.label}: ${r.hint}`).join(' · ');

  export let zoom = 1;
  export let hidden = false;
  export let showTextView = false;
  export let hasStrokes = false;
  export let copyDisabled = true;
  export let copyLabel = 'Copy';
  export let copyTitle = '';
  export let onZoomIn = () => {};
  export let onZoomOut = () => {};
  export let onFit = () => {};
  export let onReset = () => {};
  /** (text: boolean) => void */
  export let onView = () => {};
  export let onCopy = () => {};
  export let onResetLayout = () => {};
  export let onResetSizes = () => {};

  let layoutOpen = false;
  let layoutEl;

  function onWindowClick(e) {
    if (layoutOpen && layoutEl && !layoutEl.contains(e.target)) layoutOpen = false;
  }

  function onWindowKey(e) {
    if (!layoutOpen || e.key !== 'Escape' || e.isComposing) return;
    e.preventDefault();
    layoutOpen = false;
  }

  function pick(fn) {
    layoutOpen = false;
    fn();
  }
</script>

<svelte:window on:click={onWindowClick} on:keydown|capture={onWindowKey} />

<div class="vb" class:hidden role="toolbar" aria-label="View" use:foldToFit>
  <CanvasControls {zoom} on:zoomIn={onZoomIn} on:zoomOut={onZoomOut} on:fit={onFit} on:reset={onReset} />

  <Segmented label="Show strokes or text" value={showTextView ? 'text' : 'strokes'} onChange={(id) => onView(id === 'text')}
    items={[
      { id: 'strokes', label: 'Strokes', title: 'Show the ink', disabled: !hasStrokes },
      { id: 'text', label: 'Text', title: 'Show the transcribed text of the pages shown', disabled: !hasStrokes }
    ]} />
  {#if showTextView}
    <button class="eb-btn" on:click={onCopy} disabled={copyDisabled} title={copyTitle}>{copyLabel}</button>
  {/if}

  {#if !showTextView}
    <button class="eb-btn" class:on={$showInkRoles} aria-pressed={$showInkRoles} disabled={!hasStrokes}
      on:click={() => showInkRoles.update((v) => !v)} title={ROLES_TITLE}><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor"/></svg><span data-fold="6">Ink roles</span></button>
    {#if $showInkRoles}
      <span class="vb-legend" aria-label="Ink roles legend" data-fold="10">
        {#each INK_ROLES as r (r.id)}
          <span title={r.hint}><i class:dashed={r.id === 'not-text'} style="border-color: {r.color}"></i>{r.label}</span>
        {/each}
      </span>
    {/if}
  {/if}

  <SketchStylePopover />

  <div class="eb-pop" bind:this={layoutEl}>
    <button class="eb-btn" class:on={layoutOpen} on:click|stopPropagation={() => (layoutOpen = !layoutOpen)}
      title="Page order, reset the view, dragged pages or page sizes" aria-haspopup="true" aria-expanded={layoutOpen}>Layout<Icon name="down" size={14} /></button>
    {#if layoutOpen}
      <div class="eb-menu up">
        <button class="eb-item" on:click={() => pick(onReset)} title="Reset zoom to 100% and recentre">
          Reset view <span class="eb-hint">zoom and pan</span>
        </button>
        <div class="eb-label">Page order</div>
        <button class="eb-item" on:click={() => pick(() => setCanvasPageOrder('book'))}
          title="Lay pages out by notebook and page number">
          {$canvasPageOrder !== 'date' ? '✓ ' : ''}By notebook
        </button>
        <button class="eb-item" on:click={() => pick(() => setCanvasPageOrder('date'))}
          title="Lay pages out by when they were written">
          {$canvasPageOrder === 'date' ? '✓ ' : ''}By date
        </button>
        <div class="eb-label">Page layout</div>
        <button class="eb-item" on:click={() => pick(onResetLayout)} disabled={!$useCustomPositions}
          title={$useCustomPositions ? 'Back to the automatic layout' : 'No pages have been dragged out of the automatic layout'}>
          Reset layout <span class="eb-hint">page positions</span>
        </button>
        <button class="eb-item" on:click={() => pick(onResetSizes)} disabled={!$hasScaledPages}
          title={$hasScaledPages ? 'Every page back to 100%' : 'All pages are already at 100%'}>
          Reset sizes <span class="eb-hint">page scaling</span>
        </button>
      </div>
    {/if}
  </div>

  <span class="vb-grow" data-fold-spacer></span>
  <PageSelector />
  <slot name="pages" />
</div>

<style>
  /* Never wraps: a second line would shrink the canvas. Folds to fit instead. */
  .vb { display: flex; gap: 6px; align-items: center; min-width: 0; padding: 2px 12px 2px 8px; border-top: 1px solid var(--rule); background: var(--page); }
  .vb > :global(*) { flex-shrink: 0; }
  .vb-grow { flex: 1 1 auto; min-width: 0; }
  .vb :global([data-folded]) { display: none !important; }
  .vb.hidden { display: none; }
  .vb-legend { display: inline-flex; gap: 10px; font-size: 12px; color: var(--text-soft); white-space: nowrap; }
  .vb-legend span { display: inline-flex; align-items: center; gap: 4px; }
  .vb-legend i { display: inline-block; width: 14px; border-top: 2px solid; }
  .vb-legend i.dashed { border-top-style: dashed; }
</style>
