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
  import Icon from '../ui/Icon.svelte';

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
  <Icon name="settings" size={20} />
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
    position: relative; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; padding: 0;
    border: none; border-radius: var(--radius); background: none; color: var(--text-soft); cursor: pointer;
  }
  .settings-btn:hover { background: var(--hover); color: var(--text); }
  .dot { position: absolute; top: 3px; right: 3px; width: 9px; height: 9px; border: 1.5px solid var(--page); border-radius: 50%; }
  .dot.warn { background: var(--cover); }
  .dot.err { background: var(--error); }
</style>
