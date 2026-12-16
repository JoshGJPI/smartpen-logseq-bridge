<!--
  ExportMenu.svelte — the Editor's Export ▾ (SVG / JSON / Markdown / Send to
  LogSeq) for the selected strokes, else the visible ones. Split out of
  StrokeCanvas (v4.0.0); on the top toolbar beside Tags and rotate, since it
  acts on pages, not on the view.
-->
<script>
  import { hasSelection, selectedStrokes, selectionCount } from '$stores/selection.js';
  import { log, openSvgExportDialog } from '$stores';
  import { graphFolderReady } from '$stores/settings.js';
  import { pageNameNow } from '$stores/book-aliases.js';
  import { buildJsonExportData, buildMdExportData } from '$lib/stroke-storage.js';
  import { exportSelectionToGraph } from '$lib/storage/graph-export.js';
  import { plural } from '$lib/plural.js';

  /** The strokes on the shown pages (StrokeCanvas's visibleStrokes). */
  export let visibleStrokes = [];

  let open = false;
  let wrapper;
  let sending = false;

  $: target = $hasSelection ? $selectedStrokes : visibleStrokes;

  function run(fn) {
    open = false;
    if (target.length === 0) {
      log('No strokes to export', 'warning');
      return;
    }
    fn(target);
  }

  function exportSvg(list) {
    openSvgExportDialog(list);
  }

  function exportJson(list) {
    const { exportData, filename } = buildJsonExportData(list);
    download(JSON.stringify(exportData), filename, 'application/json');
  }

  function exportMd(list) {
    for (const { content, filename } of buildMdExportData(list)) download(content, filename, 'text/markdown');
  }

  /**
   * Publish into the LogSeq graph for the JPI Tools plugin. Additive: merges
   * into what that page already has there; transcript text is never included
   * (lib/storage/graph-export.js).
   */
  async function sendToLogseq(list) {
    if (!$graphFolderReady) {
      log('No LogSeq graph folder set — choose one in Settings → LogSeq export', 'warning');
      return;
    }
    sending = true;
    try {
      const { results, orphans } = await exportSelectionToGraph(list);
      if (orphans > 0) log(`${orphans} ${plural(orphans, 'stroke')} skipped — no page info to send them under`, 'warning');
      for (const r of results) {
        if (!r.success) {
          log(`Send to LogSeq failed for ${pageNameNow(r.book, r.pageId)}: ${r.error}`, 'error');
          continue;
        }
        const dup = r.duplicates > 0 ? `, ${r.duplicates} already sent` : '';
        log(`Sent ${pageNameNow(r.book, r.pageId)} to LogSeq: +${r.added} ${plural(r.added, 'stroke')}${dup} — ${r.total} total on page`,
          r.added > 0 ? 'success' : 'info');
      }
    } catch (err) {
      log(`Send to LogSeq failed: ${err.message}`, 'error');
    } finally {
      sending = false;
    }
  }

  function download(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function onWindowClick(e) {
    if (open && wrapper && !wrapper.contains(e.target)) open = false;
  }

  function onWindowKey(e) {
    if (!open || e.key !== 'Escape' || e.isComposing) return;
    e.preventDefault();
    open = false;
  }
</script>

<svelte:window on:click={onWindowClick} on:keydown|capture={onWindowKey} />

<div class="ex" bind:this={wrapper}>
  <button
    class="ex-btn"
    class:active={open}
    on:click|stopPropagation={() => (open = !open)}
    title={$hasSelection ? `Export the ${$selectionCount} selected ${plural($selectionCount, 'stroke')}` : 'Export the visible strokes'}
    aria-haspopup="true"
    aria-expanded={open}
  >Export ▾</button>

  {#if open}
    <div class="ex-menu">
      <div class="ex-label">{$hasSelection ? `${$selectionCount} selected ${plural($selectionCount, 'stroke')}` : 'Visible strokes'}</div>
      <button class="ex-item" on:click={() => run(exportSvg)}>SVG…</button>
      <button class="ex-item" on:click={() => run(exportJson)}>JSON</button>
      <button class="ex-item" on:click={() => run(exportMd)}>Markdown</button>
      <button
        class="ex-item"
        on:click={() => run(sendToLogseq)}
        disabled={sending || !$graphFolderReady}
        title={$graphFolderReady ? 'Send to the LogSeq graph (adds to what\'s already there)' : 'Set a LogSeq graph folder in Settings → LogSeq export first'}
      >{sending ? 'Sending…' : 'Send to LogSeq'}</button>
    </div>
  {/if}
</div>

<style>
  .ex { position: relative; flex-shrink: 0; }
  .ex-btn {
    padding: 4px 10px;
    font-size: 0.75rem;
    font-family: inherit;
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    color: var(--text-primary);
    border-radius: var(--radius);
    cursor: pointer;
    white-space: nowrap;
  }
  .ex-btn:hover, .ex-btn.active { border-color: var(--text-secondary); background: var(--bg-secondary); }
  .ex-menu {
    position: absolute;
    bottom: calc(100% + 6px); /* upward: the bar is the bottom of the Editor */
    right: 0;
    min-width: 190px;
    padding: 5px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-menu);
    z-index: 200;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .ex-label {
    padding: 4px 9px 6px;
    font-size: 12px;
    color: var(--text-secondary);
    border-bottom: 1px solid var(--border);
    margin-bottom: 3px;
  }
  .ex-item {
    display: block;
    width: 100%;
    text-align: left;
    padding: 7px 9px;
    font-size: 0.78rem;
    font-family: inherit;
    background: transparent;
    border: none;
    border-radius: var(--radius);
    color: var(--text-primary);
    cursor: pointer;
  }
  .ex-item:hover:not(:disabled) { background: var(--bg-tertiary); }
  .ex-item:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
