<!--
  TaskBox.svelte — a task's tick box (v3.4.0), drawn with the one icon set
  (TaskGlyph, v4.0.0): ▢ TODO, ■✓ DONE, ▢◷ WAITING, ▢⊘ CANCELLED. A click ticks /
  unticks (DONE ↔ TODO; a WAITING task is ticked DONE, a CANCELLED one reopens
  as TODO). `lock` (a reason) disables it with that tooltip: the page has an
  unsaved transcript draft.

  It is a button announced state first (TT-17): "CANCELLED. Click to reopen as
  TODO" (lib/tasks.js taskBoxLabel), not a checkbox, which can't say WAITING or
  CANCELLED. `variant="glyph"` (the reader's lines) is the same glyph, borderless
  around it; `box` (rows) adds a little room for the pointer.
-->
<script>
  import { taskBoxLabel } from '$lib/tasks.js';
  import TaskGlyph from './TaskGlyph.svelte';

  /** 'todo' | 'done' | 'waiting' | 'cancelled' */
  export let state = 'todo';
  /** () => void */
  export let onToggle = () => {};
  /** Why it can't be clicked, or '' */
  export let lock = '';
  /** 'box' | 'glyph' */
  export let variant = 'box';

  $: label = taskBoxLabel(state, lock);
</script>

<button
  type="button"
  class="tb {variant}"
  disabled={!!lock}
  aria-label={label}
  title={label}
  on:click|stopPropagation={() => onToggle()}
><TaskGlyph {state} size={variant === 'glyph' ? 14 : 16} decorative /></button>

<style>
  .tb {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 1px;
    margin-top: 1px;
    border: none;
    border-radius: var(--radius);
    background: none;
    font: inherit;
    cursor: pointer;
  }
  .tb:disabled { cursor: not-allowed; opacity: 0.45; }
  .tb:hover:not(:disabled) { background: var(--hover); }
  .tb.glyph { margin-top: 0; }
  .tb:focus-visible { outline: 2px solid var(--link); outline-offset: 1px; }
</style>
