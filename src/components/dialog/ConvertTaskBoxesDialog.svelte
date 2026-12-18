<!--
  ConvertTaskBoxesDialog.svelte — Settings → Maintenance → Convert task boxes… (on the dialog shell since v4.0.0)

  The one-off conversion of pages transcribed before task boxes were parsed
  (v3.3.0): `☐ Call Troy` stored as text becomes `Call Troy` with TODO state.
  Opening it only reads: pages whose scan text can hold a marker are read and
  planned (`lib/storage/convert-task-boxes.js`), and the preview lists every
  line it would change. Nothing is written until Convert. Each page is then read
  again, converted from what is on disk now, and written through savePage();
  the reading views are refreshed once at the end.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { get } from 'svelte/store';
  import { savedPages, log, viewerDirty } from '$stores';
  import { getPage, savePage } from '$lib/storage/local-store.js';
  import { refreshAfterSave } from '$lib/storage/refresh.js';
  import {
    mightHaveTaskBoxes, planPageConversion, applyPageConversion, summarizeConversion
  } from '$lib/storage/convert-task-boxes.js';
  import { compareBookKeys } from '$lib/volumes.js';
  import { bookAliases, pageNameNow } from '$stores/book-aliases.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import Dialog from './Dialog.svelte';

  export let open = false;

  const dispatch = createEventDispatcher();

  /** 'idle' | 'planning' | 'ready' | 'writing' | 'done' */
  let phase = 'idle';
  let plans = [];
  let summary = summarizeConversion([]);
  let result = null;

  $: if (open && phase === 'idle') plan();

  async function plan() {
    phase = 'planning';
    const candidates = get(savedPages).filter((r) => mightHaveTaskBoxes(r.transcriptionText));
    const next = [];
    for (const r of candidates) {
      try {
        const doc = await getPage(r.book, r.pageId);
        const p = planPageConversion(doc);
        if (p.changes.length || p.conflicts.length) next.push({ book: r.book, pageId: r.pageId, ...p });
      } catch (err) {
        log(`Convert task boxes: could not read ${pageNameNow(r.book, r.pageId)}: ${err.message}`, 'error');
      }
    }
    next.sort((a, b) => compareBookKeys(a.book, b.book)
      || a.pageId.localeCompare(b.pageId, undefined, { numeric: true }));
    plans = next;
    summary = summarizeConversion(plans);
    phase = 'ready';
  }

  async function convert() {
    phase = 'writing';
    const written = [];
    let lines = 0, skipped = 0, failed = 0;
    for (const p of plans) {
      if (!p.changes.length) continue;
      try {
        const doc = await getPage(p.book, p.pageId);
        if (!doc) throw new Error('page not found');
        const r = applyPageConversion(doc, p.changes);
        skipped += r.skipped;
        if (!r.applied) continue;
        await savePage(p.book, p.pageId, r.doc);
        lines += r.applied;
        written.push({ book: p.book, pageId: p.pageId });
      } catch (err) {
        failed++;
        log(`Convert task boxes: ${pageNameNow(p.book, p.pageId)} failed: ${err.message}`, 'error');
      }
    }
    if (written.length) await refreshAfterSave(written);
    result = { lines, pages: written.length, skipped, failed };
    log(`Converted ${lines} task line${lines === 1 ? '' : 's'} on ${written.length} page${written.length === 1 ? '' : 's'}`
      + (skipped ? `, ${skipped} skipped (changed since the preview)` : '')
      + (failed ? `, ${failed} page${failed === 1 ? '' : 's'} failed` : ''), failed ? 'warning' : 'success');
    phase = 'done';
  }

  function close() {
    if (phase === 'planning' || phase === 'writing') return;
    open = false;
    phase = 'idle';
    plans = [];
    result = null;
    dispatch('close');
  }

  const label = (checked) => (checked ? 'DONE' : 'TODO');
  $: conflictRows = plans.flatMap((p) => p.conflicts.map((c) => ({ book: p.book, pageId: p.pageId, ...c })));
</script>

