<!--
  TextTabs.svelte: plain text tabs in the slab face with an orange underline on the current one.

  Props:
    items     [{ id, label, badge?, badgeLabel?, title?, disabled? }]; `badge` is a small count after the label (0 or
              null shows none), `badgeLabel` what a screen reader hears instead of the bare number
    value     the current id
    onSelect  (id) => void; also called for the current tab (Library uses that to go home)
    label     aria-label of the group
    kind      'nav' (destinations: aria-current="page") | 'tabs' (role="tab" with aria-selected)
    size      'page' (18 px, the header) | 'panel' (16 px, a side panel)
  Slot `end`: anything after the tabs, on the same line.
-->
<script>
  export let items = [];
  export let value = null;
  export let onSelect = () => {};
  export let label = '';
  export let kind = 'tabs';
  export let size = 'page';
</script>

<div class="text-tabs size-{size}" role={kind === 'nav' ? 'navigation' : 'tablist'} aria-label={label}>
  {#each items as t (t.id)}
    <button
      type="button"
      class:on={t.id === value}
      role={kind === 'nav' ? undefined : 'tab'}
      aria-selected={kind === 'nav' ? undefined : t.id === value}
      aria-current={kind === 'nav' && t.id === value ? 'page' : undefined}
      disabled={t.disabled}
      title={t.title}
      on:click={() => onSelect(t.id)}
    >
      <!-- The bold width is always reserved, so the row doesn't shift when the current tab changes. -->
      <span class="lbl" data-text={t.label}>{t.label}</span>
      {#if t.badge}<span class="badge" aria-label={t.badgeLabel}>{t.badge}</span>{/if}
    </button>
  {/each}
  <slot name="end" />
</div>

<style>
  .text-tabs { display: flex; align-items: stretch; gap: 28px; }
  .text-tabs.size-panel { gap: 18px; }
  button {
    display: inline-flex; align-items: center; gap: 6px; padding: 15px 0 10px; border: none; border-bottom: 3px solid transparent; background: none;
    font-family: var(--font-head); font-size: 18px; font-weight: 500; line-height: 1.3; color: var(--text-soft);
    white-space: nowrap; cursor: pointer;
  }
  .size-panel button { padding: 8px 0 4px; font-size: 16px; }
  button:hover:not(:disabled) { color: var(--text); }
  button.on { color: var(--text); font-weight: 700; border-bottom-color: var(--cover); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:focus-visible { outline-offset: -2px; }
  .lbl { display: inline-grid; }
  .lbl::after { content: attr(data-text) / ''; height: 0; overflow: hidden; visibility: hidden; font-weight: 700; }
  .badge { font-family: var(--font-body); font-size: 12.5px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--text-soft); }
  .on .badge { color: var(--text); }
</style>
