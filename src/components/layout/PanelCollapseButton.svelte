<!--
  PanelCollapseButton.svelte: the left panel's ‹ (fold to the rail, also Ctrl L and `[`), shared by the
  tab row and the single-tab heading (v4.0.0, V4-23).
-->
<script>
  import { toggleLeftPanel } from '$stores';

  /** In the heading (no tab underline to line up with). */
  export let inHeading = false;
</script>

<button class="collapse-btn" class:in-heading={inHeading} on:click={toggleLeftPanel}
  title="Collapse the panel  (Ctrl L or [ )" aria-label="Collapse the panel" aria-expanded="true">
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
</button>

<style>
  .collapse-btn {
    margin: 0 0 -2px auto; padding: 0 8px; display: inline-flex; align-items: center; background: transparent;
    border: none; border-bottom: 2px solid transparent; color: var(--text-secondary); cursor: pointer;
  }
  .collapse-btn.in-heading { margin-bottom: 0; padding: 2px 6px; border-bottom: none; }
  .collapse-btn:hover { color: var(--text-primary); }
</style>
