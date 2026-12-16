<!--
  EditorSelectMenu.svelte — the Editor title row's Select ▾ (v4.11.0): Select all,
  Select none and Close all pages, which were three buttons there (v4.8.2). One
  menu so the title row has room for the selection tools beside it
  (docs/EDITOR-TOOLBAR-MOCKUPS.html, option C). Ctrl A and Esc still do the first
  two; Close all pages is also in Pages ▾. The work is StrokeCanvas's.
-->
<script>
  import { plural } from '$lib/plural.js';

  export let visibleCount = 0;
  export let selectionCount = 0;
  export let pageCount = 0;
  export let onSelectAll = () => {};
  export let onSelectNone = () => {};
  export let onCloseAll = () => {};

  let open = false;
  let wrapper;
  let btnEl;

  function pick(fn) {
    open = false;
    fn();
  }

  function onWindowPointer(e) {
    if (open && wrapper && !wrapper.contains(e.target)) open = false;
  }

  function onWindowKey(e) {
    if (!open || e.key !== 'Escape' || e.isComposing) return;
    e.preventDefault();
    open = false;
    btnEl?.focus();
  }
</script>

<svelte:window on:pointerdown={onWindowPointer} on:keydown|capture={onWindowKey} />

<div class="esm" bind:this={wrapper}>
  <button
    class="esm-btn"
    class:active={open}
    bind:this={btnEl}
    on:click|stopPropagation={() => (open = !open)}
    title="Select all, Select none, Close all pages"
    aria-haspopup="menu"
    aria-expanded={open}
  >Select ▾</button>

  {#if open}
    <div class="esm-menu" role="menu">
      <button class="esm-item" role="menuitem" on:click={() => pick(onSelectAll)} disabled={visibleCount === 0}
        title={visibleCount > 0 ? `Select all ${visibleCount} visible ${plural(visibleCount, 'stroke')}` : 'No strokes on the canvas'}>
        Select all <span class="esm-hint">Ctrl A</span>
      </button>
      <button class="esm-item" role="menuitem" on:click={() => pick(onSelectNone)} disabled={selectionCount === 0}
        title={selectionCount > 0 ? 'Clear the stroke selection' : 'Nothing selected'}>
        Select none <span class="esm-hint">Esc</span>
      </button>
      <div class="esm-sep" role="separator"></div>
      <button class="esm-item" role="menuitem" on:click={() => pick(onCloseAll)} disabled={pageCount === 0}
        title={pageCount > 0
          ? 'Take every page off the canvas (asks first if anything is unsaved; saved pages are untouched)'
          : 'No pages on the canvas'}>
        Close all pages
      </button>
    </div>
  {/if}
</div>

<style>
  .esm { position: relative; flex-shrink: 0; }
  .esm-btn {
    padding: 4px 10px;
    font-size: 12px;
    font-family: inherit;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text-primary);
    cursor: pointer;
    white-space: nowrap;
  }
  .esm-btn:hover, .esm-btn.active { background: var(--bg-tertiary); border-color: var(--accent); }
  .esm-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 200;
    min-width: 190px;
    padding: 4px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-menu);
  }
  .esm-item {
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
    border-radius: var(--radius);
    color: var(--text-primary);
    cursor: pointer;
    white-space: nowrap;
  }
  .esm-item:hover:not(:disabled) { background: var(--bg-tertiary); }
  .esm-item:disabled { opacity: 0.45; cursor: not-allowed; }
  .esm-hint { font-size: 12px; color: var(--text-secondary); }
  .esm-sep { height: 1px; margin: 4px 2px; background: var(--border); }
</style>
