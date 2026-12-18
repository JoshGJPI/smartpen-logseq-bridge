<!--
  EditorSelectMenu.svelte — the Editor title row's Select ▾ (v4.11.0): Select all,
  Select none and Close all pages, which were three buttons there (v4.8.2). One
  menu so the title row has room for the selection tools beside it
  (docs/EDITOR-TOOLBAR-MOCKUPS.html, option C). Ctrl A and Esc still do the first
  two; Close all pages is also in Pages ▾. The work is StrokeCanvas's.
-->
<script>
  import { plural } from '$lib/plural.js';
  import Icon from '../ui/Icon.svelte';

  export let visibleCount = 0;
  export let selectionCount = 0;
  export let pageCount = 0;
  export let onSelectAll = () => {};
  export let onSelectNone = () => {};
  export let onDecorative = () => {};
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

<div class="eb-pop" bind:this={wrapper}>
  <button
    class="eb-btn"
    class:on={open}
    bind:this={btnEl}
    on:click|stopPropagation={() => (open = !open)}
    title="Select all, Select none, Deselect decorative, Close all pages"
    aria-haspopup="menu"
    aria-expanded={open}
  >Select<Icon name="down" size={14} /></button>

  {#if open}
    <div class="eb-menu" role="menu">
      <button class="eb-item" role="menuitem" on:click={() => pick(onSelectAll)} disabled={visibleCount === 0}
        title={visibleCount > 0 ? `Select all ${visibleCount} visible ${plural(visibleCount, 'stroke')}` : 'No strokes on the canvas'}>
        Select all <span class="eb-hint">Ctrl A</span>
      </button>
      <button class="eb-item" role="menuitem" on:click={() => pick(onSelectNone)} disabled={selectionCount === 0}
        title={selectionCount > 0 ? 'Clear the stroke selection' : 'Nothing selected'}>
        Select none <span class="eb-hint">Esc</span>
      </button>
      <button class="eb-item" role="menuitem" on:click={() => pick(onDecorative)} disabled={visibleCount === 0}
        title="Deselect boxes, underlines and circles (selects every visible stroke first when nothing is selected)">
        Deselect decorative
      </button>
      <div class="eb-line" role="separator"></div>
      <button class="eb-item" role="menuitem" on:click={() => pick(onCloseAll)} disabled={pageCount === 0}
        title={pageCount > 0
          ? 'Take every page off the canvas (asks first if anything is unsaved; saved pages are untouched)'
          : 'No pages on the canvas'}>
        Close all pages
      </button>
    </div>
  {/if}
</div>

