<!--
  TagFilterColumn.svelte — the book filter's tag column.

  Lists only tags on pages of the notebooks the book and type filters leave in
  (`timelineTags`), so no row can filter to nothing by notebook alone. Ticking
  tags keeps pages with ANY of them; none ticked = no tag filter. The count is
  pages with ink in the selected range; tags with none there are dimmed and
  sorted with the rest. Session-only (`timelineTagFilter`).

  v4.0.0 (TT-09): the reset reads "Clear" (it was "Any", which the Library grid uses for
  how tags combine), and Find a tag matches the key, the display name and any alias.

  v4.8.1: closed projects (Active: No) are left out unless Show closed is on, the
  same preference as the Library's Tags sidebar (`showClosedProjects`); a ticked
  tag always stays. A shown closed project reads muted with a "closed" pill.
-->
<script>
  import { timelineTags, timelineTagFilter, setTagIncluded, includeOnlyTag, clearTagFilter } from '$stores/timeline.js';
  import { tagInfo, showClosedProjects, toggleShowClosedProjects } from '$stores/tags.js';
  import { tagLabel, tagTypeOf, tagNames, isClosedProject, withoutClosedProjects } from '$lib/tags.js';

  let query = '';

  $: chosen = $timelineTagFilter;
  $: q = query.trim().toLowerCase();
  // Closed projects: hidden unless Show closed is on; a ticked one always stays.
  $: closedCount = $timelineTags.filter((r) => !chosen.has(r.tag) && isClosedProject(r.tag, $tagInfo)).length;
  $: listed = withoutClosedProjects($timelineTags, $tagInfo, { showClosed: $showClosedProjects, keep: chosen }).rows;
  $: rows = listed.filter((r) => !q || tagNames(r.tag, $tagInfo).some((n) => n.toLowerCase().includes(q)));
</script>

<div class="tf">
  <div class="bf-top">
    <span>Tags</span>
    {#if closedCount}
      <button type="button" class="tf-closed" class:on={$showClosedProjects} aria-pressed={$showClosedProjects}
        on:click={toggleShowClosedProjects}
        title={$showClosedProjects ? 'Hide projects marked Active: No' : 'List projects marked Active: No'}>
        {$showClosedProjects ? 'Hide' : 'Show'} closed ({closedCount})
      </button>
    {/if}
    <button type="button" class="bf-link" on:click={clearTagFilter} disabled={chosen.size === 0}
      title="No tag filter: show pages with or without tags">Clear</button>
  </div>
  {#if $timelineTags.length > 8}
    <input class="tf-search" type="search" placeholder="Find a tag" bind:value={query} aria-label="Find a tag" />
  {/if}
  <div class="tf-list">
    {#each rows as r (r.tag)}
      {@const type = tagTypeOf(r.tag, $tagInfo)}
      {@const closed = isClosedProject(r.tag, $tagInfo)}
      <div class="bf-row" class:quiet={r.inRange === 0} class:closed-row={closed}>
        <label>
          <input type="checkbox" checked={chosen.has(r.tag)}
            on:change={(e) => setTagIncluded(r.tag, e.currentTarget.checked)} />
          <span class="dot {type}" aria-hidden="true"></span>
          <span class="bf-name" title="{r.tag}{closed ? ' (closed project)' : ''}">{tagLabel(r.tag, $tagInfo)}</span>
          {#if closed}<span class="shut" aria-label="closed project">closed</span>{/if}
        </label>
        <em title="Pages with ink in the selected range">{r.inRange || '—'}</em>
        <button type="button" class="bf-link only" on:click={() => includeOnlyTag(r.tag)}
          title="Show only this tag">Only</button>
      </div>
    {/each}
    {#if $timelineTags.length === 0 || (listed.length === 0 && closedCount)}
      <p class="bf-note">{$timelineTags.length ? 'Only closed projects here. Show closed to list them.' : 'No tagged pages in these notebooks.'}</p>
    {:else if rows.length === 0}
      <p class="bf-note">No tag matches.</p>
    {/if}
  </div>
</div>

<style>
  .tf { display: flex; flex-direction: column; min-height: 0; }
  .tf-list { overflow-y: auto; min-height: 0; flex: 1; }
  .tf-search {
    margin: 0 12px 6px;
    padding: 4px 8px;
    font-size: 12px;
    border-radius: var(--radius);
    border: 1px solid var(--rule);
    background: transparent;
    color: inherit;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--bar); }
  .dot.project { background: var(--date); }
  .dot.person { background: var(--sketch); }

  /* Row styles mirror BookFilterMenu's (Svelte scopes styles per component). */
  .bf-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2px 12px 6px;
    font-size: 12px;
  }
  .bf-row { display: flex; align-items: center; gap: 8px; padding: 4px 12px; font-size: 13px; }
  .bf-row label { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; cursor: pointer; }
  .bf-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bf-row em { font-style: normal; font-size: 12px; font-variant-numeric: tabular-nums; color: var(--text-soft); }
  .bf-row.quiet .bf-name { color: var(--text-soft); }
  .bf-row:hover { background: var(--hover); }
  .bf-link { background: none; border: none; padding: 0 2px; font-size: 12px; font-weight: 600; cursor: pointer; color: inherit; }
  .bf-link:disabled { opacity: 0.4; cursor: default; }
  .bf-link.only { color: var(--text-soft); }
  .bf-row:hover .bf-link.only,
  .bf-row:focus-within .bf-link.only,
  .bf-link.only:focus-visible { color: var(--link); }
  /* Closed projects (v4.8.1), as in the Library's Tags sidebar: muted, with a pill. */
  .tf-closed { margin-left: auto; margin-right: 8px; padding: 0 7px; border: 1px solid var(--rule); border-radius: var(--radius);
    background: none; color: inherit; font-size: 12px; letter-spacing: 0; text-transform: none; cursor: pointer; }
  .tf-closed:hover, .tf-closed.on { color: var(--text); }
  .closed-row .bf-name { color: var(--text-soft); }
  .shut { flex: none; padding: 0 6px; border: 1px solid var(--rule); border-radius: var(--radius); font-size: 12px; color: var(--text-soft); }
  .bf-note { margin: 6px 12px 0; font-size: 12px; line-height: 1.4; color: var(--text-soft); }
</style>