{#if open}
  <Dialog title="Convert task boxes in saved transcripts" width="760px" maxHeight="80vh"
    busy={phase === 'planning' || phase === 'writing'} on:close={close}>
    <div>
      {#if phase === 'planning'}
        <p class="note">Reading transcripts…</p>
      {:else if phase === 'done' && result}
        <p class="note">
          Converted {result.lines} line{result.lines === 1 ? '' : 's'} on {result.pages} page{result.pages === 1 ? '' : 's'}.
          {#if result.skipped}{result.skipped} skipped because the line changed since the preview.{/if}
          {#if result.failed}{result.failed} page{result.failed === 1 ? '' : 's'} failed; see the Activity Log.{/if}
        </p>
      {:else if summary.lines === 0 && !conflictRows.length}
        <p class="note">No saved transcript has a task box left in its text.</p>
      {:else}
        <p class="note">
          Found {summary.lines} task line{summary.lines === 1 ? '' : 's'} on {summary.pages} page{summary.pages === 1 ? '' : 's'}
          whose box is still part of the text ({summary.todo} TODO, {summary.done} DONE). The box moves into the line's
          state; the rest of each transcript is untouched.
        </p>
        <ul class="rows">
          {#each summary.rows as r (r.book + '/' + r.pageId + '/' + r.lineId)}
            <li>
              <span class="where" title={pageKeyLabel(r.book, r.pageId)}>{pageLabel(r.book, r.pageId, $bookAliases)}</span>
              <span class="tag" class:done={r.checked}>{label(r.checked)}</span>
              <span class="old" title={r.oldText}>{r.oldText}</span>
              <span class="arrow">→</span>
              <span class="new" title={r.newText}>{r.newText}</span>
            </li>
          {/each}
        </ul>
        {#if conflictRows.length}
          <p class="note">
            Left alone: {conflictRows.length} line{conflictRows.length === 1 ? '' : 's'} already marked the other way.
            The state set earlier is kept and the box stays in the text, so you can see they disagree.
          </p>
          <ul class="rows">
            {#each conflictRows as r (r.book + '/' + r.pageId + '/' + r.lineId)}
              <li>
                <span class="where" title={pageKeyLabel(r.book, r.pageId)}>{pageLabel(r.book, r.pageId, $bookAliases)}</span>
                <span class="tag" class:done={r.checked}>{label(r.checked)}</span>
                <span class="old" title={r.text}>{r.text}</span>
              </li>
            {/each}
          </ul>
        {/if}
      {/if}
    </div>

    <svelte:fragment slot="footer">
      {#if $viewerDirty && phase === 'ready' && summary.lines}
        <span class="dlg-foot-note warn">Save or discard the open transcript edit first.</span>
      {/if}
      {#if phase === 'done' || phase === 'planning' || summary.lines === 0}
        <button class="dlg-btn" on:click={close} disabled={phase === 'planning'}>Close</button>
      {:else}
        <button class="dlg-btn" on:click={close} disabled={phase === 'writing'}>Cancel</button>
        <button class="dlg-btn primary" on:click={convert} disabled={phase !== 'ready' || $viewerDirty}>
          {phase === 'writing' ? 'Converting…' : `Convert ${summary.lines} line${summary.lines === 1 ? '' : 's'}`}
        </button>
      {/if}
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .note { margin: 0 0 10px; color: var(--text-secondary); line-height: 1.45; }
  .warn { color: var(--warning); }
  .rows {
    list-style: none; margin: 0 0 14px; padding: 0; font-size: 12px;
    border: 1px solid var(--border); border-radius: var(--radius);
  }
  .rows li {
    display: grid; grid-template-columns: minmax(90px, 140px) 48px minmax(0, 1fr) auto minmax(0, 1fr); gap: 8px;
    align-items: baseline; padding: 5px 10px; border-top: 1px solid var(--border);
  }
  .rows li:first-child { border-top: none; }
  .where { color: var(--text-secondary); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .old { color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .new { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .arrow { color: var(--text-secondary); }
  .tag {
    font-size: 12px; font-weight: 600; text-align: center; padding: 1px 4px; border-radius: var(--radius);
    background: var(--bg-secondary); color: var(--text-primary);
  }
  .tag.done { color: var(--success); }
</style>
