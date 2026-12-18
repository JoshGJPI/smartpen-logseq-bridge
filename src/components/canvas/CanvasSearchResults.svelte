<!--
  CanvasSearchResults.svelte — the result dropdown under CanvasSearch's input.

  Presentational: the parent owns the query, the results and the active row.
  Events: `hover` (row index under the mouse) and `choose` (a result).
-->
<script>
  import { createEventDispatcher } from 'svelte';

  export let results = [];
  export let activeIndex = 0;
  export let query = '';
  export let indexLength = 0;

  const dispatch = createEventDispatcher();
</script>

<div class="cs-results" role="listbox">
  {#if results.length === 0}
    <div class="cs-empty">
      Nothing on the canvas matches “{query}”.
      <span class="cs-empty-hint">Searching {indexLength} page{indexLength !== 1 ? 's' : ''} on the canvas — use Transcripts → Search for pages not open here.</span>
    </div>
  {:else}
    {#each results as result, i (result.pageKey)}
      <button
        class="cs-result"
        class:active={i === activeIndex}
        role="option"
        aria-selected={i === activeIndex}
        on:mouseenter={() => dispatch('hover', i)}
        on:click={() => dispatch('choose', result)}
      >
        <span class="cs-result-head">
          <span class="cs-label">{result.label}</span>
          <span class="cs-meta">
            {#if result.hits > 0}{result.hits} hit{result.hits !== 1 ? 's' : ''} · {/if}{result.strokeCount} strokes
          </span>
        </span>
        {#if result.snippet}
          <span class="cs-snippet"
            >{result.snippet.before}<mark>{result.snippet.match}</mark>{result.snippet.after}</span
          >
        {:else if !result.text}
          <span class="cs-snippet cs-none">No transcript for this page</span>
        {/if}
      </button>
    {/each}
  {/if}
</div>

<style>
  .cs-results {
    position: absolute;
    top: calc(100% + 5px);
    left: 0;
    width: 340px;
    max-height: 320px;
    overflow-y: auto;
    padding: 4px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-dialog);
    z-index: 300;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .cs-result {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 100%;
    text-align: left;
    padding: 7px 9px;
    background: transparent;
    border: none;
    border-radius: var(--radius);
    cursor: pointer;
    font-family: inherit;
  }

  .cs-result.active {
    background: var(--bg-tertiary);
  }

  .cs-result-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 10px;
  }

  .cs-label {
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .cs-meta {
    font-size: 12px;
    color: var(--text-secondary);
    white-space: nowrap;
    flex-shrink: 0;
  }

  .cs-snippet {
    font-size: 12px;
    line-height: 1.45;
    color: var(--text-secondary);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .cs-snippet mark {
    background: var(--highlight);
    color: var(--text);
    border-radius: 2px;
    padding: 0 1px;
  }

  .cs-none {
    font-style: italic;
    color: var(--text-soft);
  }

  .cs-empty {
    padding: 12px 10px;
    font-size: 0.75rem;
    color: var(--text-secondary);
    line-height: 1.5;
  }

  .cs-empty-hint {
    display: block;
    margin-top: 5px;
    font-size: 12px;
    opacity: 0.8;
  }
</style>
