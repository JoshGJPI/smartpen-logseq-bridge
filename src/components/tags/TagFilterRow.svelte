<!--
  TagFilterRow.svelte — narrow a page grid by tag (v3.1.0 page tags; mockup 5).

  Chosen tags first (highlighted, click to drop), then the tags present in the
  current grid with their counts (`filterChoices`: in All mode only tags that
  still match, so a click can never empty the grid), Any | All, Clear. State
  lives in the grid (PageGrid) and is not persisted.

  One row (v3.14.0): a notebook can carry 50+ tags, which used to fill five rows
  above the first page. The grid passes the choices most recently written first
  (`rankFilterChoices`); the row shows FILTER_CHIPS_SHOWN of them and a "+N tags"
  button that opens the rest, A to Z, with a find box. A chosen tag always shows.
-->
<script>
  import { tick } from 'svelte';
  import { compareTags, tagNames, FILTER_CHIPS_SHOWN } from '$lib/tags.js';
  import { tagInfo } from '$stores/tags.js';
  import TagChip from './TagChip.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import Segmented from '../ui/Segmented.svelte';

  const MODES = [
    { id: 'any', label: 'Any', title: 'Pages with at least one chosen tag' },
    { id: 'all', label: 'All', title: 'Pages with every chosen tag' }
  ];

  /** `[{ tag, count }]`, most recent first (rankFilterChoices) */
  export let choices = [];
  export let chosen = [];
  /** 'any' | 'all' */
  export let mode = 'any';
  /** Row label: "Filter", or "Also tagged" on a tag's own page. */
  export let label = 'Filter';
  export let onToggle = (tag) => {};
  export let onMode = (mode) => {};
  export let onClear = () => {};

  let moreOpen = false;
  let find = '';
  let findInput;
  let wrap;

  // Two extra chips are cheaper than a "+2" button.
  $: limit = choices.length <= FILTER_CHIPS_SHOWN + 2 ? choices.length : FILTER_CHIPS_SHOWN;
  $: visible = choices.slice(0, limit);
  $: rest = choices.slice(limit).sort((a, b) => compareTags(a.tag, b.tag));
  $: needle = find.trim().toLowerCase();
  // Key, display name or alias (TT-09): "Tom" finds tom-smith.
  $: restShown = needle ? rest.filter((c) => tagNames(c.tag, $tagInfo).some((n) => n.toLowerCase().includes(needle))) : rest;
  $: if (!rest.length) moreOpen = false;

  async function openMore() {
    moreOpen = !moreOpen;
    find = '';
    if (moreOpen) {
      await tick();
      findInput?.focus();
    }
  }

  function pick(tag) {
    moreOpen = false;
    onToggle(tag);
  }

  function onKey(e) {
    if (e.key === 'Escape' && moreOpen) {
      e.preventDefault();
      moreOpen = false;
    } else if (e.key === 'Enter' && restShown.length === 1) {
      e.preventDefault();
      pick(restShown[0].tag);
    }
  }

  function onWindowClick(e) {
    if (moreOpen && wrap && !wrap.contains(e.target)) moreOpen = false;
  }
</script>

<svelte:window on:click={onWindowClick} />

<div class="tfr" role="group" aria-label="Filter pages by tag">
  <span class="lb">{label}</span>
  {#each chosen as t (t)}
    <TagChip tag={t} on onClick={() => onToggle(t)} title="Stop filtering by {t}" />
  {/each}
  {#if chosen.length && choices.length}<span class="sep" aria-hidden="true"></span>{/if}
  {#each visible as c (c.tag)}
    <TagChip tag={c.tag} count={c.count} onClick={() => onToggle(c.tag)} title="Show pages tagged {c.tag}" />
  {/each}
  {#if rest.length}
    <span class="more" bind:this={wrap}>
      <TextButton tone="link" caret aria-haspopup="true" aria-expanded={moreOpen}
        title="The other tags on these pages, A to Z" on:click={openMore}>+{rest.length} tags</TextButton>
      {#if moreOpen}
        <div class="pop" role="dialog" aria-label="More tags">
          <input bind:this={findInput} bind:value={find} type="search" placeholder="Find a tag…" aria-label="Find a tag" on:keydown={onKey} />
          <div class="list">
            {#each restShown as c (c.tag)}
              <TagChip tag={c.tag} count={c.count} onClick={() => pick(c.tag)} title="Show pages tagged {c.tag}" />
            {:else}
              <span class="none">No tag matches “{find.trim()}”.</span>
            {/each}
          </div>
        </div>
      {/if}
    </span>
  {/if}
  {#if !chosen.length && !choices.length}<span class="none">No tags on these pages yet.</span>{/if}
  <span class="grow"></span>
  {#if chosen.length > 1}
    <span class="seg-label" aria-hidden="true">Match</span>
    <Segmented label="How chosen tags combine" items={MODES} value={mode} onChange={onMode} />
  {/if}
  {#if chosen.length}<TextButton tone="link" on:click={onClear}>Clear</TextButton>{/if}
</div>

<style>
.tfr { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 7px; min-width: 0; min-height: 30px; }
  .lb, .seg-label { margin-right: 2px; font-size: 13px; color: var(--text-soft); }
  .sep { align-self: stretch; width: 1px; margin: 3px 3px; background: var(--rule); }
  .none { font-size: 13px; color: var(--text-soft); }
  .grow { flex: 1; }
  .more { position: relative; }
  .pop {
    position: absolute; top: calc(100% + 4px); left: 0; z-index: 20; width: 300px; padding: 8px; border: 1px solid var(--rule);
    border-radius: var(--radius); background: var(--paper); box-shadow: var(--shadow-menu);
  }
  .pop input { width: 100%; padding: 5px 8px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text); font: inherit; font-size: 13px; }
  .list { display: flex; flex-wrap: wrap; gap: 5px; max-height: 220px; overflow-y: auto; margin-top: 8px; }
</style>
