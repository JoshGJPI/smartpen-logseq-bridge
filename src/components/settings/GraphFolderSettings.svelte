<!--
  GraphFolderSettings.svelte — LogSeq graph target for stroke export.

  Picks the LogSeq graph root that "Send to LogSeq" writes into as JPI Tools
  plugin assets (PageDoc + smartpen-index.json). Mirrors DataFolderSettings
  (a draft box applied on Enter / Use / Browse after a verify, V4-01;
  Open in Explorer); the folder picker, availability check,
  and open-in-explorer IPC are reused as-is.

  There is deliberately no "publish on save" toggle: export is an explicit,
  additive, per-selection action so the graph stays a curated book of sketches
  rather than a full mirror of the notebook.
-->
<script>
  import {
    graphRoot,
    graphFolderReady,
    graphFolderStatusText,
    setGraphFolderStatus,
    log
  } from '$stores';
  import { pickFolder, isAvailable, openInExplorer } from '$lib/storage/local-store.js';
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
    const parts = p.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] || p;
  }

  async function handleBrowse() {
    try {
      const picked = await pickFolder();
      if (picked) await useFolder(picked);
    } catch (err) {
      log(`Graph folder picker failed: ${err.message}`, 'error');
    }
  }

  /** Verify, then apply (V4-01: the box is a draft, never the live graph folder). */
  async function useFolder(path) {
    if (isChecking) return;
    isChecking = true;
    try {
      const t0 = performance.now();
      const res = await verifyFolderDraft(path, $graphRoot, isAvailable);
      result = folderResultLine(res, performance.now() - t0);
      if (!res.ok) {
        if (res.reason === 'error') log(`Graph verify failed: ${res.error}`, 'error');
        else if (res.reason === 'missing') log(`Graph folder not accessible: ${res.path}`, 'warning');
        // The live graph folder gone missing reads so; a failed draft leaves its status alone.
        const plan = folderApplyPlan(res, { live: $graphRoot, wasReady: $graphFolderReady });
        if (plan.status) setGraphFolderStatus(false, plan.status === 'error' ? 'Graph: error' : 'Graph: missing');
        return;
      }
      if (res.apply) $graphRoot = res.path;
      setGraphFolderStatus(true, `Graph: ${basename(res.path)}`);
      log(`LogSeq graph folder ready: ${res.path}`, 'success');
    } finally {
      isChecking = false;
    }
  }

  async function handleOpen() {
    try {
      await openInExplorer($graphRoot);
    } catch (err) {
      log(`Open-in-Explorer failed: ${err.message}`, 'error');
    }
  }
</script>

<div class="folder-settings">
  <FolderPathField
    id="graphRoot"
    label="LogSeq graph folder"
    live={$graphRoot}
    busy={isChecking}
    placeholder="C:\Users\you\Documents\my-logseq-graph"
    {result}
    bind:pending
    on:use={(e) => useFolder(e.detail)}
  />

  <div class="status-row">
    <span class="status-dot" class:ready={$graphFolderReady} class:warn={!$graphFolderReady}></span>
    <span class="status-text">{$graphFolderStatusText}</span>
  </div>

  <div class="button-group">
    <button class="btn btn-secondary" on:click={handleBrowse}>
      Browse…
    </button>
    <button class="btn btn-secondary" on:click={handleOpen} disabled={!$graphFolderReady}>
      Open in Explorer
    </button>
  </div>

  <p class="hint">
    Target for <strong>Send to LogSeq</strong>. Strokes you send are written to
    <code>&lt;graph&gt;/assets/storages/logseq-plugin-jpi-tools/</code> (a PageDoc
    asset per page + <code>smartpen-index.json</code>) so the JPI Tools plugin can
    render them.
  </p>
  <p class="hint">
    Sending is additive: each send adds to what that page already has in the
    graph, so you can send sketches one at a time. Transcript text is never
    sent. Your data folder stays the complete notebook;
    the graph only gets what you send it.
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
