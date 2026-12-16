<!--
  CanvasSearch.svelte — find a page among the ones currently on the canvas.

  Deliberately NOT the same thing as Transcripts → Search in the left panel.
  That one searches every saved page on disk to decide what to *load*; this one
  searches only what is already loaded, to decide where to *look*. With a dozen
  pages spread across the canvas, "which one mentions the footing schedule?" is
  a navigation question, and the answer is a pan, not an import.

  Matches on the notebook name, the page number, and the transcript text.
  Transcripts come from memory either way — fresh MyScript results, or the
  `transcriptionText` the metadata-only scan already carries for saved pages —
  so typing here never touches disk.

  `collapsible` (v4.11.0, the Editor's one title row): a 🔍 button until it is
  clicked or focused (Ctrl F), and again once the box is left empty.
-->
<script>
  import { createEventDispatcher, onDestroy, tick } from 'svelte';
  import Icon from '../ui/Icon.svelte';
  import { pages, pageTranscriptionsArray, savedPages, bookAliases } from '$stores';
  import { buildIndex, search } from '$lib/canvas-search.js';
  import CanvasSearchResults from './CanvasSearchResults.svelte';

  const dispatch = createEventDispatcher();

  /** Bound out so text view can highlight the same term on the page. */
  export let term = '';
  /** Draw only the 🔍 until used. */
  export let collapsible = false;

  let expanded = false;
  $: showBox = !collapsible || expanded || !!query;

  let query = '';
  $: term = query.trim();

  let isOpen = false;
  let activeIndex = 0;
  let inputEl;
  let wrapper;
  // One entry per page on the canvas, with whatever transcript text we hold for
  // it (lib/canvas-search.js). Built from `$pages` rather than the page filter, so
  // a page hidden by the filter is still findable — the result then reveals it.
  $: index = buildIndex($pages, $pageTranscriptionsArray, $savedPages, $bookAliases);

  $: results = search(index, query);

  $: if (query.trim()) {
    isOpen = true;
    activeIndex = 0;
  }

  function choose(result) {
    dispatch('goto', result);
    isOpen = false;
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (query) {
        query = '';
        isOpen = false;
      } else {
        inputEl?.blur();
      }
      return;
    }
    if (!results.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % results.length;
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + results.length) % results.length;
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(results[activeIndex]);
    }
  }

  function handleWindowClick(event) {
    if (isOpen && wrapper && !wrapper.contains(event.target)) isOpen = false;
  }

  /** Called by the parent so the toolbar / Ctrl+F can jump here. */
  export async function focus() {
    if (!showBox) {
      expanded = true;
      await tick();
    }
    inputEl?.focus();
    inputEl?.select();
  }

  function onBlur() {
    if (!query) expanded = false;
  }

  onDestroy(() => { isOpen = false; });
</script>

<svelte:window on:click={handleWindowClick} />

{#if !showBox}
  <button
    class="cs-open"
    on:click={focus}
    disabled={index.length === 0}
    title={index.length === 0 ? 'No pages on the canvas yet' : 'Find a page on the canvas by name or transcript (Ctrl F)'}
    aria-label="Find page on canvas"
  ><Icon name="search" size={15} /></button>
{:else}
<div class="canvas-search" class:slim={collapsible} bind:this={wrapper}>
  <span class="cs-icon" aria-hidden="true"><Icon name="search" size={14} /></span>
  <input
    bind:this={inputEl}
    bind:value={query}
    type="text"
    placeholder="Find page on canvas…"
    aria-label="Find a page on the canvas by name or transcript"
    disabled={index.length === 0}
    title={index.length === 0
      ? 'No pages on the canvas yet'
      : `Search the ${index.length} page${index.length !== 1 ? 's' : ''} on the canvas`}
    on:keydown={handleKeydown}
    on:focus={() => { if (query.trim()) isOpen = true; }}
    on:blur={onBlur}
  />
  {#if query}
    <button class="cs-clear" on:click={() => { query = ''; isOpen = false; focus(); }} title="Clear search" aria-label="Clear search">✕</button>
  {/if}

  {#if isOpen && query.trim()}
    <CanvasSearchResults
      {results}
      {activeIndex}
      {query}
      indexLength={index.length}
      on:hover={(e) => (activeIndex = e.detail)}
      on:choose={(e) => choose(e.detail)}
    />
  {/if}
</div>
{/if}

<style>
  .canvas-search {
    position: relative;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    min-width: 170px;
    max-width: 240px;
    flex: 0 1 auto;
  }

  .cs-open {
    display: inline-flex;
    color: var(--text-soft);
    padding: 5px 8px;
    font-size: 12px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    cursor: pointer;
    flex-shrink: 0;
  }
  .cs-open:hover:not(:disabled) { border-color: var(--accent); }
  .cs-open:disabled { opacity: 0.4; cursor: not-allowed; }

  /* In a row that folds to fit, the open box gives way before anything is pushed off. */
  .canvas-search.slim { min-width: 110px; max-width: 220px; flex: 0 1 220px; }

  .canvas-search:focus-within {
    border-color: var(--accent);
  }

  .cs-icon {
    display: inline-flex;
    color: var(--text-soft);
    flex-shrink: 0;
  }

  .canvas-search input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    color: var(--text-primary);
    font-size: 0.75rem;
    padding: 2px 0;
  }

  .canvas-search input::placeholder {
    color: var(--text-secondary);
  }

  .canvas-search input:disabled {
    cursor: not-allowed;
  }

  .cs-clear {
    background: none;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    font-size: 12px;
    padding: 0 2px;
    flex-shrink: 0;
  }

  .cs-clear:hover {
    color: var(--text-primary);
  }

</style>
