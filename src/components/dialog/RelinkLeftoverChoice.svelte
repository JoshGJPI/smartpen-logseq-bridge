<!--
  RelinkLeftoverChoice.svelte — what happens to one row of ink left over in the
  Relink review (v4.0.0, V4-28), as one segmented control:

    Later       saved unlinked; the next Transcribe sends it again (the default)
    + New line  a new transcript line from the reading (edited in the row, RelinkNewLine)
    Add to #N ▾ the ink goes to a stored line: #N is the suggestion (joinSuggestion)
                until another is picked from ▾ (RelinkAddTo, searchable)
    Not text    left out of transcripts for good
    Sketch      every row marked so becomes one sketch line (its label: the dialog's field)

  Each choice goes through lib/relink.js setLeftoverChoice, so word fixes taken
  on a line whose reading changes are carried or dropped as before.
-->
<script>
  import RelinkAddTo from './RelinkAddTo.svelte';
  import {
    leftoverTarget, setLeftoverChoice, LEFTOVER_LEAVE, LEFTOVER_ADD, LEFTOVER_TEXTLESS, LEFTOVER_JOIN, LEFTOVER_SKETCH
  } from '$lib/relink.js';

  export let model;
  export let decisions;
  /** The leftover row (reviewRows) */
  export let row;
  export let disabled = false;

  $: value = (decisions.leftover || {})[row.ms] || LEFTOVER_LEAVE;
  $: target = leftoverTarget(model, decisions, row);
  $: shown = value === LEFTOVER_JOIN && target ? target : row.joinTo || null;
  $: shownN = shown ? (model.rows.find((r) => r.lineId === shown) || {}).n : null;
  $: joined = value === LEFTOVER_JOIN && !!target;

  function set(v, lineId = null) {
    decisions = setLeftoverChoice(model, decisions, row.ms, v, lineId);
  }

  const SEGS = [
    { v: LEFTOVER_LEAVE, label: 'Later', tip: 'Saved unlinked: the next Transcribe sends it again' },
    { v: LEFTOVER_ADD, label: '+ New line', tip: 'A new transcript line from this reading (correct its text and indent in the row)' }
  ];
  const TAIL = [
    { v: LEFTOVER_TEXTLESS, label: 'Not text', tip: 'Left out of transcripts for good (never sent to MyScript)' },
    { v: LEFTOVER_SKETCH, label: 'Sketch', tip: 'A drawing: every row marked Sketch becomes one sketch line' }
  ];
</script>

<span class="seg" role="group" aria-label="Ink left over">
  {#each SEGS as s (s.v)}
    <button type="button" class:on={value === s.v || (s.v === LEFTOVER_LEAVE && value === LEFTOVER_JOIN && !target)}
      aria-pressed={value === s.v} {disabled} title={s.tip} on:click={() => set(s.v)}>{s.label}</button>
  {/each}
  <span class="join" class:on={joined}>
    <button type="button" aria-pressed={joined} disabled={disabled || !shown}
      title={shown ? `Give this ink to line #${shownN}; its text is kept` : 'Pick a line with ▾'}
      on:click={() => set(LEFTOVER_JOIN, shown)}>Add to {shown ? `#${shownN}` : '…'}</button><RelinkAddTo
      {model} {row} current={target} {disabled} onPick={(id) => set(LEFTOVER_JOIN, id)} />
  </span>
  {#each TAIL as s (s.v)}
    <button type="button" class:on={value === s.v} aria-pressed={value === s.v} {disabled} title={s.tip} on:click={() => set(s.v)}>{s.label}</button>
  {/each}
</span>

<style>
  .seg { display: inline-flex; flex-wrap: wrap; }
  .seg button { padding: 2px 7px; font-size: 12px; color: var(--text-secondary); cursor: pointer; white-space: nowrap; background: none; border: none; border-bottom: 2px solid var(--rule); }
  .seg button:hover:not(:disabled) { color: var(--text-primary); }
  .seg button:disabled { opacity: 0.5; cursor: default; }
  .join { display: inline-flex; }
  .seg button.on, .join.on > button:first-child { background: none; color: var(--text); font-weight: 600; border-bottom-color: var(--text); }
</style>
