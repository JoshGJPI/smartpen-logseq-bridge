<!--
  DataFolderSettings.svelte: the data folder (a draft box applied on Enter / Use /
  Browse after a verify, V4-01; Open in Explorer; the path is kept in localStorage). The "Allow Claude to
  edit transcripts" switch moved to its own Settings section in v4.0.0 (ClaudeSettings.svelte).
-->
<script>
  import { dataRoot, dataFolderReady, dataFolderStatusText, setDataFolderStatus, log } from '$stores';
  import { pickFolder, isAvailable, openInExplorer } from '$lib/storage/local-store.js';
  import { resetForDataFolder } from '$lib/storage/refresh.js';
  import { verifyFolderDraft, folderApplyPlan } from '$lib/folder-draft.js';
  import { folderResultLine } from '$lib/settings-results.js';
  import FolderPathField from './FolderPathField.svelte';

  /** Out (bind it): the path box holds a folder not applied yet (V4-16: Settings asks before closing). */
  export let pending = false;

  let isChecking = false;
  /** The last check's line under the box (V4-15). */
  let result = null;

  function basename(p) {
    if (!p) return '';
    const m = p.split(/[\\/]/).filter(Boolean);
    return m[m.length - 1] || p;
  }

  async function handleBrowse() {
    try {
      const picked = await pickFolder();
      if (picked) await useFolder(picked);
    } catch (err) {
      log(`Folder picker failed: ${err.message}`, 'error');
    }
  }

  /**
   * Verify a typed or picked folder, then (only if it answers) make it the live data folder and drop
   * everything read from the old one (V4-01: the box is a draft; the store changes only here).
   */
  async function useFolder(path) {
    if (isChecking) return;
    isChecking = true;
    try {
      const t0 = performance.now();
      const res = await verifyFolderDraft(path, $dataRoot, isAvailable);
      result = folderResultLine(res, performance.now() - t0);
      const plan = folderApplyPlan(res, { live: $dataRoot, wasReady: $dataFolderReady });
      if (!res.ok) {
        if (res.reason === 'error') log(`Verify failed: ${res.error}`, 'error');
        else if (res.reason === 'missing') log(`Data folder not accessible: ${res.path}${plan.status ? '' : ' (not applied)'}`, 'warning');
        // The live folder gone missing reads so; a failed draft leaves the live folder's status alone.
        if (plan.status === 'missing') setDataFolderStatus(false, 'Folder: missing');
        else if (plan.status === 'error') setDataFolderStatus(false, 'Folder: error');
        return;
      }
      if (plan.setRoot) $dataRoot = res.path;
      // Ready BEFORE the reset: resetForDataFolder() only reloads volumes, scan and timeline for a ready folder.
      setDataFolderStatus(true, `Folder: ${basename(res.path)}`);
      if (plan.reset) {
        try {
          await resetForDataFolder();
        } catch (err) {
          log(`Could not load the new data folder: ${err.message}`, 'error');
        }
      }
      log(`Data folder ready: ${res.path}`, 'success');
    } finally {
      isChecking = false;
    }
  }

  async function handleOpen() {
    try {
      await openInExplorer($dataRoot);
    } catch (err) {
      log(`Open-in-Explorer failed: ${err.message}`, 'error');
    }
  }
</script>

<div class="folder-settings">
  <FolderPathField
    id="dataRoot"
    label="Data folder"
    live={$dataRoot}
    busy={isChecking}
    placeholder="C:\Users\you\Documents\stroke-data"
    {result}
    bind:pending
    on:use={(e) => useFolder(e.detail)}
  />

<div class="status-row">
    <span class="status-dot" class:ready={$dataFolderReady} class:warn={!$dataFolderReady}></span>
    <span class="status-text">{$dataFolderStatusText}</span>
  </div>

  <div class="button-group">
    <button class="btn btn-secondary" on:click={handleBrowse}>
      Browse…
    </button>
    <button class="btn btn-secondary" on:click={handleOpen} disabled={!$dataFolderReady}>
      Open in Explorer
    </button>
  </div>

  <p class="hint">
    Pages are saved to <code>&lt;folder&gt;/pages/B{`{book}`}/P{`{page}`}.json</code>.
    The app never touches version control.
  </p>

</div>

<style>
  .folder-settings {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .status-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.85rem;
    color: var(--text-secondary, #a0a0a0);
  }
  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #888;
    flex-shrink: 0;
  }
  .status-dot.ready { background: var(--success, #4ade80); }
  .status-dot.warn  { background: var(--accent, #e94560); }
  .button-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .hint {
    font-size: 0.75rem;
    color: var(--text-secondary, #a0a0a0);
    margin: 0;
    line-height: 1.4;
  }
  .hint code {
    background: rgba(255,255,255,0.06);
    padding: 1px 4px;
    border-radius: 3px;
    font-size: 0.9em;
  }
</style>
