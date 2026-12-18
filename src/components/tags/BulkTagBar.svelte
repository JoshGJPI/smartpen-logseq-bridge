<!--
  BulkTagBar.svelte — the floating bar of a page grid's select mode (v3.1.0
  page tags; mockup 3). Add a tag to every ticked page (type or pick, Enter),
  remove one of the tags they carry (Remove a tag ▾), Select all, Done.
  Each change is one locked write of the sidecar (stores/tags.js).
-->
<script>
  import { pageTags, addTagToPages, removeTagFromPages } from '$stores/tags.js';
  import { compareTags, normalizeTag } from '$lib/tags.js';
  import { keysWithout } from '$lib/tag-change.js';
  import { menuKeyAction } from '$lib/menu-keys.js';
  import { plural } from '$lib/plural.js';
  import { parseOrientationKey } from '$lib/page-orientation.js';
  import { openPrintDialog, addToPrintList } from '$stores/print.js';
  import TagInput from './TagInput.svelte';
  import TagChip from './TagChip.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import SolidButton from '../ui/SolidButton.svelte';

  /** Page keys ticked. */
  export let keys = [];
  export let disabled = false;
  export let onSelectAll = () => {};
  export let onDone = () => {};

  let status = '';
  let removeOpen = false;

  // Tags on the ticked pages, with how many of them carry each.
  $: onSelection = (() => {
    const counts = new Map();
    for (const k of keys) for (const t of $pageTags[k] || []) counts.set(t, (counts.get(t) || 0) + 1);
    return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => compareTags(a.tag, b.tag));
  })();
  $: if (!keys.length || !onSelection.length) removeOpen = false;

  // Counts only the pages that change (V4-09); the toast offers Undo.
  async function add(tag, typeAs) {
    if (!keys.length) { status = 'Tick some pages first'; return; }
    const n = keysWithout($pageTags, keys, normalizeTag(tag)).length;
    const already = keys.length - n;
    const had = already ? ` · ${already} already had it` : '';
    if (!n) { status = `All ${keys.length} already have “${tag}”`; return; }
    if (await addTagToPages(keys, tag, { typeAs })) status = `Added “${tag}” to ${n} ${plural(n, 'page')}${had}`;
  }

  async function remove(tag) {
    removeOpen = false;
    const n = keys.filter((k) => ($pageTags[k] || []).includes(tag)).length;
    if (await removeTagFromPages(keys, tag)) status = `Removed “${tag}” from ${n} ${plural(n, 'page')}`;
  }

  // In the order shown (keys are page keys, the orientation key's shape).
  function print() {
    openPrintDialog(keys.map(parseOrientationKey).filter(Boolean));
  }

  // Capture phase, so PageGrid's Escape (leave Select) sees it handled.
  function onKey(e) {
    if (menuKeyAction(e, removeOpen) === 'close') {
      e.preventDefault();
      removeOpen = false;
    }
  }
</script>

<svelte:window on:keydown|capture={onKey} />

<div class="btb" role="toolbar" aria-label="Selected pages">
  <b>{keys.length} selected</b>
  <div class="btb-in">
    <TagInput tags={[]} showChips={false} dropUp disabled={disabled || !keys.length} placeholder="Add tag to selected…" label="Add a tag to the selected pages" onAdd={add} />
  </div>
  <div class="btb-rm">
    <TextButton caret disabled={disabled || !onSelection.length} aria-expanded={removeOpen} on:click={() => (removeOpen = !removeOpen)}>Remove a tag</TextButton>
    {#if removeOpen}
      <div class="btb-menu" role="menu">
        {#each onSelection as o (o.tag)}
          <button type="button" role="menuitem" on:click={() => remove(o.tag)}>
            <TagChip tag={o.tag} /><small>{o.count} of {keys.length}</small>
          </button>
        {/each}
      </div>
    {/if}
  </div>
  <TextButton disabled={!keys.length} title="Print the selected pages to PDF" on:click={print}>Print…</TextButton>
  <TextButton disabled={!keys.length} title="Gather pages from several notebooks, then print them together from the header's Print list"
    on:click={() => addToPrintList(keys.map(parseOrientationKey).filter(Boolean))}>Add to print list</TextButton>
  <TextButton on:click={onSelectAll}>Select all</TextButton>
  <SolidButton small on:click={onDone}>Done</SolidButton>
  {#if status}<span class="btb-status" role="status">{status}</span>{/if}
</div>

<style>
.btb {
    position: sticky; bottom: 10px; z-index: 20; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px;
    width: max-content; max-width: 100%; margin: 14px auto 0; padding: 8px 12px; border: 1.5px solid var(--link);
    border-radius: var(--radius); background: var(--paper); color: var(--text); box-shadow: var(--shadow-menu); font-size: 13.5px;
  }
  .btb-in { width: 180px; }
  .btb-rm { position: relative; }
  .btb-menu {
    position: absolute; bottom: calc(100% + 6px); left: 0; min-width: 220px; max-height: 260px; overflow-y: auto; padding: 4px 0;
    border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); box-shadow: var(--shadow-menu);
  }
  .btb-menu button {
    display: flex; justify-content: space-between; align-items: center; gap: 10px; width: 100%; padding: 5px 10px; border: none;
    background: none; color: var(--text); cursor: pointer;
  }
  .btb-menu button:hover { background: var(--hover); }
  .btb-menu small { font-size: 12.5px; color: var(--text-soft); }
  .btb-status { font-size: 13px; color: var(--text-soft); }
</style>
