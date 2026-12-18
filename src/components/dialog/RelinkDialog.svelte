<!--
  RelinkDialog.svelte — Relink one page (v3.21.0, spec B.4). Mounted once in
  App; opens on `relinkTarget` (stores/relink.js: the reader's Relink…, or a
  page the bulk run queued for review).

  Opened with `again` (the page's ⋯ → Relink again… on a page already linked) it
  asks first; every other guard still applies. Opened with `ids` (the Editor's
  selection ⋯ → Relink selection…) it sends only those strokes, never from the
  cache; on a page already linked, lines this pass doesn't link read "not in this
  selection" (they keep their ink).
  Decorative ink the run held back (underlines, boxes, circles) is listed with
  "Not text (never sent to MyScript)", ticked by default; either way it is saved unlinked. Opening it reads the page and the
  cached MyScript run. Without one it asks
  before sending (one request of the free tier's 2,000 a month). The review
  shows the counts and RelinkRows; Save writes yBounds, stroke links, the word
  fixes taken and any leftover ink's choice in one save
  (stores/relink.js saveRelink → savePageToFolder({ relink })). Text, order,
  indent and task state are never changed. While open it holds the page like a
  transcript editor (`transcriptEditorHold()`), so Claude's edits and other
  writers stand down, and a page written since its run is sent again.

  Beside the table, the page's ink (PageInk, v3.27.0): hovering a row lights the
  strokes the save would give that row's MyScript line(s) (lib/relink-plan.js
  `relinkInk`, the save's own rule); hovering a count lights every row of that
  kind, and the held-back line its underlines, boxes and circles.

  v4.0.0 (V4-28): the counts are chips (RelinkCounts); once any leftover row is
  marked Sketch, one Sketch label field names the sketch line
  (`decisions.sketchLabel`); the button says Save, with what it writes beside it
  (lib/relink.js saveSummary: "Writes 14 links · 2 word fixes · 1 added to #7").
  The first explanation before sending is RelinkIntro.
-->
<script>
  import { onDestroy } from 'svelte';
  import { relinkTarget, closeRelink, getRelinkRun, trySaveRelink } from '$stores/relink.js';
  import { confirmDiscard } from '$stores/confirm.js';
  import MyScriptBanner from '../transcription/MyScriptBanner.svelte';
  import { transcriptEditorHold } from '$stores/viewer.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { pageLabel } from '$utils/formatting.js';
  import { classifyRelink, defaultDecisions, decisionsChanged, buildRelinkSpec, reviewCounts, saveSummary, NO_LINKS, afterRelinkSave } from '$lib/relink.js';
  import { isTrustworthyTranscript } from '$lib/viewer/ink-text.js';
  import { relinkInk, newLinePreview } from '$lib/relink-plan.js';
  import Dialog from './Dialog.svelte';
  import RelinkRows from './RelinkRows.svelte';
  import RelinkCounts from './RelinkCounts.svelte';
  import RelinkIntro from './RelinkIntro.svelte';
  import PageInk from '../viewer/PageInk.svelte';

  /** 'again' | 'loading' | 'ask' | 'sending' | 'review' | 'saving' | 'done' | 'error' */
  let phase = 'loading';
  let error = '';
  let target = null;
  let run = null;
  let model = null;
  let decisions = null;
  let cached = false;
  let opened = null;
  let staleNote = '';
  /** The page was already linked (a selection pass then keeps the ink it doesn't send). */
  let trusted = false;
  /** The page's stored strokes and, per MyScript line, the ones the save would link (relinkInk). */
  let pageStrokes = [];
  /** The page's stored lines, for where new lines would go (newLinePreview, v3.30.0). */
  let storedLines = [];
  let ink = null;
  /** What the preview lights: { key, ids } (a row, a count, the held-back ink), or null. */
  let lit = null;

  // Opening the dialog must not count as an editor on the page for its own guards,
  // so the hold is taken only once the run is loaded (relinkRefusal ran by then).
  const hold = transcriptEditorHold();
  onDestroy(() => hold.release());

  $: target = $relinkTarget;
  $: key = target ? `${target.book}:${target.pageId}` : null;
  $: if (key !== opened) start(key);

  async function start(k) {
    opened = k;
    hold.set(null, false);
    run = model = decisions = null;
    pageStrokes = [];
    ink = lit = null;
    trusted = false;
    error = staleNote = '';
    if (!k) return;
    // A page already linked: ask first (the reader's "Relink again…").
    if (target.again) { phase = 'again'; return; }
    phase = 'loading';
    await load(false);
  }

  async function load(send) {
    const { book, pageId } = target;
    const k = opened;
    phase = send ? 'sending' : 'loading';
    let got;
    try {
      got = await getRelinkRun(book, pageId, { send, again: !!target.again, ids: target.ids || null });
    } catch (e) {
      // Already in plain words (stores/relink.js sendToMyScript); the banner says it too.
      got = { ok: false, error: e.message };
    }
    if (k !== opened) return;
    if (!got.ok) {
      phase = got.needsSend ? 'ask' : 'error';
      error = got.needsSend ? '' : got.error;
      return;
    }
    run = got.run;
    cached = got.cached;
    trusted = isTrustworthyTranscript(got.doc);
    model = classifyRelink(got.doc.transcript.lines, run.lines);
    pageStrokes = got.doc.strokes || [];
    storedLines = got.doc.transcript.lines || [];
    ink = relinkInk(got.doc, run);
    lit = null;
    decisions = defaultDecisions(model);
    hold.set(k, true);
    phase = 'review';
  }

  async function save() {
    const { book, pageId } = target;
    phase = 'saving';
    // Our own hold would refuse the save; nothing else can take the page while we're saving.
    hold.set(null, false);
    let next = afterRelinkSave(null);
    try {
      next = afterRelinkSave(await trySaveRelink(book, pageId, buildRelinkSpec(run, model, decisions), { again: !!target.again, ids: target.ids || null }));
    } finally {
      // Never left on 'saving' (close() refuses while saving): done, ask again, or back to review.
      phase = next.phase;
      error = next.error;
      staleNote = next.staleNote;
    }
    if (next.close) { close(); return; }
    if (next.phase === 'review') hold.set(opened, true);
  }

  function close() {
    if (phase === 'sending' || phase === 'saving') return;
    hold.set(null, false);
    closeRelink();
  }

  // Escape and ✕ (the shell's close; the backdrop only when nothing changed) ask before dropping review choices (V4-02); Cancel closes at once.
  async function requestClose() {
    if (phase === 'review' && decisionsChanged(model, decisions)) {
      const note = selection ? '' : ' The MyScript reading stays cached.';
      const ok = await confirmDiscard(`Your choices in this review (word fixes, new lines, links) won't be saved.${note}`,
        { title: 'Discard this review?' });
      if (!ok) return;
    }
    close();
  }

  // Counts as the choices stand (lib/relink.js reviewCounts), for the chips; what Save writes, for the footer.
  $: c = model && decisions ? reviewCounts(model, decisions) : null;
  $: summary = model && decisions ? saveSummary(model, decisions) : '';
  // Where each new line goes and at what indent, as the save will place it.
  $: newPlaces = model && decisions && run ? newLinePreview(storedLines, buildRelinkSpec(run, model, decisions)) : new Map();
  // Save links nothing to ink → refused (it would mark the page linked with all ink unlinked).
  $: nLinked = c ? c.linked : 0;
  $: selection = !!(target && target.ids);
  $: wide = !!model && (phase === 'review' || phase === 'saving');
  // On a page already linked, a selection pass leaves the other lines (and their ink) as they are.
  $: noinkLabel = selection && trusted ? 'not in this selection' : 'no ink';

  // Stroke ids of a row: every MyScript line it takes (a line merged by hand takes several).
  function rowIds(r) {
    if (!ink || !r) return [];
    const js = r.msAll && r.msAll.length ? r.msAll : r.ms != null ? [r.ms] : [];
    return js.flatMap((j) => ink.byMs[j] || []);
  }
  function hoverRow(r) {
    lit = r ? { key: r.lineId || `ms${r.ms}`, ids: rowIds(r) } : null;
  }
  function hoverKind(types) {
    lit = types && model ? { key: null, ids: model.rows.filter((r) => types.includes(r.type)).flatMap(rowIds) } : null;
  }
  function hoverHeld(on) {
    lit = on && ink ? { key: null, ids: ink.heldBack } : null;
  }
  $: litSet = lit ? new Set(lit.ids) : null;
  $: highlight = litSet ? { strokes: pageStrokes.filter((s) => s && litSet.has(s.id)) } : null;
  $: litNote = !lit ? 'Hover a row to see its ink'
    : lit.ids.length ? `${lit.ids.length} stroke${lit.ids.length === 1 ? '' : 's'}` : 'No ink for this row';

</script>

{#if target}
  <Dialog
    title={`Relink ${selection ? 'selection on ' : ''}${pageLabel(target.book, target.pageId, $bookAliases)}`}
    width={wide ? '1400px' : '1040px'}
    class={wide ? 'relink-wide' : ''}
    busy={phase === 'sending' || phase === 'saving'}
    dirty={phase === 'review' && !!model && decisionsChanged(model, decisions)}
    on:close={requestClose}
  >
    <div class="wrap">
      <MyScriptBanner where="Relink" />
      {#if phase === 'again'}
        <p class="note">This page's ink is already linked. Relink it again? Lines and task state are kept.</p>
      {:else if phase === 'loading'}
        <p class="note">Reading the page…</p>
      {:else if phase === 'ask' || phase === 'sending'}
        {#if staleNote}<p class="note warn">{staleNote}</p>{/if}
        <RelinkIntro count={selection ? target.ids.length : null} {trusted} />
        <p class="note">It uses one MyScript request (the free tier allows 2,000 a month).</p>
      {:else if phase === 'error'}
        <p class="note warn">{error}</p>
      {:else if model}
        <RelinkCounts {c} {noinkLabel} {cached} {run} bind:decisions disabled={phase === 'saving'}
          onHoverKind={hoverKind} onHoverHeld={hoverHeld} />
        {#if c.sketch}
          <label class="sk">Sketch label for {c.sketch} row{c.sketch === 1 ? '' : 's'}:
            <input type="text" bind:value={decisions.sketchLabel} placeholder="Sketch" disabled={phase === 'saving'}
              title="The one sketch line these rows become; empty = Sketch (rename it later in the reader)" /></label>
        {/if}
        {#if error}<p class="note warn">{error}</p>{/if}
        <div class="review">
          <div class="table"><RelinkRows {model} {noinkLabel} {newPlaces} bind:decisions disabled={phase === 'saving'} onHover={hoverRow} hot={lit && lit.key} /></div>
          <div class="ink">
            <PageInk book={target.book} pageId={target.pageId} strokes={pageStrokes} {highlight} />
            <span class="ink-note">{litNote}</span>
          </div>
        </div>
      {/if}
    </div>

    <svelte:fragment slot="footer">
      {#if phase === 'review' || phase === 'saving'}
        <span class="dlg-foot-note" class:warn={!nLinked}>{!nLinked ? NO_LINKS + '.' : summary}</span>
        <button class="dlg-btn" on:click={close} disabled={phase === 'saving'}>Cancel</button>
        <button class="dlg-btn primary" on:click={save} disabled={phase === 'saving' || !nLinked}>{phase === 'saving' ? 'Saving…' : 'Save'}</button>
      {:else if phase === 'again'}
        <button class="dlg-btn" on:click={close}>Cancel</button>
        <button class="dlg-btn primary" on:click={() => load(false)}>Relink again</button>
      {:else if phase === 'ask' || phase === 'sending'}
        <button class="dlg-btn" on:click={close} disabled={phase === 'sending'}>Cancel</button>
        <button class="dlg-btn primary" on:click={() => load(true)} disabled={phase === 'sending'}>{phase === 'sending' ? 'Sending…' : 'Send to MyScript'}</button>
      {:else}
        <button class="dlg-btn" on:click={close}>Close</button>
      {/if}
    </svelte:fragment>
  </Dialog>
{/if}

<style>
  /* The review: table and ink side by side, as tall as the window allows. */
  :global(.dlg.relink-wide) { height: 86vh; }
  .wrap { display: flex; flex-direction: column; min-height: 0; height: 100%; }
  .review { flex: 1; min-height: 0; display: flex; gap: 12px; }
  .table { flex: 1; overflow-y: auto; min-height: 0; border: 1px solid var(--border); border-radius: var(--radius); }
  .ink { position: relative; flex: 0 0 34%; display: flex; min-height: 0; border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
  .ink-note {
    position: absolute; left: 8px; bottom: 6px; padding: 1px 6px; border-radius: var(--radius);
    background: color-mix(in srgb, var(--paper) 85%, transparent); color: var(--text-soft); font-size: 12px; pointer-events: none;
  }
  .note { margin: 0 0 10px; color: var(--text-secondary); font-size: 0.85rem; line-height: 1.45; }
  .warn { color: var(--warning); }
  .sk { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; font-size: 0.82rem; color: var(--text-secondary); }
  .sk input {
    width: 220px; padding: 3px 8px; font-size: 0.82rem; border-radius: var(--radius);
    border: 1px solid var(--border); background: var(--bg-secondary); color: var(--text-primary);
  }
</style>
