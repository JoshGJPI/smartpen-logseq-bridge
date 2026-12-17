<!--
  TagSuggestionQueue.svelte — every unreviewed project-number suggestion in
  the Library, grouped by number (v3.1.0 page tags; mockup 6), reached from
  the home's Suggestions (n) entry.

  Each group: the number, how many pages, the first source line, and its
  pages' thumbnails (click opens the page; the corner tick leaves a page out).
  Tag all n adds the number to the ticked pages in one write; Dismiss all
  stops suggesting it on them. Re-check transcripts reruns the pass from
  scratch. Suggestions come from stored transcripts (stores/tag-suggestions.js),
  never a page read.
-->
<script>
  import { onDestroy } from 'svelte';
  import { savedPages, isScanning, searchRecords, bookAliases } from '$stores';
  import { addTagToPages, dismissSuggestion, pageTags } from '$stores/tags.js';
  import { keysWithout } from '$lib/tag-change.js';
  import { dataFolderReady } from '$stores/settings.js';
  import {
    pendingSuggestions, suggestionsFound, suggestionScan, ensureSuggestionScan, cancelSuggestionScan
  } from '$stores/tag-suggestions.js';
  import { groupSuggestions } from '$lib/tag-suggestions.js';
  import { splitSuggestionLine } from '$lib/tags.js';
  import { notebookName, pageLabel } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import PageThumb from '../viewer/PageThumb.svelte';
  import TagChip from './TagChip.svelte';
  import MarginPage from '../ui/MarginPage.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import SolidButton from '../ui/SolidButton.svelte';
  import Icon from '../ui/Icon.svelte';

  /** (record) => void */
  export let onOpen = () => {};

  /** tag → Set of page keys left out of Tag all / Dismiss all */
  let excluded = {};

  $: if ($savedPages && !$isScanning) ensureSuggestionScan();
  $: groups = groupSuggestions($pendingSuggestions, $suggestionsFound, $searchRecords);
  $: pageCount = $pendingSuggestions.size;

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));
  // `$:` so a names bump (a new Vol 2 relabels Vol 1) redraws the markup that calls it (v3.32.0).
  $: nameOf = (book) => notebookName(book, $bookAliases);

  // Pages ticked that the action would change (V4-09: a page already tagged doesn't count).
  function ticked(g, ex, pages) {
    const out = ex[g.tag] || new Set();
    return keysWithout(pages, g.keys.filter((k) => !out.has(k)), g.tag);
  }

  // After Tag all / Dismiss all the pages left out are back in (V4-09: they stayed out, as "Tag all 0").
  async function act(g, keys, fn) {
    await fn(keys, g.tag);
    if (excluded[g.tag]) {
      const { [g.tag]: _, ...rest } = excluded;
      excluded = rest;
    }
  }

  function toggle(tag, key) {
    const s = new Set(excluded[tag] || []);
    if (s.has(key)) s.delete(key);
    else s.add(key);
    excluded = { ...excluded, [tag]: s };
  }

  onDestroy(() => {
    if ($suggestionScan.running) cancelSuggestionScan();
  });
</script>

