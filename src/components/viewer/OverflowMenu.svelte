<!--
  OverflowMenu.svelte — a "⋯" button with a short list of secondary actions
  (reading-first package C). The Timeline feed puts the deliberate, heavier
  actions here (Load into Editor, Whole page) so each card and day shows one
  plain primary action instead of a row of buttons.

  The list is position: fixed under the button (above it when there's more room there, v4.0.0): cards clip their overflow (for
  the rounded corners), and an absolutely placed menu would be cut off. It
  closes on outside click, Escape, or any scroll, since a fixed menu would
  otherwise float away from its card. While open, ↑ ↓ Home End move between
  items and ←/→ are kept from the page behind (lib/menu-keys.js).

  v4.0.0 (V4-27): an item may be `{ separator: true }` or `{ heading: 'Task' }`
  (build groups with lib/menu-keys.js `menuSections()`); neither is a button, so
  the keys skip them. An item's optional `hint` is a second, quieter line ("when
  to use", V4-17).
-->
<script>
  import { tick } from 'svelte';
  import { menuKeyAction, menuFocusIndex, isPickableItem } from '$lib/menu-keys.js';
  import { menuPlacement } from '$lib/menu-placement.js';

  /** @type {Array<{label?: string, onSelect?: () => void, disabled?: boolean, title?: string, hint?: string,
   *   separator?: boolean, heading?: string}>} */
  export let items = [];
  export let label = 'More actions';
  /** Borderless, for a header row of icon buttons (the reader's page header). */
  export let quiet = false;

  let open = false;
  let btnEl;
  let menuEl;
  /** top or bottom (px; null = unset), right, maxHeight; `placed` false while the first measure runs. */
  let pos = { top: 0, bottom: null, right: 0, maxHeight: null, placed: false };

  async function toggle() {
    if (open) {
      open = false;
      return;
    }
    const r = btnEl.getBoundingClientRect();
    pos = { top: r.bottom + 4, bottom: null, right: Math.max(8, window.innerWidth - r.right), maxHeight: null, placed: false };
    open = true;
    await tick();
    place();
    // Focus only once the menu is placed and visible: a hidden button can't take focus, and Enter
    // would then reach the ⋯ button and close the menu instead of picking (v4.0.0 review fix).
    await tick();
    menuEl?.querySelector('button:not(:disabled)')?.focus();
  }

  // v4.0.0: below the button when the menu fits, else on the side with more room, always clamped to
  // the window (lib/menu-placement.js), so a menu on the last line of a long transcript isn't cut off.
  function place() {
    if (!open || !btnEl || !menuEl) return;
    const r = btnEl.getBoundingClientRect();
    const p = menuPlacement(r, menuEl.scrollHeight, window.innerHeight);
    pos = { top: p.top, bottom: p.bottom, right: Math.max(8, window.innerWidth - r.right), maxHeight: p.maxHeight, placed: true };
  }

  // A scroll inside the menu (it scrolls when clamped) keeps it open; any other scroll closes it.
  function onWindowScroll(e) {
    if (!open || menuEl?.contains(e.target)) return;
    open = false;
  }

  function pick(item) {
    if (!isPickableItem(item)) return;
    open = false;
    item.onSelect();
  }

  function onWindowPointer(e) {
    if (!open) return;
    if (btnEl?.contains(e.target) || menuEl?.contains(e.target)) return;
    open = false;
  }

  // Capture phase (menu-keys.js): handled keys never reach the reader or grid behind.
  function onKey(e) {
    const action = menuKeyAction(e, open);
    if (!action) return;
    e.preventDefault();
    if (action === 'close') {
      open = false;
      btnEl?.focus();
    } else if (action !== 'swallow') {
      const btns = [...(menuEl?.querySelectorAll('button:not(:disabled)') || [])];
      const i = menuFocusIndex(btns.indexOf(document.activeElement), btns.length, action);
      if (i >= 0) btns[i].focus();
    }
  }
</script>

<svelte:window
  on:pointerdown={onWindowPointer}
  on:keydown|capture={onKey}
  on:scroll|capture={onWindowScroll}
  on:resize={place}
/>

<button
  type="button"
  class="om-btn"
  class:open
  class:quiet
  bind:this={btnEl}
  on:click|stopPropagation={toggle}
  aria-haspopup="menu"
  aria-expanded={open}
  aria-label={label}
  title={label}
>
  <slot name="icon">
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
    </svg>
  </slot>
</button>

{#if open}
  <div class="om-menu" role="menu" bind:this={menuEl}
    style:top={pos.top != null ? `${pos.top}px` : null} style:bottom={pos.bottom != null ? `${pos.bottom}px` : null}
    style:right={`${pos.right}px`} style:max-height={pos.maxHeight != null ? `${pos.maxHeight}px` : null}
    style:visibility={pos.placed ? null : 'hidden'}>
    {#each items as item}
      {#if item.separator}
        <div class="om-sep" role="separator"></div>
      {:else if item.heading != null}
        <div class="om-head" role="presentation">{item.heading}</div>
      {:else}
        <button type="button" role="menuitem" disabled={item.disabled} title={item.title || null} class:hinted={!!item.hint}
          on:click|stopPropagation={() => pick(item)}>{item.label}{#if item.hint}<span class="om-hint">{item.hint}</span>{/if}</button>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .om-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text-soft);
    cursor: pointer;
  }

  .om-btn:hover,
  .om-btn.open {
    background: var(--hover);
    border-color: var(--rule);
    color: var(--text);
  }

  .om-btn.quiet { width: 28px; height: 26px; border-color: transparent; background: transparent; color: var(--text-soft); }
  .om-btn.quiet:hover,
  .om-btn.quiet.open { background: var(--select); border-color: var(--rule); color: var(--link); }

  .om-menu {
    position: fixed;
    z-index: 1000;
    min-width: 200px;
    display: flex;
    flex-direction: column;
    padding: 4px;
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    box-shadow: var(--shadow-menu);
    overflow-y: auto;
  }

  .om-menu button {
    padding: 7px 10px;
    border: none;
    border-radius: var(--radius);
    background: none;
    color: var(--text);
    font-size: 13px;
    text-align: left;
    cursor: pointer;
    white-space: nowrap;
  }

  .om-menu button:hover:not(:disabled),
  .om-menu button:focus-visible {
    background: var(--select);
    outline: none;
  }

  .om-menu button.hinted { display: flex; flex-direction: column; gap: 1px; }
  .om-hint { color: var(--text-soft); font-size: 12px; white-space: normal; max-width: 260px; }
  .om-menu button:disabled .om-hint { color: var(--text-soft); }
  .om-sep { height: 1px; margin: 4px 2px; background: var(--hover); }
  .om-head {
    padding: 6px 10px 2px;
    color: var(--text-soft);
    font-size: 12px;
    font-weight: 600;
  }

  .om-menu button:disabled {
    color: var(--text-soft);
    cursor: default;
  }
</style>
