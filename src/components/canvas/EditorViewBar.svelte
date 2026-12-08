<!--
  EditorViewBar.svelte — the bar below the Editor's canvas (v4.0.0, V4-18):
  view controls only. Zoom, Fit, Reset view and Order (CanvasControls), the
  Strokes | Text switch and Copy (text view), Pressure ink style…, Layout ▾
  (Reset view, page order, page positions and sizes), then on the right Pages ▾ (PageSelector:
  show, hide, remove, Close all pages) and the `pages` slot (v4.11.0:
  EditorPageTools, Tags / rotate / Export, moved down from the top row). Nothing
  here changes a stroke; actions on the selection are on the top row
  (EditorToolbar). One line, never wrapped: it folds to fit (lib/fold-to-fit.js),
  Ink roles legend, Reset view (also in Layout ▾), then labels whose icon and
  tooltip stay, last the Order switch (also in Layout ▾). ◐ Ink roles (ED-10, lib/ink-roles.js) colours the
  ink by what Transcribe does with it, with a legend; drawing only. The work is StrokeCanvas's, through the props.
-->
<script>
  import CanvasControls from './CanvasControls.svelte';
  import PageSelector from './PageSelector.svelte';
  import SketchStylePopover from './SketchStylePopover.svelte';
  import { useCustomPositions, hasScaledPages } from '$stores';
  import { showInkRoles } from '$stores/ink-roles.js';
  import { INK_ROLES } from '$lib/ink-roles.js';
  import { foldToFit } from '$lib/fold-to-fit.js';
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

  <div class="seg" role="group" aria-label="Show strokes or text">
    <button class:active={!showTextView} aria-pressed={!showTextView} on:click={() => onView(false)}
      disabled={!hasStrokes} title="Show the ink">Strokes</button>
    <button class:active={showTextView} aria-pressed={showTextView} on:click={() => onView(true)}
      disabled={!hasStrokes} title="Show the transcribed text of the pages shown">Text</button>
  </div>
  {#if showTextView}
    <button class="vb-btn" on:click={onCopy} disabled={copyDisabled} title={copyTitle}>{copyLabel}</button>
  {/if}

  {#if !showTextView}
    <button class="vb-btn" class:active={$showInkRoles} aria-pressed={$showInkRoles} disabled={!hasStrokes}
      on:click={() => showInkRoles.update((v) => !v)} title={ROLES_TITLE}>◐<span data-fold="6">{' '}Ink roles</span></button>
    {#if $showInkRoles}
      <span class="vb-legend" aria-label="Ink roles legend" data-fold="10">
        {#each INK_ROLES as r (r.id)}
          <span title={r.hint}><i class:dashed={r.id === 'not-text'} style="border-color: {r.color}"></i>{r.label}</span>
        {/each}
      </span>
    {/if}
  {/if}

  <SketchStylePopover />

  <div class="vb-layout" bind:this={layoutEl}>
    <button class="vb-btn" class:active={layoutOpen} on:click|stopPropagation={() => (layoutOpen = !layoutOpen)}
      title="Reset dragged page positions or page resizing" aria-haspopup="true" aria-expanded={layoutOpen}>Layout ▾</button>
    {#if layoutOpen}
      <div class="vb-menu">
        <button class="vb-item" on:click={() => pick(onReset)} title="Reset zoom to 100% and recentre">
          Reset view <span class="vb-hint">zoom and pan</span>
        </button>
        <div class="vb-menu-label">Page order</div>
        <button class="vb-item" on:click={() => pick(() => setCanvasPageOrder('book'))}
          title="Lay pages out by notebook and page number">
          {$canvasPageOrder !== 'date' ? '✓ ' : ''}By notebook
        </button>
        <button class="vb-item" on:click={() => pick(() => setCanvasPageOrder('date'))}
          title="Lay pages out by when they were written">
          {$canvasPageOrder === 'date' ? '✓ ' : ''}By date
        </button>
        <div class="vb-menu-label">Page layout</div>
        <button class="vb-item" on:click={() => pick(onResetLayout)} disabled={!$useCustomPositions}
          title={$useCustomPositions ? 'Back to the automatic layout' : 'No pages have been dragged out of the automatic layout'}>
          Reset layout <span class="vb-hint">page positions</span>
        </button>
        <button class="vb-item" on:click={() => pick(onResetSizes)} disabled={!$hasScaledPages}
          title={$hasScaledPages ? 'Every page back to 100%' : 'All pages are already at 100%'}>
          Reset sizes <span class="vb-hint">page scaling</span>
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
  .vb { display: flex; gap: 10px; align-items: center; flex-wrap: nowrap; min-width: 0; margin-top: 8px; }
  .vb > :global(*) { flex-shrink: 0; }
  .vb-grow { flex: 1 1 auto; min-width: 0; }
  .vb :global([data-folded]) { display: none !important; }
  .vb.hidden { display: none; }
  .seg { display: inline-flex; border: 1px solid var(--border); border-radius: 4px; overflow: hidden; }
  .seg button {
    padding: 6px 10px;
    font-size: 0.75rem;
    font-family: inherit;
    border: none;
    background: var(--bg-secondary);
    color: var(--text-secondary);
    cursor: pointer;
  }
  .seg button + button { border-left: 1px solid var(--border); }
  .seg button.active { background: var(--accent); color: white; }
  .seg button:disabled { opacity: 0.45; cursor: not-allowed; }
  .vb-btn {
    padding: 6px 10px;
    font-size: 0.75rem;
    font-family: inherit;
    border: 1px solid var(--border);
    background: var(--bg-secondary);
    color: var(--text-primary);
    border-radius: 4px;
    cursor: pointer;
    white-space: nowrap;
  }
  .vb-btn:hover:not(:disabled), .vb-btn.active { background: var(--bg-tertiary); border-color: var(--accent); }
  .vb-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .vb-layout { position: relative; }
  /* Opens upward: this bar is the bottom of the panel. */
  .vb-menu {
    position: absolute;
    bottom: calc(100% + 6px);
    right: 0;
    z-index: 200;
    min-width: 180px;
    padding: 4px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  }
  .vb-menu-label {
    padding: 4px 8px 5px;
    font-size: 0.65rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--text-secondary);
  }
  .vb-item {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    width: 100%;
    padding: 6px 8px;
    text-align: left;
    font-size: 0.75rem;
    font-family: inherit;
    background: transparent;
    border: none;
    border-radius: 4px;
    color: var(--text-primary);
    cursor: pointer;
    white-space: nowrap;
  }
  .vb-item:hover:not(:disabled) { background: var(--bg-tertiary); }
  .vb-item:disabled { opacity: 0.45; cursor: not-allowed; }
  .vb-hint { font-size: 0.65rem; color: var(--text-secondary); }
  .vb-legend { display: inline-flex; gap: 8px; font-size: 11px; color: var(--text-secondary); white-space: nowrap; }
  .vb-legend span { display: inline-flex; align-items: center; gap: 3px; }
  .vb-legend i { display: inline-block; width: 14px; border-top: 2px solid; }
  .vb-legend i.dashed { border-top-style: dashed; }
</style>
