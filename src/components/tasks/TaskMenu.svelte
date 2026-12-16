<!--
  TaskMenu.svelte — a task's "⋯" menu (v3.4.0): the three other states it can
  take, then Not a task (lib/tasks.js taskMenuChoices). The only way to set or
  clear WAITING and CANCELLED, or to make a task a plain line again. On a plain
  line (`state` null) it offers Make task. `extra` items (v3.23.0: the
  reader's Tag this block… / Not Tom’s block) follow the task ones; they are not
  task writes, so the draft lock leaves them alone.
  v4.0.0 (V4-27): named "Line actions", in two groups, Task and Tags
  (lib/menu-keys.js `menuSections`), split by a separator.
  OverflowMenu handles outside click, scroll and its keys (which it
  preventDefaults, so the reader behind leaves them alone).
-->
<script>
  import OverflowMenu from '../viewer/OverflowMenu.svelte';
  import { taskMenuChoices } from '$lib/tasks.js';
  import { menuSections } from '$lib/menu-keys.js';

  /** 'todo' | 'done' | 'waiting' | 'cancelled', or null for a plain line */
  export let state = 'todo';
  /** (state) => void */
  export let onSet = () => {};
  /** Why it can't be used, or '' */
  export let lock = '';
  /** More items after the task ones: `[{ label, onSelect, title? }]` */
  export let extra = [];

  $: items = menuSections([
    { heading: 'Task', items: taskMenuChoices(state).map((c) => ({
      label: c.label,
      disabled: !!lock,
      title: lock || null,
      onSelect: () => onSet(c.state)
    })) },
    { heading: 'Tags', items: extra || [] }
  ]);
</script>

<span class="tm-wrap"><OverflowMenu {items} label="Line actions" /></span>

<style>
  .tm-wrap { display: inline-flex; flex-shrink: 0; }
  .tm-wrap :global(button.om-btn) { width: 24px; height: 22px; border-color: transparent; background: transparent; color: var(--text-soft); }
  .tm-wrap :global(button.om-btn:hover),
  .tm-wrap :global(button.om-btn.open) { border-color: var(--rule); background: var(--paper); color: var(--text); }
  .tm-wrap :global(div.om-menu) { min-width: 0; }
</style>
