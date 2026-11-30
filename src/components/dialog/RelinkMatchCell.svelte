<!--
  RelinkMatchCell.svelte — the Relink review's Match cell for a stored line
  (v4.0.0, V4-28):

    matched   ✓ and the similarity; on hover (or focus, or once refused) Link /
              Don't link, so a wrong match can be refused (lib/relink.js setRowLink:
              the same `decisions.link` a confirm row uses, read by reviewRows and
              buildRelinkSpec; the ink preview keeps relinkInk's one rule)
    confirm   "moved" when the reading is elsewhere on the page, then Link / Don't link
    no ink    "✓ ink added" when given leftover ink, else the no-ink label

  Leftover rows use RelinkLeftoverChoice instead.
-->
<script>
  import { rowOwnLinked, setRowLink } from '$lib/relink.js';

  export let model;
  export let decisions;
  /** A stored row (reviewRows) */
  export let row;
  export let disabled = false;
  export let noinkLabel = 'no ink';

  const pct = (s) => `${Math.round((s || 0) * 100)}%`;
  $: own = rowOwnLinked(row, decisions);

  function setLink(on) {
    decisions = setRowLink(model, decisions, row.lineId, on);
  }
</script>

{#if row.type === 'matched' || row.type === 'confirm'}
  <span class="mc" class:refused={!own} class:confirm={row.type === 'confirm'}>
    {#if row.type === 'matched'}<span class="ok" title="Similarity {pct(row.sim)}">✓ {pct(row.sim)}</span>{/if}
    {#if row.moved}<span class="moved" title="Written elsewhere on the page than where it is stored; linking keeps its place in the transcript">moved</span>{/if}
    <span class="seg" role="group" aria-label="Link this line">
      <button type="button" class:on={own} aria-pressed={own} {disabled} on:click={() => setLink(true)} title="Similarity {pct(row.sim)}">Link</button>
      <button type="button" class:on={!own} aria-pressed={!own} {disabled} on:click={() => setLink(false)}
        title="Save this line with no ink: MyScript's reading is not this line">Don't link</button>
    </span>
  </span>
{:else if row.added}
  <span class="ok" title="Ink left over added to this line">✓ ink added</span>
{:else}
  <span class="dim">{noinkLabel}</span>
{/if}

<style>
  .mc { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .ok { color: var(--success); }
  .dim { color: var(--text-secondary); font-style: italic; }
  .moved { font-size: 0.68rem; padding: 0 4px; border-radius: 4px; border: 1px solid var(--border); color: var(--text-secondary); }
  .seg { display: inline-flex; border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }
  .seg button { padding: 2px 8px; font-size: 0.75rem; border: none; background: transparent; color: var(--text-secondary); cursor: pointer; }
  .seg button + button { border-left: 1px solid var(--border); }
  .seg button.on { background: var(--selected-bg); color: var(--text-primary); box-shadow: inset 0 -2px 0 var(--selected-line); }
  .seg button:disabled { opacity: 0.5; cursor: default; }
  /* A matched row shows its Link / Don't link only on hover or focus, or once refused. */
  .mc:not(.confirm):not(.refused) .seg { display: none; }
  :global(tr:hover > td) > .mc .seg,
  :global(tr:focus-within > td) > .mc .seg { display: inline-flex; }
  .mc.refused .ok { text-decoration: line-through; opacity: 0.6; }
</style>
