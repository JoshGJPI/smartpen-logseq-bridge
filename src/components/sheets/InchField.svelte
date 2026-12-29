<!--
  InchField.svelte: a box for a length ("4 1/2", `4.5"`), or with `percent` a percentage. Enter or leaving it takes what was
  typed; something that isn't a length goes back to what it was, as does Escape. A box only looked at changes nothing.
-->
<script>
  import { parseInches, formatInches, parsePercent, formatPercent } from '$lib/sheets/inches.js';

  export let label;
  export let value;
  export let percent = false;
  /** Must be more than nothing (a size). */
  export let positive = false;
  export let disabled = false;
  /** (number) => void */
  export let onCommit;

  let el;
  let typing = false;
  let text = '';
  let bad = false;

  $: shown = percent ? formatPercent(value) : formatInches(value);
  $: if (!typing) text = shown;

  function take() {
    if (text.trim() === shown) {
      bad = false;
      return true;
    }
    const v = percent ? parsePercent(text) : parseInches(text);
    bad = v === null || (positive && v <= 0);
    if (!bad) onCommit(v);
    return !bad;
  }
  function onBlur() {
    take();
    typing = false;
    bad = false;
  }
  function onKey(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (take()) {
        typing = false;
        el.select();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      typing = false;
      text = shown;
      el.blur();
    }
  }
</script>

<label class:bad>
  <span>{label}</span>
  <input type="text" bind:this={el} bind:value={text} {disabled} aria-invalid={bad} spellcheck="false" autocomplete="off"
    on:focus={() => el.select()} on:input={() => { typing = true; bad = false; }} on:blur={onBlur} on:keydown={onKey} />
</label>

<style>
  label { display: flex; align-items: center; gap: 7px; min-width: 0; color: var(--text-soft); }
  span { flex: none; min-width: 12px; }
  input { font-variant-numeric: tabular-nums; }
  .bad input { border-color: var(--error); outline-color: var(--error); }
</style>
