<!--
  TagNav.svelte — the left panel beside a tag's page, Untagged, the tag manager
  or the suggestions queue (v3.14.0): every tag, in Projects, People and Topics (v3.22.0), with
  its page count, and Untagged; a click opens that tag's page, so moving from
  one project to the next takes no trip back to the Library home. The open
  tag is marked. Counts come from the tag store, never from a page read.
  PRELIMINARY (v4.6.0) also shows how many of its blocks are still to assign
  (stores/preliminary.js, the same list its page shows).
  v4.7.0: a project with a Name in its details shows it after the number, muted
  and cut short with … (people and topics already show their display name).
  v4.7.1: counts follow the notebook type filter (Work only, …), as the tag's page
  does; a tag with no page in those notebooks is left out unless it is open.
  Closed projects (Active: No in the details) are left out too unless the
  Projects heading's "Show closed" is on (remembered per viewer, off at first);
  Active and Not set always show, and so does the open tag. A closed project
  that is listed reads muted with a "closed" pill.
-->
<script>
  import { untaggedSummary, openLibraryView, savedPages } from '$stores';
  import { tagStatsList, tagInfo, pageTags, showClosedProjects, toggleShowClosedProjects } from '$stores/tags.js';
  import { bookTypes, bookTypeFilter } from '$stores/book-types.js';
  import { inTypeFilter, pageTagsInTypeFilter } from '$lib/book-types.js';
  import { tagStats, untaggedRecords, withoutClosedProjects, isClosedProject, compareTags, groupByTagType, tagLabel, isPlaceholderProject, isProjectTag, infoOf } from '$lib/tags.js';
  import { preliminaryToAssign } from '$stores/preliminary.js';

  /** The open Library view (`libraryView`), to mark the current tag. */
  export let view = null;

  // The type filter (v4.7.1): count only pages in the notebooks it keeps.
  $: stats = $bookTypeFilter
    ? tagStats(pageTagsInTypeFilter($pageTags, $bookTypeFilter, $bookTypes))
    : $tagStatsList;
  $: openTag = view?.kind === 'tag' ? view.tag : null;
  $: withOpen = openTag && !stats.some((s) => s.tag === openTag) && $tagStatsList.some((s) => s.tag === openTag)
    ? [...stats, { tag: openTag, pages: 0, notebooks: 0 }]
    : stats;
  $: closedCut = withoutClosedProjects(withOpen, $tagInfo, { showClosed: $showClosedProjects, keep: openTag });
  $: closedCount = withOpen.filter((r) => r.tag !== openTag && isClosedProject(r.tag, $tagInfo)).length;
  $: sorted = [...closedCut.rows].sort((a, b) => compareTags(a.tag, b.tag));
  $: untaggedCount = $bookTypeFilter
    ? untaggedRecords(inTypeFilter($savedPages, $bookTypeFilter, $bookTypes), $pageTags).length
    : $untaggedSummary.pageCount;
  // v3.22.0: Projects, People, Topics.
  $: groups = groupByTagType(sorted, $tagInfo);
  $: current = view?.kind === 'tag' ? view.tag : view?.kind === 'untagged' ? '\u0000untagged' : null;
</script>

