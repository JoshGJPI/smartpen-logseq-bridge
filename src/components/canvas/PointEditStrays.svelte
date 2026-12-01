<!--
  PointEditStrays.svelte — the "suspect points" section of PointEditPanel: the
  count, Select / Snap all / Delete all, and the clickable list of stray points.

  Presentational. Events: `select`, `snap`, `delete` (the three bulk actions)
  and `focus` (a listed point, detail = the stray entry). The panel does the work.
-->
<script>
  import { createEventDispatcher } from 'svelte';
  import { pointEditStrokes, strayPoints, selectedPoints } from '$stores/point-edit.js';
  import { formatPointCoords, pointKey, strokeDots } from '$lib/point-edit.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { pageLabel } from '$utils/formatting.js';

  const dispatch = createEventDispatcher();

  // Long stray lists are collapsed to keep the panel out of the drawing.
  const MAX_LISTED = 12;

  $: listedStrays = $strayPoints.slice(0, MAX_LISTED);

  /** Describe where a point sits, e.g. "JPI Dotted · P124 · point 1/57". */
  function describe(entry, aliases) {
    const stroke = $pointEditStrokes.find(e => e.strokeIndex === entry.strokeIndex)?.stroke;
    const total = stroke ? strokeDots(stroke).length : 0;
    const pi = stroke?.pageInfo;
    const where = pi ? pageLabel(pi.book, pi.page, aliases) : 'unknown page';
    return `${where} · point ${entry.pointIndex + 1}/${total}`;
  }

  function reasonLabel(reason) {
    return reason === 'origin' ? 'at origin' : 'jumps away';
  }
</script>

    <div class="pp-section">
      <div class="pp-section-head">
        <span class="pp-warn">⚠️ {$strayPoints.length} suspect</span>
        <div class="pp-section-actions">
          <button class="pp-btn" on:click={() => dispatch('select')} title="Select every suspect point">Select</button>
          <button class="pp-btn primary" on:click={() => dispatch('snap')} title="Move every suspect point onto its neighbour">
            Snap all
          </button>
          <button class="pp-btn danger" on:click={() => dispatch('delete')} title="Delete every suspect point instead">
            Delete all {$strayPoints.length}
          </button>
        </div>
      </div>

      <ul class="pp-list">
        {#each listedStrays as entry (pointKey(entry.strokeIndex, entry.pointIndex))}
          <li>
            <button
              class="pp-row"
              class:active={$selectedPoints.has(pointKey(entry.strokeIndex, entry.pointIndex))}
              on:click={() => dispatch('focus', entry)}
              title="Select this point and centre the view on it"
            >
              <span class="pp-row-coords">{formatPointCoords(entry.dot)}</span>
              <span class="pp-row-reason">{reasonLabel(entry.reason)}</span>
              <span class="pp-row-where">{describe(entry, $bookAliases)}</span>
            </button>
          </li>
        {/each}
      </ul>

      {#if $strayPoints.length > listedStrays.length}
        <div class="pp-more">+{$strayPoints.length - listedStrays.length} more</div>
      {/if}
    </div>

<style>
  .pp-section {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #e5e7eb;
  }

  .pp-section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .pp-section-actions {
    display: flex;
    gap: 4px;
  }

  .pp-warn {
    color: #b45309;
    font-weight: 600;
  }

  .pp-list {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
    max-height: 148px;
    overflow-y: auto;
  }

  .pp-row {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-template-areas:
      'coords reason'
      'where where';
    gap: 0 6px;
    width: 100%;
    text-align: left;
    padding: 4px 6px;
    margin-bottom: 3px;
    border: 1px solid #e5e7eb;
    border-radius: 5px;
    background: #fffbeb;
    font-family: inherit;
    font-size: 0.7rem;
    cursor: pointer;
  }

  .pp-row:hover {
    border-color: #f59e0b;
  }

  .pp-row.active {
    border-color: #e94560;
    background: #fef2f2;
  }

  .pp-row-coords {
    grid-area: coords;
    font-family: 'Courier New', monospace;
    font-weight: 600;
  }

  .pp-row-reason {
    grid-area: reason;
    color: #b45309;
    text-align: right;
  }

  .pp-row-where {
    grid-area: where;
    color: #6b7280;
  }

  .pp-more {
    margin-top: 2px;
    color: #6b7280;
  }

  .pp-btn {
    padding: 4px 8px;
    border: 1px solid #d1d5db;
    border-radius: 5px;
    background: #f9fafb;
    color: #1f2937;
    font-family: inherit;
    font-size: 0.7rem;
    cursor: pointer;
    white-space: nowrap;
  }

  .pp-btn:hover:not(:disabled) {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .pp-btn.primary {
    background: #16a34a;
    border-color: #16a34a;
    color: white;
    font-weight: 600;
  }

  .pp-btn.primary:hover:not(:disabled) {
    background: #15803d;
    border-color: #15803d;
  }

  .pp-btn.danger:hover:not(:disabled) {
    background: #e94560;
    border-color: #e94560;
    color: white;
  }

  .pp-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
</style>
