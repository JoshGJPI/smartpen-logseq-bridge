<!--
  TaskGlyph.svelte — the one task icon set (v4.0.0, V4-21), static and not
  clickable: ▢ TODO, ■✓ DONE, ▢◷ WAITING, ▢⊘ CANCELLED (lib/tasks.js
  taskGlyph). TaskBox draws its box with it; anything that shows a task's state
  without changing it (chips, counts, the Tasks view's filters) uses it too, so
  a state looks the same everywhere. TODO is one colour everywhere.

  `decorative`: the text beside it already names the state, so it is hidden
  from screen readers; otherwise it carries the state as its label.
-->
<script>
  import { taskGlyph } from '$lib/tasks.js';

  /** 'todo' | 'done' | 'waiting' | 'cancelled' */
  export let state = 'todo';
  /** Box size in px */
  export let size = 15;
  export let decorative = false;

  $: g = taskGlyph(state);
</script>

<span
  class="tg {g.state}"
  class:filled={g.filled}
  style:--tg-size={`${size}px`}
  role={decorative ? null : 'img'}
  aria-hidden={decorative ? 'true' : null}
  aria-label={decorative ? null : g.label}
  title={decorative ? null : g.label}
>{g.mark}</span>

<style>
  .tg {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: var(--tg-size);
    height: var(--tg-size);
    border: 1.6px solid var(--tg-color);
    border-radius: 3px;
    background: var(--paper);
    color: var(--tg-color);
    font-size: calc(var(--tg-size) * 0.72);
    font-weight: 700;
    line-height: 1;
    vertical-align: -0.15em;
    --tg-color: var(--todo);
  }
  .tg.done { --tg-color: var(--done); }
  .tg.filled { background: var(--tg-color); color: var(--paper); }
  .tg.waiting { --tg-color: var(--waiting); }
  .tg.cancelled { --tg-color: var(--cancelled); }
</style>
