<!--
  RelinkAddTo.svelte — the Relink review's searchable "Add to…" list for one
  leftover row (v4.0.0, V4-28; replaces a select that held every line of the
  page). lib/relink.js addToChoices(): the suggestion (joinSuggestion) first,
  marked "suggested", then every stored line in page order; typing filters by
  "#n" or words. ↑ ↓ move, Enter picks, Escape closes (preventDefault, so the
  dialog behind stays open). Fixed-position under its button, as the review's
  table scrolls and would clip it.
-->
<script>
  import { tick } from 'svelte';
  import { addToChoices } from '$lib/relink.js';

  export let model;
  /** The leftover row */
  export let row;
  /** The line its ink goes to now, or null */
  export let current = null;
  export let disabled = false;
  /** (lineId) => void */
  export let onPick = () => {};

  let open = false;
  let query = '';
  let at = 0;
  let btn;
  let pop;
  let input;
  let pos = { top: 0, left: 0 };

  $: list = open ? addToChoices(model, row, query) : [];
  $: if (at >= list.length) at = Math.max(0, list.length - 1);

  const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

  async function toggle() {
    if (open) { open = false; return; }
    const r = btn.getBoundingClientRect();
    const h = 280;
    pos = { top: r.bottom + h + 8 > window.innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4, left: Math.max(8, Math.min(r.left, window.innerWidth - 340)) };
    query = '';
    at = 0;
    open = true;
    await tick();
    input?.focus();
  }

  function pick(c) {
    if (!c) return;
    open = false;
    onPick(c.id);
    btn?.focus();
  }

  function onKey(e) {
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); open = false; btn?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); at = Math.min(list.length - 1, at + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(0, at - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(list[at]); }
  }

  function onWindowPointer(e) {
    if (open && !btn?.contains(e.target) && !pop?.contains(e.target)) open = false;
  }
</script>

<svelte:window on:pointerdown={onWindowPointer} on:resize={() => (open = false)} />

<button type="button" class="drop" bind:this={btn} {disabled} on:click|stopPropagation={toggle}
  aria-haspopup="listbox" aria-expanded={open} aria-label="Add to another line" title="Add to another line…">▾</button>

{#if open}
  <div class="pop" bind:this={pop} style:top={`${pos.top}px`} style:left={`${pos.left}px`}>
    <input bind:this={input} bind:value={query} on:keydown={onKey} placeholder="Add to… (#n or words)" aria-label="Find a line" />
    <ul role="listbox" aria-label="Lines">
      {#each list as c, i (`${c.suggested ? 's' : ''}${c.id}`)}
        {#if i === 1 && list[0].suggested}<li class="sep" role="presentation"></li>{/if}
        <li role="option" aria-selected={i === at} class:at={i === at} class:cur={c.id === current}
          on:mousedown|preventDefault={() => pick(c)} on:mouseenter={() => (at = i)}>
          <span class="n">#{c.n}</span> {clip(c.text, 46)}{#if c.suggested}<span class="sug">suggested</span>{/if}
        </li>
      {:else}
        <li class="none">No line matches</li>
      {/each}
    </ul>
  </div>
{/if}

<style>
  .drop {
    padding: 0 5px; border: none; border-left: 1px solid var(--border); background: transparent;
    color: var(--text-secondary); cursor: pointer; font-size: 12px;
  }
  .drop:disabled { opacity: 0.5; cursor: default; }
  .pop {
    position: fixed; z-index: 1100; width: 330px; max-height: 280px; display: flex; flex-direction: column;
    background: var(--bg-primary); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow-menu);
  }
  input {
    margin: 6px; padding: 4px 8px; font-size: 0.8rem; border-radius: var(--radius);
    border: 1px solid var(--border); background: var(--bg-secondary); color: var(--text-primary);
  }
  input:focus { outline: none; border-color: var(--selected-line); }
  ul { list-style: none; margin: 0; padding: 0 4px 6px; overflow-y: auto; }
  li { padding: 4px 6px; border-radius: var(--radius); font-size: 0.78rem; color: var(--text-primary); cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  li.at { background: var(--selected-bg); }
  li.cur { font-weight: 600; }
  li.sep { height: 1px; padding: 0; margin: 3px 2px; background: var(--border); cursor: default; }
  li.none { color: var(--text-secondary); font-style: italic; cursor: default; }
  .n { color: var(--text-secondary); font-variant-numeric: tabular-nums; }
  .sug { margin-left: 6px; font-size: 12px; color: var(--success); }
</style>