<div class="tn">
  {#if closedCount && !groups.some((g) => g.id === 'project')}
    <!-- Every project is closed and hidden: keep the toggle reachable. -->
    <p class="h">Projects <span>0</span>
      <button type="button" class="closed" aria-pressed="false" on:click={toggleShowClosedProjects}
        title="List projects marked Active: No">Show closed ({closedCount})</button>
    </p>
  {/if}
  {#each groups as g (g.id)}
    <p class="h">{g.label} <span>{g.items.length}</span>
      {#if g.id === 'project' && closedCount}
        <button type="button" class="closed" class:on={$showClosedProjects} aria-pressed={$showClosedProjects}
          on:click={toggleShowClosedProjects}
          title={$showClosedProjects ? 'Hide projects marked Active: No' : 'List projects marked Active: No'}>
          {$showClosedProjects ? 'Hide' : 'Show'} closed ({closedCount})
        </button>
      {/if}
    </p>
    {#each g.items as t (t.tag)}
      {@const label = tagLabel(t.tag, $tagInfo)}
      {@const pname = isProjectTag(t.tag) ? infoOf($tagInfo, t.tag).name || '' : ''}
      {@const closed = isClosedProject(t.tag, $tagInfo)}
      <button type="button" class="row" class:on={current === t.tag} class:closed-row={closed} aria-current={current === t.tag ? 'page' : undefined}
        on:click={() => openLibraryView({ kind: 'tag', tag: t.tag })}
        title="{label}{pname ? ` ${pname}` : ''}{closed ? ' (closed project)' : ''}: {t.pages} {t.pages === 1 ? 'page' : 'pages'} in {t.notebooks} {t.notebooks === 1 ? 'notebook' : 'notebooks'}">
        <span class="name"><span class:mono={g.id === 'project'}>{label}</span>{#if pname}<span class="pname">{pname}</span>{/if}</span>
        {#if closed}
          <span class="shut" aria-label="closed project">closed</span>
        {/if}
        {#if isPlaceholderProject(t.tag) && $preliminaryToAssign}
          <span class="todo" title="{$preliminaryToAssign} {$preliminaryToAssign === 1 ? 'block' : 'blocks'} to assign a project">{$preliminaryToAssign} to assign</span>
        {/if}
        <span class="n">{t.pages}</span>
      </button>
    {/each}
  {/each}
  {#if untaggedCount || current === '\u0000untagged'}
    <p class="h">Other</p>
    <button type="button" class="row" class:on={current === '\u0000untagged'} on:click={() => openLibraryView({ kind: 'untagged' })}
      title="Pages with no tag">
      <span class="name untagged">Untagged</span>
      <span class="n">{untaggedCount}</span>
    </button>
  {/if}
  {#if !groups.length && !closedCount}
    <p class="note">No tags yet. Tag a page from the reader's tag strip or a page grid's + tag.</p>
  {/if}
</div>

<style>
  .tn { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; }
  .h { margin: 12px 0 4px; font-size: 0.8rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-secondary); }
  .h:first-child { margin-top: 0; }
  .h { display: flex; align-items: baseline; gap: 6px; }
  .closed { margin-left: auto; padding: 1px 8px; border: 1px solid var(--border); border-radius: 99px; background: none;
    color: var(--text-secondary); font-size: 0.75rem; letter-spacing: 0; text-transform: none; cursor: pointer; }
  .closed:hover { color: var(--text-primary); }
  .closed.on { border-color: var(--accent); color: var(--text-primary); }
  .h span { letter-spacing: 0; opacity: 0.8; }
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 7px 8px;
    border: none;
    border-bottom: 1px solid var(--border);
    background: none;
    color: var(--text-primary);
    font-size: 1rem;
    text-align: left;
    cursor: pointer;
  }
  .row:hover { background: rgba(255, 255, 255, 0.05); }
  .row:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .row.on { background: var(--selected-bg); box-shadow: inset 3px 0 0 var(--selected-line); border-radius: 4px; }
  .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pname { margin-left: 8px; color: var(--text-secondary); font-size: 0.9rem; }
  .mono { font-family: ui-monospace, Consolas, monospace; font-size: 0.95rem; }
  .untagged { font-style: italic; color: var(--text-secondary); }
  .n { font-size: 0.85rem; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
  .todo { padding: 0 6px; border: 1px dashed #d9a640; border-radius: 99px; background: #fff6e0; color: #8a5a00; font-size: 0.78rem; white-space: nowrap; }
  /* A closed project (Active: No), listed only under Show closed: muted, with a pill. */
  .closed-row .name { color: var(--text-secondary); }
  .closed-row .pname { opacity: 0.75; }
  .shut { padding: 0 6px; border: 1px solid var(--border); border-radius: 99px; color: var(--text-secondary); font-size: 0.75rem; white-space: nowrap; }
  .note { margin: 0; font-size: 1rem; color: var(--text-secondary); }
</style>
