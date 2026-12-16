<!--
  TagSketches.svelte — a tag page's Sketches strip (v3.24.0,
  docs/TRANSCRIPT-STRUCTURE-SPEC.md E.5, the approved mockup): the sketches
  carrying the tag (lib/sketch-search.js sketchesOfTag: a project's or person's
  sketches by block scope, a topic's on its pages), newest first, each a crop
  thumbnail (PageThumb with the line id, only when on screen), its label and
  page. From scan records only: no page is read until a thumbnail is on screen.
  A click opens the reader at the sketch line.
-->
<script>
  import { searchDates, openPageInLibrary, focusReaderLineId, bookAliases, log } from '$stores';
  import { graphFolderReady } from '$stores/settings.js';
  import { showToast } from '$stores/toast.js';
  import { sendSketchToGraph } from '$lib/storage/sketch-graph-send.js';
  import { pageTags, tagInfo, tagBlocks } from '$stores/tags.js';
  import { scopeLines } from '$stores/tag-scope.js';
  import { sketchesOfTag } from '$lib/sketch-search.js';
  import { shortDay } from '$lib/library-home.js';
  import { pageLabel } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import PageThumb from '../viewer/PageThumb.svelte';
  import FoldHeading from './FoldHeading.svelte';

  export let tag;
  /** The scan records carrying the tag. */
  export let records = [];
  /** Folding (v4.0.0, V4-26): the tag page passes its remembered state and a toggle. */
  export let open = true;
  export let onToggle = null;

  $: list = sketchesOfTag(records, tag, {
    pageTags: $pageTags, info: $tagInfo, blocks: $tagBlocks, scopeLines: $scopeLines, dates: $searchDates
  });
  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

  /** Keys of sketches being sent, so a double click sends once. */
  let sending = new Set();

  async function copyMacro(macro) {
    try {
      await navigator.clipboard.writeText(macro);
      return true;
    } catch {
      return false;
    }
  }

  /** `+`: send the sketch's own strokes to the LogSeq graph and copy its renderer block (v4.9.0). */
  async function sendSketch(e) {
    const k = e.key + '#' + e.id;
    if (sending.has(k)) return;
    sending = new Set(sending).add(k);
    const name = `"${e.label}" (${pageLabel(e.record.book, idOf(e.record), $bookAliases)})`;
    try {
      const r = await sendSketchToGraph({ book: e.record.book, pageId: idOf(e.record), lineId: e.id, ready: $graphFolderReady });
      if (!r.ok) {
        log(`Send to LogSeq failed for ${name}: ${r.error}`, 'error');
        showToast({ text: `Send to LogSeq failed: ${r.error}`, kind: 'error' });
        return;
      }
      const copied = await copyMacro(r.macro);
      const sent = r.added > 0
        ? `+${r.added} ${plural(r.added, 'stroke')}${r.duplicates ? `, ${r.duplicates} already sent` : ''}`
        : 'already sent, nothing new';
      log(`Sent sketch ${name} to LogSeq: ${sent}. Block: ${r.macro}`, r.added > 0 ? 'success' : 'info');
      showToast({
        text: `Sent ${name} to LogSeq (${sent}). ${copied ? 'Its block is copied: paste it in LogSeq.' : 'Copy its block to paste it in LogSeq.'}`,
        kind: 'success',
        actions: [{ label: copied ? 'Copy again' : 'Copy block', run: () => copyMacro(r.macro) }],
        ms: 10000
      });
    } catch (err) {
      log(`Send to LogSeq failed for ${name}: ${err.message}`, 'error');
      showToast({ text: `Send to LogSeq failed: ${err.message}`, kind: 'error' });
    } finally {
      const next = new Set(sending);
      next.delete(k);
      sending = next;
    }
  }

  async function openSketch(e) {
    const r = e.record;
    if ((await openPageInLibrary(r.book, idOf(r))) === 'cancelled') return;
    focusReaderLineId(r.book, idOf(r), e.id);
  }
  function when(e) {
    const d = $searchDates.get(e.key);
    return d && d.last ? shortDay(d.last) : '';
  }
</script>

{#if list.length}
  <section class="ts">
    <FoldHeading label="Sketches" count={`${list.length} ${plural(list.length, 'sketch', 'sketches')}`} {open} {onToggle} />
    {#if open}
    <div class="ts-strip">
      {#each list as e (e.key + '#' + e.id)}
        <div class="ts-item">
          <button type="button" class="ts-card" on:click={() => openSketch(e)} title="Open {pageLabel(e.record.book, idOf(e.record), $bookAliases)} at this sketch">
            <PageThumb book={e.record.book} pageId={idOf(e.record)} lineId={e.id} height="96px" />
            <span class="ts-label">{e.label}</span>
            <span class="ts-sub">{pageLabel(e.record.book, idOf(e.record), $bookAliases)}{#if when(e)} · {when(e)}{/if}</span>
          </button>
          {#if $graphFolderReady}
            <button type="button" class="ts-send" disabled={sending.has(e.key + '#' + e.id)}
              on:click={() => sendSketch(e)}
              aria-label="Send {e.label} to LogSeq"
              title="Send this sketch to LogSeq and copy its block (strokes already sent are skipped)">+</button>
          {/if}
        </div>
      {/each}
    </div>
    {/if}
  </section>
{/if}

<style>
  .ts { margin: 22px 0 4px; }
  .ts-strip { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 6px; }
  .ts-item { position: relative; flex: 0 0 132px; display: flex; }
  .ts-send {
    position: absolute; top: 4px; right: 4px; width: 24px; height: 24px; padding: 0;
    border: 1px solid var(--rule); border-radius: 50%; background: var(--paper); color: var(--text-soft);
    font-size: 16px; line-height: 20px; font-weight: 600; cursor: pointer;
    opacity: 0; transition: opacity 0.12s;
  }
  .ts-item:hover .ts-send, .ts-send:focus-visible, .ts-send:disabled { opacity: 1; }
  .ts-send:hover { border-color: var(--attention); color: var(--text); }
  .ts-send:disabled { cursor: progress; color: var(--text-soft); }
  .ts-card {
    flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 3px; padding: 6px;
    border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); text-align: left; cursor: pointer;
  }
  .ts-card:hover { border-color: var(--attention); box-shadow: none; }
  .ts-label { font-size: 13px; font-weight: 600; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ts-sub { font-size: 12px; color: var(--text-soft); }
</style>
