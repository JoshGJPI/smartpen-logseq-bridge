<!--
  SettingsButton.svelte: the header's ⚙ (v4.0.0; replaces SettingsDropdown's popover). Opens the
  Settings modal (settings/SettingsModal.svelte, V4-16). Two dots: amber while the data folder isn't
  ready (nothing can be read or saved), red while errors have been logged since the Activity log was
  last opened (V4-15: stores/ui.js unreadLogErrors; red wins).

  Also mounts MaintenanceDialogs (the Maintenance tools' dialogs and the full Activity log), outside the
  modal so they outlive it, and after it, so the log drawn over Settings is on top.
-->
<script>
  import SettingsModal from '../settings/SettingsModal.svelte';
  import MaintenanceDialogs from '../settings/MaintenanceDialogs.svelte';
  import { dataFolderReady } from '$stores/settings.js';
  import { settingsOpen, openSettings, unreadLogErrors } from '$stores/ui.js';
  import { plural } from '$lib/plural.js';

  let gearBtn;
  let wasOpen = false;

  // Focus back on ⚙ when the modal closes.
  $: {
    if (wasOpen && !$settingsOpen) gearBtn?.focus();
    wasOpen = $settingsOpen;
  }

  $: title = $unreadLogErrors
    ? `Settings: ${$unreadLogErrors} new ${plural($unreadLogErrors, 'error')} in the Activity log`
    : $dataFolderReady ? 'Settings' : 'Settings: the data folder is not ready';
</script>

<button
  bind:this={gearBtn}
  type="button"
  class="settings-btn"
  aria-haspopup="dialog"
  aria-expanded={$settingsOpen}
  on:click={() => openSettings()}
  {title}
  aria-label={title}
>
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 1v6m0 6v6m5.2-13.2l-4.2 4.2m0 6l4.2 4.2M23 12h-6m-6 0H1m13.2 5.2l-4.2-4.2m0-6l-4.2-4.2"/>
  </svg>
  {#if $unreadLogErrors}
    <span class="dot err" aria-hidden="true"></span>
  {:else if !$dataFolderReady}
    <span class="dot warn" aria-hidden="true"></span>
  {/if}
</button>

{#if $settingsOpen}
  <SettingsModal />
{/if}
<MaintenanceDialogs />

<style>
  .settings-btn {
    position: relative; display: flex; align-items: center; justify-content: center; width: 32px; height: 30px;
    border-radius: 7px; cursor: pointer; transition: all 0.15s; background: transparent;
    color: var(--text-secondary); border: 1px solid transparent;
  }
  .settings-btn:hover { background: var(--bg-secondary); border-color: var(--border); color: var(--text-primary); }
  .dot { position: absolute; top: 3px; right: 4px; width: 8px; height: 8px; border-radius: 50%; }
  .dot.warn { background: var(--warning); box-shadow: 0 0 6px rgba(251, 191, 36, 0.8); }
  .dot.err { background: var(--error); box-shadow: 0 0 6px rgba(239, 68, 68, 0.8); }
</style>
