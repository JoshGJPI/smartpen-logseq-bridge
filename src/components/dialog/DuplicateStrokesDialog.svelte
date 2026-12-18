<!--
  DuplicateStrokesDialog.svelte — Settings → Maintenance → Clean up duplicate strokes… (v3.18.0)

  Strokes on one page that share an id (`s{startTime}`). Opening it only reads:
  the pages the capture-date index flags (`pagesWithDuplicateStrokes`) are read
  and planned (`lib/storage/duplicate-strokes.js`), and the preview lists every
  extra copy. An exact copy is removed; a different stroke is kept under the next
  free millisecond, or removed if its box is ticked. Nothing is written until
  Clean up. Each page is then read again, cleaned from what is on disk now (a page
  that changed since the preview is skipped) and written through savePage(); the
  reading views are refreshed once at the end.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { get } from 'svelte/store';
  import { log } from '$stores';
  import { timelineIndex, loadTimeline } from '$stores/timeline.js';
  import { pagesWithDuplicateStrokes } from '$stores/duplicate-strokes.js';
  import { getPage, savePage } from '$lib/storage/local-store.js';
  import { refreshAfterSave } from '$lib/storage/refresh.js';
  import { planDuplicateCleanup, cleanPageDoc } from '$lib/storage/duplicate-strokes.js';
  import { bookAliases, pageNameNow } from '$stores/book-aliases.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
  import Dialog from './Dialog.svelte';

  export let open = false;

  const dispatch = createEventDispatcher();

  /** 'idle' | 'planning' | 'ready' | 'writing' | 'done' */
  let phase = 'idle';
  /** @type {Array<{book:string, pageId:string, copies:Array}>} */
  let plans = [];
  /** `${book}/${pageId}/${index}` of different strokes the user chose to remove */
  let removeChosen = new Set();
  let result = null;

  $: if (open && phase === 'idle') plan();

  async function plan() {
    phase = 'planning';
    if (!get(timelineIndex)) await loadTimeline({ silent: true });
    const next = [];
    for (const r of get(pagesWithDuplicateStrokes)) {
      try {
        const doc = await getPage(r.book, r.pageId);
        const copies = planDuplicateCleanup(doc && doc.strokes);
        if (copies.length) {
          const times = new Map((doc.strokes || []).map((s, i) => [i, s.startTime]));
          next.push({ book: r.book, pageId: r.pageId,
            copies: copies.map((c) => ({ ...c, startTime: times.get(c.index) })) });
        }
      } catch (err) {
        log(`Duplicate strokes: could not read ${pageNameNow(r.book, r.pageId)}: ${err.message}`, 'error');
      }
    }
    plans = next;
    removeChosen = new Set();
    phase = 'ready';
  }

  const rowKey = (p, c) => `${p.book}/${p.pageId}/${c.index}`;

  function toggleRemove(key, on) {
    const next = new Set(removeChosen);
    if (on) next.add(key); else next.delete(key);
    removeChosen = next;
  }

  async function clean() {
    phase = 'writing';
    const written = [];
    let removed = 0, reIded = 0, skipped = 0, failed = 0;
    for (const p of plans) {
      try {
        const doc = await getPage(p.book, p.pageId);
        if (!doc) throw new Error('page not found');
        const copies = p.copies.map((c) => (removeChosen.has(rowKey(p, c)) ? { ...c, action: 'remove' } : c));
        const r = cleanPageDoc(doc, copies);
        skipped += r.skipped;
        if (!r.removed && !r.reIded) continue;
        await savePage(p.book, p.pageId, r.doc);
        removed += r.removed;
        reIded += r.reIded;
        written.push({ book: p.book, pageId: p.pageId });
      } catch (err) {
        failed++;
        log(`Duplicate strokes: ${pageNameNow(p.book, p.pageId)} failed: ${err.message}`, 'error');
      }
    }
    if (written.length) await refreshAfterSave(written);
    result = { removed, reIded, pages: written.length, skipped, failed };
    log(`Duplicate strokes: removed ${removed}, kept ${reIded} under a new id, on ${written.length} page${written.length === 1 ? '' : 's'}`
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

  function clock(ms) {
    if (!Number.isFinite(ms)) return '';
    const d = new Date(ms);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' '
      + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      + '.' + String(d.getMilliseconds()).padStart(3, '0');
  }

  $: total = plans.reduce((n, p) => n + p.copies.length, 0);
</script>

{#if open}
  <Dialog title="Clean up duplicate strokes" width="680px" busy={phase === 'planning' || phase === 'writing'}
    dirty={removeChosen.size > 0} on:close={close}>
    {#if phase === 'planning'}
      <p class="note">Reading pages…</p>
    {:else if phase === 'done' && result}
      <p class="note">
        Removed {result.removed} and kept {result.reIded} under a new id, on {result.pages} page{result.pages === 1 ? '' : 's'}.
        {#if result.skipped}{result.skipped} skipped because the page changed since the preview.{/if}
        {#if result.failed}{result.failed} page{result.failed === 1 ? '' : 's'} failed; see the Activity Log.{/if}
      </p>
    {:else if total === 0}
      <p class="note">No page has two strokes with the same id.</p>
    {:else}
      <p class="note">
        {total} stroke{total === 1 ? '' : 's'} on {plans.length} page{plans.length === 1 ? '' : 's'} share an id with an
        earlier stroke. A delete or edit by id would hit both, and the Editor shows only the first. The first stroke
        keeps the id. An exact copy is removed. A different stroke is real ink: it is kept 1 ms later under its own id,
        unless you tick Remove.
      </p>
      <ul class="rows">
        {#each plans as p (p.book + '/' + p.pageId)}
          {#each p.copies as c (rowKey(p, c))}
            <li>
              <span class="where" title={pageKeyLabel(p.book, p.pageId)}>{pageLabel(p.book, p.pageId, $bookAliases)}</span>
              <span class="when" title={c.id}>{clock(c.startTime)}</span>
              {#if c.exact}
                <span class="what">Exact copy ({c.pointCount} points)</span>
                <span class="action">Remove</span>
              {:else}
                <span class="what">Different stroke ({c.pointCount} points; the first has {c.keptPointCount})</span>
                <label class="action">
                  <input type="checkbox" checked={removeChosen.has(rowKey(p, c))}
                    on:change={(e) => toggleRemove(rowKey(p, c), e.currentTarget.checked)} />
                  Remove
                </label>
              {/if}
            </li>
          {/each}
        {/each}
      </ul>
    {/if}

    <svelte:fragment slot="footer">
      {#if phase === 'done' || phase === 'planning' || total === 0}
        <button class="dlg-btn" on:click={close} disabled={phase === 'planning'}>Close</button>
      {:else}
        <button class="dlg-btn" on:click={close} disabled={phase === 'writing'}>Cancel</button>
        <button class="dlg-btn danger" on:click={clean} disabled={phase !== 'ready'}>
          {phase === 'writing' ? 'Cleaning…' : `Clean up ${total} stroke${total === 1 ? '' : 's'}`}
        </button>
      {/if}
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  .note { margin: 0 0 10px; color: var(--text-secondary); line-height: 1.45; }
  .rows {
    list-style: none; margin: 0 0 6px; padding: 0; font-size: 12px;
    border: 1px solid var(--border); border-radius: var(--radius); max-height: 50vh; overflow: auto;
  }
  .rows li {
    display: grid; grid-template-columns: minmax(90px, 140px) 150px minmax(0, 1fr) auto; gap: 8px;
    align-items: baseline; padding: 5px 10px; border-top: 1px solid var(--border);
  }
  .rows li:first-child { border-top: none; }
  .where, .when { color: var(--text-secondary); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .what { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .action { display: flex; align-items: center; gap: 4px; }
</style>
