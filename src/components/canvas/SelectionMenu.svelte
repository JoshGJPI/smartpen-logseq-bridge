<!--
  SelectionMenu.svelte — every action on the selected strokes (v4.0.0, V4-18):
  the toolbar's More ▾, and the canvas's right-click (StrokeCanvas calls
  openAt). The list is lib/selection-actions.js buildSelectionActions(), the
  same objects the toolbar's buttons read, so both say and do the same thing.
  Picking an item calls `onAction(id, arg)` (EditorToolbar → StrokeCanvas).

  Actions marked ⤓ write the data folder at once; the others wait for Save and
  can be undone (Ctrl Z) until then. Position: fixed, so the toolbar's scrolling
  strip can't clip it. Escape closes it before the canvas sees the key.
-->
<script>
  import { actionLabel, SAVED_NOW_MARK, SAVED_NOW_TIP } from '$lib/selection-actions.js';

  /** buildSelectionActions() */
  export let actions = [];
  export let count = 0;
  /** (id, arg) => void */
  export let onAction = () => {};

  let btnEl;
  let menuEl;
  /** { x, y } of the open menu, else null */
  let at = null;
  let volumeOpen = false;

  /** Open at the pointer (the canvas's right-click). */
  export function openAt(e) {
    e.preventDefault();
    volumeOpen = false;
    at = place(e.clientX, e.clientY);
  }

  function toggle() {
    if (at) { at = null; return; }
    volumeOpen = false;
    const r = btnEl.getBoundingClientRect();
    at = place(r.left, r.bottom + 4);
  }

  // Kept on screen: the menu is ~250 × 330 px.
  function place(x, y) {
    return { x: Math.max(8, Math.min(x, window.innerWidth - 258)), y: Math.max(8, Math.min(y, window.innerHeight - 340)) };
  }

  function pick(a, arg) {
    if (a.disabled) return;
    if (a.type === 'submenu') { volumeOpen = !volumeOpen; return; }
    at = null;
    onAction(a.id, a.type === 'check' ? !a.checked : arg);
  }

  function onWindowPointer(e) {
    if (at && !btnEl?.contains(e.target) && !menuEl?.contains(e.target)) at = null;
  }

  function onWindowKey(e) {
    if (!at || e.key !== 'Escape' || e.isComposing) return;
    e.preventDefault();
    at = null;
  }
</script>

<svelte:window
  on:pointerdown={onWindowPointer}
  on:keydown|capture={onWindowKey}
  on:scroll|capture={() => (at = null)}
  on:resize={() => (at = null)}
/>

<button
  type="button"
  class="sm-btn"
  class:open={!!at}
  bind:this={btnEl}
  on:click|stopPropagation={toggle}
  title="Every action for the selected strokes (also right-click the canvas). {SAVED_NOW_MARK} = {SAVED_NOW_TIP}."
  aria-haspopup="menu"
  aria-expanded={!!at}
>More ▾</button>

{#if at}
  <!-- svelte-ignore a11y-click-events-have-key-events -->
  <div class="sm-menu" bind:this={menuEl} style="left: {at.x}px; top: {at.y}px;" role="menu" tabindex="-1" aria-label="Selected strokes"
    on:click|stopPropagation>
    <div class="sm-label">{count > 0 ? `${count} selected ${count === 1 ? 'stroke' : 'strokes'}` : 'No strokes selected'}</div>
    {#each actions as a (a.id + (a.arg ?? ''))}
      {#if a.type === 'sep'}
        <div class="sm-sep"></div>
      {:else if a.type === 'check'}
        <button class="sm-item" role="menuitemcheckbox" aria-checked={a.mixed ? 'mixed' : a.checked} disabled={a.disabled}
          title={a.title} on:click={() => pick(a)}>
          <span>{a.label}</span>
          <span class="sm-n">{a.hint || ''} <span class="sm-box" aria-hidden="true">{a.mixed ? '▣' : a.checked ? '☑' : '☐'}</span></span>
        </button>
      {:else}
        <button class="sm-item" role="menuitem" disabled={a.disabled} title={a.title} on:click={() => pick(a)}
          aria-expanded={a.type === 'submenu' ? volumeOpen : undefined}>
          <span>{actionLabel(a)}</span>
          <span class="sm-n">{a.type === 'submenu' ? (volumeOpen ? '▾' : '▸') : a.hint || ''}</span>
        </button>
        {#if a.type === 'submenu' && volumeOpen}
          {#each a.children as c (c.arg)}
            <button class="sm-item sub" role="menuitem" disabled={c.disabled} on:click={() => pick(c, c.arg)}>{c.label}</button>
          {/each}
        {/if}
      {/if}
    {/each}
    <div class="sm-foot">{SAVED_NOW_MARK} {SAVED_NOW_TIP}; the rest wait for Save</div>
  </div>
{/if}

<style>
  .sm-btn {
    padding: 4px 10px;
    font-size: 0.75rem;
    line-height: 1;
    font-family: inherit;
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    color: var(--text-primary);
    border-radius: 4px;
    cursor: pointer;
    white-space: nowrap;
  }
  .sm-btn:hover, .sm-btn.open { border-color: var(--text-secondary); background: var(--bg-secondary); }
  .sm-menu {
    position: fixed;
    z-index: 1000;
    min-width: 240px;
    padding: 4px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  }
  .sm-label {
    padding: 4px 8px 5px;
    font-size: 0.65rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--text-secondary);
  }
  .sm-item {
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
  .sm-item.sub { padding-left: 22px; }
  .sm-item:hover:not(:disabled) { background: var(--bg-tertiary); }
  .sm-item:disabled { opacity: 0.45; cursor: not-allowed; }
  .sm-n { color: var(--text-secondary); }
  .sm-box { color: var(--text-primary); }
  .sm-sep { height: 1px; margin: 4px 2px; background: var(--border); }
  .sm-foot { padding: 5px 8px 3px; font-size: 0.65rem; color: var(--text-secondary); border-top: 1px solid var(--border); margin-top: 4px; }
</style>
