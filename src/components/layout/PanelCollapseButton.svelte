<!--
  PanelCollapseButton.svelte: the left panel's ‹ (fold to the rail, also Ctrl L and `[`), shared by the
  tab row and the single-tab heading (v4.0.0, V4-23).
-->
<script>
  import { toggleLeftPanel } from '$stores';
  import Icon from '../ui/Icon.svelte';
</script>

<button class="collapse-btn" on:click={toggleLeftPanel}
  title="Collapse the panel  (Ctrl L or [ )" aria-label="Collapse the panel" aria-expanded="true">
  <Icon name="hide" />
</button>

<style>
  .collapse-btn {
    margin-left: auto; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; padding: 0;
    border: none; border-radius: var(--radius); background: none; color: var(--text-soft); cursor: pointer;
  }
  .collapse-btn:hover { color: var(--text); background: var(--hover); }
</style>
