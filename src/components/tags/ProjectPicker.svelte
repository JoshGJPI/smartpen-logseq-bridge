<!--
  ProjectPicker.svelte — the project box on a PRELIMINARY block (v4.6.0,
  docs/PRELIMINARY-TAG-PLAN.html D5): a field that lists project numbers in
  groups, Suggested (tagged on the page, written in the block, a client number
  written in the block), Active, All projects, filtered by number, name or
  client as you type (lib/preliminary.js projectChoices). A typed, well-formed
  number not in use is offered as "Use X (new tag)"; nothing else can be typed
  in. ↑ ↓ choose, Enter picks, Esc closes.

  The list is fixed-position and placed by lib/menu-placement.js, so it is never
  cut off by the list's own box or the window; it follows the field on scroll.
-->
<script>
  import { onMount, tick } from 'svelte';
  import { tagStatsList, tagInfo } from '$stores/tags.js';
  import { projectChoices } from '$lib/preliminary.js';
  import { menuPlacement } from '$lib/menu-placement.js';

  /** The block's text (root and lines), for the Suggested group. */
  export let text = '';
  /** The page's tags. */
  export let pageTags = [];
  /** (number) => void */
  export let onPick = () => {};
  export let disabled = false;
  export let label = 'Project for this block';

  let input;
  let menu;
  let query = '';
  let open = false;
  let hi = 0;
  let pos = null;
  const listId = `proj-list-${Math.random().toString(36).slice(2, 9)}`;

  $: groups = open ? projectChoices({ text, pageTags, stats: $tagStatsList, info: $tagInfo, query }) : [];
  $: flat = groups.flatMap((g) => g.items);
  $: starts = groups.map((g, i) => groups.slice(0, i).reduce((n, x) => n + x.items.length, 0));
  $: if (hi >= flat.length) hi = Math.max(0, flat.length - 1);
  $: if (open) place(groups);

  async function place() {
    await tick();
    if (!open || !input || !menu) return;
    const r = input.getBoundingClientRect();
    const p = menuPlacement(r, menu.scrollHeight, window.innerHeight);
    pos = { ...p, left: r.left, width: Math.max(r.width, 240) };
  }

  onMount(() => {
    const follow = () => open && place();
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  });

  function pick(o) {
    if (!o || disabled) return;
    query = '';
    open = false;
    hi = 0;
    input && input.blur();
    onPick(o.tag);
  }

  function onKey(e) {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open = true;
      if (flat.length) hi = (hi + (e.key === 'ArrowDown' ? 1 : flat.length - 1)) % flat.length;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && flat[hi]) pick(flat[hi]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (open) open = false;
      else input.blur();
    }
  }
</script>

<div class="pick">
  <input
    bind:this={input}
    bind:value={query}
    type="text"
    placeholder="Assign a project…"
    aria-label={label}
    autocomplete="off"
    spellcheck="false"
    role="combobox"
    aria-expanded={open}
    aria-controls={listId}
    aria-autocomplete="list"
    {disabled}
    on:focus={() => { open = true; hi = 0; }}
    on:blur={() => (open = false)}
    on:input={() => { open = true; hi = 0; }}
    on:keydown={onKey}
  />
  <span class="caret" aria-hidden="true">▾</span>
  {#if open}
    <div
      bind:this={menu}
      class="menu"
      id={listId}
      role="listbox"
      tabindex="-1"
      style:left={pos ? `${pos.left}px` : null}
      style:width={pos ? `${pos.width}px` : null}
      style:top={pos && pos.top != null ? `${pos.top}px` : null}
      style:bottom={pos && pos.bottom != null ? `${pos.bottom}px` : null}
      style:max-height={pos ? `${Math.min(pos.maxHeight, 300)}px` : '300px'}
      style:visibility={pos ? 'visible' : 'hidden'}
      on:mousedown|preventDefault
    >
      {#if !flat.length}
        <p class="none">No project matches. Type a full number (P2026-226) to add one.</p>
      {/if}
      {#each groups as g, gi (g.id)}
        <h5>{g.label}</h5>
        {#each g.items as o, i (o.tag)}
          {@const n = starts[gi] + i}
          <button type="button" role="option" aria-selected={n === hi} class="opt" class:hi={n === hi} class:new={o.isNew}
            on:mousemove={() => (hi = n)} on:click={() => pick(o)}>
            <span class="num">{o.isNew ? `Use ${o.tag} (new tag)` : o.tag}{#if o.name}<span class="nm"> · {o.name}</span>{/if}</span>
            {#if o.why && !o.isNew}<span class="why">{o.why}</span>{/if}
          </button>
        {/each}
      {/each}
    </div>
  {/if}
</div>

<style>
  .pick { position: relative; }
  input {
    width: 100%;
    box-sizing: border-box;
    padding: 6px 28px 6px 9px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text);
    font: inherit;
    font-size: 13px;
  }
  input:focus { outline: 2px solid var(--link); outline-offset: -1px; border-color: transparent; }
  input:disabled { background: var(--page); color: var(--text-soft); }
  .caret { position: absolute; right: 9px; top: 7px; font-size: 12px; color: var(--text-soft); pointer-events: none; }
  .menu {
    position: fixed;
    z-index: 60;
    overflow-y: auto;
    padding: 4px 0;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    box-shadow: var(--shadow-menu);
  }
  h5 { margin: 6px 10px 2px; font-size: 12px; color: var(--text-soft); font-weight: 600; }
  .opt {
    display: flex;
    flex-direction: column;
    width: 100%;
    padding: 5px 10px;
    border: none;
    background: none;
    color: var(--text);
    text-align: left;
    font: inherit;
    cursor: pointer;
  }
  .opt.hi { background: var(--select); }
  .num { font-family: var(--font-mono); font-size: 12.5px; font-weight: 600; color: var(--date); overflow-wrap: anywhere; }
  .nm { font-family: inherit; font-weight: 400; color: var(--text-soft); }
  .opt.new .num { color: var(--link); }
  .why { font-size: 12px; color: var(--text-soft); }
  .none { margin: 0; padding: 6px 10px; font-size: 12px; color: var(--text-soft); }
</style>
