<!--
  SettingsModal.svelte: Settings as a sectioned modal (v4.0.0, V4-16, decision D5; was the gear's
  400 px popover, header/SettingsDropdown.svelte).

  A section list on the left, each with its one-line status (lib/settings-sections.js), the section on
  the right. The section last shown is remembered (stores/ui.js settingsSection). Every section stays
  mounted while Settings is open (only the chosen one is shown), so a half-typed folder survives a
  switch; closing with one asks first (confirmDiscard), and the backdrop doesn't close then.
  Escape and ✕ close (Dialog.svelte). Sections render flat (SettingsSection's SETTINGS_FLAT context).
  Maintenance is MaintenanceSettings, unchanged: its tools close Settings and open their own dialog;
  its Activity Log button shows this modal's Activity log section instead.
-->
<script>
  import { get } from 'svelte/store';
  import { setContext } from 'svelte';
  import Dialog from '../dialog/Dialog.svelte';
  import DataFolderSettings from './DataFolderSettings.svelte';
  import GraphFolderSettings from './GraphFolderSettings.svelte';
  import MyScriptSettings from './MyScriptSettings.svelte';
  import MaintenanceSettings from './MaintenanceSettings.svelte';
  import SketchStyleSettings from './SketchStyleSettings.svelte';
  import ThemePicker from './ThemePicker.svelte';
  import PenSettings from './PenSettings.svelte';
  import ClaudeSettings from './ClaudeSettings.svelte';
  import ActivityLogSection from './ActivityLogSection.svelte';
  import BooksTab from '../books/BooksTab.svelte';
  import { SETTINGS_FLAT } from './SettingsSection.svelte';
  import {
    hasMyScriptCredentials, rememberedPen, isScanning, knownBookIds, sketchProfileSummary
  } from '$stores';
  import {
    logMessages, unreadLogErrors, settingsSection, setSettingsSection, closeSettings,
    showActivityLogDialog, openShortcuts
  } from '$stores/ui.js';
  import { dataRoot, dataFolderReady, graphFolderReady, graphRoot, allowClaudeEdits, allowClaudeProjectDetails } from '$stores/settings.js';
  import { pagesWithDuplicateStrokes } from '$stores/duplicate-strokes.js';
  import { confirmDiscard } from '$stores/confirm.js';
  import { theme } from '$stores/theme.js';
  import { THEMES } from '$lib/theme.js';
  import { rescanLibrary } from '$lib/storage/rescan.js';
  import { ncodeBookOf } from '$lib/volumes.js';
  import { SETTINGS_SECTIONS, sectionStatuses } from '$lib/settings-sections.js';
  import { problemCount } from '$lib/activity-log.js';

  setContext(SETTINGS_FLAT, true);

  let dataPending = false;
  let graphPending = false;
  $: dirty = dataPending || graphPending;

  $: notebooks = new Set([...$knownBookIds].map(ncodeBookOf).filter((b) => b != null)).size;
  $: statuses = sectionStatuses({
    penName: $rememberedPen?.deviceName || ($rememberedPen?.deviceId ? 'a pen' : ''),
    notebooks,
    dataReady: $dataFolderReady, dataRoot: $dataRoot,
    keysSet: $hasMyScriptCredentials,
    graphReady: $graphFolderReady, graphRoot: $graphRoot,
    claudeEdits: $allowClaudeEdits,
    claudeProjects: $allowClaudeProjectDetails,
    pressureInk: $sketchProfileSummary,
    theme: THEMES.find((t) => t.id === $theme)?.label,
    duplicates: $pagesWithDuplicateStrokes.reduce((n, p) => n + p.duplicateStrokes, 0),
    problems: problemCount($logMessages),
    unread: $unreadLogErrors
  });
  $: current = SETTINGS_SECTIONS.find((s) => s.id === $settingsSection) || SETTINGS_SECTIONS[0];

  async function requestClose() {
    // The full Activity log opened over Settings takes its own Escape; this one stays.
    if (get(showActivityLogDialog)) return;
    if (dirty && !(await confirmDiscard('A folder you typed has not been applied yet. Close Settings and drop it?'))) return;
    closeSettings();
  }

  /**
   * MaintenanceSettings' onClose: its tools open a modal of their own, so Settings closes under them;
   * its Activity Log button shows the log here instead of over a closed panel.
   */
  function onMaintenanceClose() {
    if (get(showActivityLogDialog)) {
      showActivityLogDialog.set(false);
      setSettingsSection('log');
      return;
    }
    closeSettings();
  }
</script>

<Dialog title="Settings" width="900px" maxHeight="90vh" {dirty} class="settings-dlg" on:close={requestClose}>
  <div class="settings">
    <nav class="nav" aria-label="Settings sections">
      {#each SETTINGS_SECTIONS as s (s.id)}
        {@const st = statuses[s.id]}
        <button type="button" class="nav-item" class:on={s.id === current.id} aria-current={s.id === current.id ? 'true' : undefined}
          on:click={() => setSettingsSection(s.id)}>
          <span class="nav-label">{s.label}</span>
          {#if st && st.text}<span class="nav-status" class:warn={st.warn} title={st.text}>{st.text}</span>{/if}
        </button>
      {/each}
      <button type="button" class="nav-keys" on:click={openShortcuts}>Keyboard shortcuts <kbd>?</kbd></button>
    </nav>

    <section class="pane" aria-label={current.title || current.label}>
      <h3 class="pane-title">{current.title || current.label}</h3>

      <div hidden={current.id !== 'pen'}><PenSettings /></div>
      <div hidden={current.id !== 'notebooks'}><BooksTab /></div>
      <div hidden={current.id !== 'data'}>
        <DataFolderSettings bind:pending={dataPending} />
        <button type="button" class="s-btn rescan" on:click={rescanLibrary} disabled={$isScanning || !$dataFolderReady}
          title="Read every page in the data folder again (after copying pages in from elsewhere)">
          {$isScanning ? 'Scanning…' : 'Rescan data folder'}
        </button>
      </div>
      <div hidden={current.id !== 'handwriting'}><MyScriptSettings /></div>
      <div hidden={current.id !== 'logseq'}><GraphFolderSettings bind:pending={graphPending} /></div>
      <div hidden={current.id !== 'claude'}><ClaudeSettings /></div>
      <div hidden={current.id !== 'display'}>
        <ThemePicker />
        <p class="lead">How Pressure ink is drawn in every view (the Library, the Timeline and the Editor). Never changes what is saved.</p>
        <SketchStyleSettings />
      </div>
      <div hidden={current.id !== 'maintenance'}><MaintenanceSettings onClose={onMaintenanceClose} /></div>
      <div hidden={current.id !== 'log'}><ActivityLogSection visible={current.id === 'log'} /></div>
    </section>
  </div>
</Dialog>

<style>
  .settings { display: flex; height: min(74vh, 700px); margin: -12px -16px; }
  .nav {
    flex: 0 0 210px; display: flex; flex-direction: column; gap: 2px; padding: 10px 8px;
    border-right: 1px solid var(--border); background: var(--bg-secondary); overflow-y: auto;
  }
  .nav-item {
    display: flex; flex-direction: column; align-items: flex-start; gap: 1px; width: 100%; padding: 6px 10px;
    border: none; border-radius: var(--radius); background: transparent; color: var(--text-primary); font: inherit;
    text-align: left; cursor: pointer;
  }
  .nav-item:hover { background: var(--hover); }
  .nav-item.on { background: var(--selected-bg); box-shadow: inset 2px 0 0 var(--selected-line); }
  .nav-label { font-size: 0.88rem; font-weight: 500; }
  .nav-status {
    max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    font-size: 12px; color: var(--text-secondary);
  }
  .nav-status.warn { color: var(--warning); }
  .nav-keys {
    margin-top: auto; padding: 6px 10px; border: none; background: none; color: var(--text-secondary);
    font: inherit; font-size: 0.78rem; text-align: left; cursor: pointer;
  }
  .nav-keys:hover { color: var(--text-primary); }
  .nav-keys kbd {
    padding: 0 4px; border: 1px solid var(--border); border-radius: 3px; font: inherit; font-size: 12px;
  }
  .pane { flex: 1; min-width: 0; padding: 14px 18px; overflow: auto; }
  .pane-title { margin: 0 0 12px; font-size: 1rem; font-weight: 600; }
  .lead { margin: 0 0 12px; font-size: 0.8rem; color: var(--text-secondary); }
  .s-btn {
    margin-top: 12px; padding: 7px 14px; border-radius: var(--radius); font: inherit; font-size: 0.85rem; cursor: pointer;
    background: var(--bg-tertiary); color: var(--text-primary); border: 1px solid var(--border);
  }
  .s-btn:hover:not(:disabled) { background: var(--border); }
  .s-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  @media (max-width: 700px) {
    .settings { flex-direction: column; height: auto; }
    .nav { flex: none; flex-direction: row; flex-wrap: wrap; border-right: none; border-bottom: 1px solid var(--border); }
    .nav-item { width: auto; }
  }
</style>
