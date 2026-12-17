<!--
  NotebookSwitcher.svelte — the pages panel's title: the open notebook's name, with a menu of the other notebooks (each
  with its pages, how many are transcribed and how many are to relink) and All notebooks. Props only; the panel routes.
  ↑ ↓ Home End move, Escape closes (lib/menu-keys.js, as OverflowMenu).
-->
<script>
  import { tick } from 'svelte';
  import { menuKeyAction, menuFocusIndex } from '$lib/menu-keys.js';
  import { plural } from '$lib/plural.js';
  import Icon from '../ui/Icon.svelte';

  /** buildContents() rows. */
  export let notebooks = [];
  export let book = null;
  export let name = '';
  /** (book) => void */
  export let onPick = () => {};
  export let onAll = () => {};

  let open = false;
  let rootEl;
  let btnEl;
  let menuEl;

  const countsOf = (b) => [`${b.pages.length} ${plural(b.pages.length, 'page')}`, `${b.transcribed} transcribed`,
    b.unlinked && `${b.unlinked} to relink`].filter(Boolean).join(' · ');

  async function toggle() {
    open = !open;
    if (!open) return;
    await tick();
    (menuEl?.querySelector('[aria-current]') || menuEl?.querySelector('button'))?.focus();
  }

  function pick(fn) {
    open = false;
    fn();
  }

  function onKey(e) {
    const action = menuKeyAction(e, open);
    if (!action) return;
    e.preventDefault();
    if (action === 'close') {
      open = false;
      btnEl?.focus();
    } else if (action !== 'swallow') {
      const items = [...(menuEl?.querySelectorAll('button') || [])];
      items[menuFocusIndex(items.indexOf(document.activeElement), items.length, action)]?.focus();
    }
  }
</script>

<svelte:window on:keydown|capture={onKey} on:pointerdown={(e) => { if (open && !rootEl?.contains(e.target)) open = false; }} />

<div class="ns" bind:this={rootEl}>
  <button type="button" class="ns-btn" bind:this={btnEl} aria-haspopup="menu" aria-expanded={open} title="{name}: another notebook" on:click={toggle}>
    <span class="ns-name">{name}</span><Icon name="down" size={16} />
  </button>
  {#if open}
    <div class="ns-menu" role="menu" aria-label="Notebooks" bind:this={menuEl}>
      {#each notebooks as b (b.book)}
        <button type="button" role="menuitem" aria-current={String(b.book) === book ? 'true' : null} on:click={() => pick(() => onPick(b.book))}>
          <span class="ns-item">{b.name}</span>
          <span class="ns-counts">{countsOf(b)}</span>
        </button>
      {/each}
      <button type="button" role="menuitem" class="ns-all" on:click={() => pick(onAll)}>All notebooks</button>
    </div>
  {/if}
</div>

<style>
  .ns { position: relative; }
  .ns-btn {
    display: flex; align-items: center; gap: 6px; max-width: 100%; padding: 4px 6px; border: none; border-radius: var(--radius);
    background: none; color: var(--text); font-family: var(--font-head); font-size: 19px; font-weight: 600; line-height: 1.3; cursor: pointer;
  }
  .ns-btn:hover { background: var(--hover); }
  .ns-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ns-menu {
    position: absolute; z-index: 40; top: calc(100% + 4px); left: 0; right: 0; max-height: 60vh; overflow-y: auto; padding: 4px 0;
    background: var(--paper); border: 1px solid var(--rule); box-shadow: var(--shadow-menu);
  }
  .ns-menu button { display: block; width: 100%; padding: 7px 12px; border: none; background: none; color: var(--text); text-align: left; cursor: pointer; }
  .ns-menu button:hover, .ns-menu button:focus-visible { background: var(--hover); }
  .ns-menu button:focus-visible { outline-offset: -2px; }
  .ns-menu [aria-current] { background: var(--select); box-shadow: inset 3px 0 0 var(--cover); }
  .ns-item { display: block; font-size: 14px; }
  [aria-current] .ns-item { font-weight: 600; }
  .ns-counts { display: block; font-size: 12.5px; color: var(--text-soft); }
  .ns-menu .ns-all { border-top: 1px solid var(--rule); color: var(--link); font-size: 14px; }
</style>