<div class="sq"><MarginPage margin={48}><div class="sq-in">
  <div class="sq-head">
    <h2>Suggested project numbers</h2>
    {#if groups.length}<span class="sq-sum">{pageCount} {plural(pageCount, 'page')} · {groups.length} {plural(groups.length, 'number')}</span>{/if}
    <span class="grow"></span>
    {#if $suggestionScan.running}
      <span class="sq-prog" role="status">Checking transcripts {$suggestionScan.done} / {$suggestionScan.total}…</span>
      <TextButton on:click={cancelSuggestionScan}>Stop</TextButton>
    {:else}
      <TextButton icon="refresh" disabled={!$dataFolderReady || $isScanning} on:click={() => ensureSuggestionScan({ force: true })}>Re-check transcripts</TextButton>
    {/if}
  </div>
  <p class="sq-note">Numbers like P2026-141 and 2327-018, and PRELIMINARY written in capitals, found in transcripts. Nothing is tagged until you choose; a dismissed number stays dismissed for that page (Library › Manage tags can reset them).</p>

  {#if !groups.length}
    <div class="sq-empty">
      {#if $suggestionScan.running}Checking transcripts…{:else}All caught up. New suggestions appear after you transcribe more pages.{/if}
    </div>
  {:else}
    <div class="sq-list">
      {#each groups as g (g.tag)}
        {@const keys = ticked(g, excluded, $pageTags)}
        {@const parts = g.source ? splitSuggestionLine(g.source, 110) : null}
        <section class="sq-row" aria-label="Suggested {g.tag}">
          <div class="sq-main">
            <div class="sq-title"><TagChip tag={g.tag} suggested /><span>{g.pages.length} {plural(g.pages.length, 'page')}</span></div>
            {#if parts}<div class="ev">{parts.before}<b>{parts.match}</b>{parts.after}</div>{/if}
            <div class="sq-pages">
              {#each g.pages as r, i (g.keys[i])}
                {@const out = excluded[g.tag] && excluded[g.tag].has(g.keys[i])}
                <div class="sq-page" class:out>
                  <button type="button" class="sq-thumb" title="Open {pageLabel(r.book, idOf(r), $bookAliases)}" on:click={() => onOpen(r)}>
                    <PageThumb book={r.book} pageId={idOf(r)} height="78px" />
                  </button>
                  <button type="button" class="sq-tick" aria-pressed={!out} aria-label="Include P{idOf(r)}" title={out ? 'Include this page' : 'Leave this page out'} on:click={() => toggle(g.tag, g.keys[i])}>{#if !out}<Icon name="check" size={15} />{/if}</button>
                  <span class="sq-lab"><b>P{idOf(r)}</b>{nameOf(r.book)}</span>
                </div>
              {/each}
            </div>
          </div>
          <div class="sq-acts">
            <SolidButton kind="outline" small disabled={!keys.length || !$dataFolderReady} on:click={() => act(g, keys, addTagToPages)}>Tag all {keys.length}</SolidButton>
            <TextButton tone="soft" disabled={!keys.length || !$dataFolderReady} on:click={() => act(g, keys, dismissSuggestion)}>Dismiss all</TextButton>
          </div>
        </section>
      {/each}
    </div>
  {/if}
</div></MarginPage></div>

<style>
.sq { flex: 1; min-height: 0; overflow-y: auto; }
  .sq-in { padding: 16px 24px 32px calc(var(--margin-col) + 24px); }
  .sq-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 14px; }
  h2 { font-size: 23px; font-weight: 600; line-height: 36px; }
  .sq-sum, .sq-prog { font-size: 13.5px; color: var(--text-soft); }
  .grow { flex: 1; }
  .sq-note { max-width: 78ch; margin: 2px 0 12px; font-size: 13px; color: var(--text-soft); }
  .sq-empty { padding: 20px 0; color: var(--text-soft); font-size: 14px; }
  .sq-list { margin-left: -24px; border-top: 1px solid var(--rule); }
  .sq-row { display: grid; grid-template-columns: 1fr auto; gap: 14px; padding: 12px 0 12px 24px; border-bottom: 1px solid var(--rule); }
  .sq-main { min-width: 0; }
  .sq-title { display: flex; align-items: center; gap: 12px; font-size: 13px; color: var(--text-soft); }
  .sq-title :global(.tg.tg) { font-size: 16px; }
  .ev { margin-top: 6px; font-size: 13.5px; color: var(--text-soft); }
  .ev b { color: var(--text); font-weight: 600; }
  .sq-pages { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
  .sq-page { position: relative; width: 84px; font-size: 12px; color: var(--text-soft); }
  .sq-page.out .sq-thumb { opacity: 0.35; }
  .sq-thumb { display: block; width: 100%; padding: 0; border: 1px solid var(--rule); background: var(--paper); cursor: pointer; overflow: hidden; }
  .sq-thumb:hover { border-color: var(--link); }
  .sq-thumb :global(.thumb) { padding: 3px; }
  .sq-tick {
    position: absolute; top: 4px; left: 4px; display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; padding: 0;
    border: 1.5px solid var(--link); border-radius: var(--radius); background: var(--link); color: var(--paper); cursor: pointer;
  }
  .sq-page.out .sq-tick { border-color: var(--text-soft); background: var(--paper); }
  .sq-lab { display: block; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.35; }
  .sq-lab b { display: block; font-family: var(--font-mono); font-size: 13px; color: var(--text); font-weight: 700; }
  .sq-acts { display: flex; flex-direction: column; align-items: stretch; gap: 4px; }
</style>
