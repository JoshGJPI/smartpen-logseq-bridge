<!--
  RelinkCounts.svelte — the Relink review's counts as chips (v4.0.0, V4-28):
  (11 matched) (3 to confirm) (2 no ink) (4 left over), then the tasks kept and
  whether the reading came from the cache. Hovering a chip lights every row of
  that kind in the dialog's ink preview (`onHoverKind(types | null)`). What the
  save does besides linking is the footer's summary (lib/relink.js saveSummary),
  so the chips stay to the four kinds of row.

  Also the held-back line: decorative ink the run kept back, with its Not text
  checkbox (bound to `decisions.heldBackTextless`); hovering it lights that ink.
-->
<script>
  import { heldBackLabel } from '$lib/relink.js';

  /** lib/relink.js reviewCounts() */
  export let c;
  /** What a stored line with no reading is called ("no ink" / "not in this selection") */
  export let noinkLabel = 'no ink';
  export let cached = false;
  export let run = null;
  export let decisions;
  export let disabled = false;
  /** (types: string[] | null) => void */
  export let onHoverKind = () => {};
  /** (on: boolean) => void */
  export let onHoverHeld = () => {};

  $: held = run && run.heldBack ? run.heldBack.length : 0;
  $: chips = [
    { types: ['matched'], n: c.matched, label: 'matched', tone: 'ok',
      tip: c.refused ? `${c.refused} set to Don't link` : 'Linked unless you pick Don’t link on the row' },
    { types: ['confirm'], n: c.confirm, label: 'to confirm', tone: c.confirm ? 'attn' : '',
      tip: [c.moved && `${c.moved} moved`, c.dontLink && `${c.dontLink} not linked`].filter(Boolean).join(', ') || 'Link or Don’t link each one' },
    { types: ['noink'], n: c.noink, label: noinkLabel, tone: '', tip: 'Kept as they are, with no ink' },
    { types: ['leftover'], n: c.leftover, label: 'left over', tone: c.unlinked ? 'attn' : '',
      tip: c.unlinked < c.leftover ? `${c.unlinked} still Later (saved unlinked)` : 'Ink MyScript read that no stored line matches' }
  ];
</script>

<!-- svelte-ignore a11y-mouse-events-have-key-events -->
<div class="rc">
  {#each chips as ch (ch.label)}
    <!-- svelte-ignore a11y-no-static-element-interactions a11y-mouse-events-have-key-events -->
    <span class="chip {ch.tone}" title={ch.tip} on:mouseenter={() => onHoverKind(ch.types)} on:mouseleave={() => onHoverKind(null)}>
      {ch.n} {ch.label}
    </span>
  {/each}
  <span class="dim">{c.tasks} task{c.tasks === 1 ? '' : 's'} unchanged{cached ? ' · MyScript result from the cache' : ''}</span>
</div>
{#if held}
  <!-- svelte-ignore a11y-mouse-events-have-key-events -->
  <label class="held">
    <!-- svelte-ignore a11y-no-static-element-interactions a11y-mouse-events-have-key-events -->
    <span class="hov" on:mouseenter={() => onHoverHeld(true)} on:mouseleave={() => onHoverHeld(false)}>{heldBackLabel(run.heldBackStats, held)} not sent.</span>
    <input type="checkbox" bind:checked={decisions.heldBackTextless} {disabled} />
    Not text (never sent to MyScript)
  </label>
{/if}

<style>
  .rc { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 10px; font-size: 0.82rem; }
  .chip {
    padding: 1px 9px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg-secondary);
    color: var(--text-secondary); cursor: help; white-space: nowrap;
  }
  .chip.ok { color: var(--success); }
  .chip.attn { color: var(--warning); border-color: var(--warning); }
  .chip:hover { border-color: var(--selected-line); }
  .dim { color: var(--text-secondary); opacity: 0.75; margin-left: 4px; }
  .held { display: flex; align-items: center; gap: 6px; margin: 0 0 10px; font-size: 0.82rem; color: var(--text-secondary); }
  .held .hov { color: var(--text-primary); margin-right: 6px; cursor: help; text-decoration: underline dotted; text-underline-offset: 3px; }
</style>
