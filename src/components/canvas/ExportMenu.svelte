<!--
  ExportMenu.svelte — the Editor's Export ▾ (SVG / JSON / Markdown / Send to
  LogSeq) for the selected strokes, else the visible ones. Split out of
  StrokeCanvas (v4.0.0). At the right end of the bar under the canvas, so its
  menu opens upward.
-->
<script>
  import { hasSelection, selectedStrokes, selectionCount } from '$stores/selection.js';
  import { log, openSvgExportDialog } from '$stores';
  import { graphFolderReady } from '$stores/settings.js';
  import { pageNameNow } from '$stores/book-aliases.js';
  import { buildJsonExportData, buildMdExportData } from '$lib/stroke-storage.js';
  import { exportSelectionToGraph } from '$lib/storage/graph-export.js';
  import { plural } from '$lib/plural.js';
  import Icon from '../ui/Icon.svelte';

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

<div class="eb-pop" bind:this={wrapper}>
  <button
    class="eb-btn"
    class:on={open}
    on:click|stopPropagation={() => (open = !open)}
    title={$hasSelection ? `Export the ${$selectionCount} selected ${plural($selectionCount, 'stroke')}` : 'Export the visible strokes'}
    aria-haspopup="true"
    aria-expanded={open}
  >Export<Icon name="down" size={14} /></button>

  {#if open}
    <div class="eb-menu up right">
      <div class="eb-label">{$hasSelection ? `${$selectionCount} selected ${plural($selectionCount, 'stroke')}` : 'Visible strokes'}</div>
      <button class="eb-item" on:click={() => run(exportSvg)}>SVG…</button>
      <button class="eb-item" on:click={() => run(exportJson)}>JSON</button>
      <button class="eb-item" on:click={() => run(exportMd)}>Markdown</button>
      <button
        class="eb-item"
        on:click={() => run(sendToLogseq)}
        disabled={sending || !$graphFolderReady}
        title={$graphFolderReady ? 'Send to the LogSeq graph (adds to what\'s already there)' : 'Set a LogSeq graph folder in Settings → LogSeq export first'}
      >{sending ? 'Sending…' : 'Send to LogSeq'}</button>
    </div>
  {/if}
</div>

