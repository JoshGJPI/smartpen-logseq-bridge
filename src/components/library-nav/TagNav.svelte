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
    <h3 class="h">Projects <span>0</span>
      <button type="button" class="closed" aria-pressed="false" on:click={toggleShowClosedProjects}
        title="List projects marked Active: No">Show closed ({closedCount})</button>
    </h3>
  {/if}
  {#each groups as g (g.id)}
    <h3 class="h">{g.label} <span>{g.items.length}</span>
      {#if g.id === 'project' && closedCount}
        <button type="button" class="closed" class:on={$showClosedProjects} aria-pressed={$showClosedProjects}
          on:click={toggleShowClosedProjects}
          title={$showClosedProjects ? 'Hide projects marked Active: No' : 'List projects marked Active: No'}>
          {$showClosedProjects ? 'Hide' : 'Show'} closed ({closedCount})
        </button>
      {/if}
    </h3>
    {#each g.items as t (t.tag)}
      {@const label = tagLabel(t.tag, $tagInfo)}
      {@const pname = isProjectTag(t.tag) ? infoOf($tagInfo, t.tag).name || '' : ''}
      {@const closed = isClosedProject(t.tag, $tagInfo)}
      <button type="button" class="row" class:on={current === t.tag} class:closed-row={closed} aria-current={current === t.tag ? 'page' : undefined}
        on:click={() => openLibraryView({ kind: 'tag', tag: t.tag })}
        title="{label}{pname ? ` ${pname}` : ''}{closed ? ' (closed project)' : ''}: {t.pages} {t.pages === 1 ? 'page' : 'pages'} in {t.notebooks} {t.notebooks === 1 ? 'notebook' : 'notebooks'}">
        <span class="name"><span class:mono={g.id === 'project'} class:pre={isPlaceholderProject(t.tag)}>{label}</span>{#if pname}<span class="pname">{pname}</span>{/if}</span>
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
    <h3 class="h">Other</h3>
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
  .h { display: flex; align-items: baseline; gap: 8px; padding: 16px 0 4px; border-bottom: 1px solid var(--rule); font-size: 16px; font-weight: 600; }
  .h:first-child { padding-top: 0; }
  .h span { font-family: var(--font-body); font-size: 13px; font-weight: 400; color: var(--text-soft); }
  .closed { margin-left: auto; padding: 0; border: none; background: none; color: var(--link); font-family: var(--font-body); font-size: 12.5px; font-weight: 400; cursor: pointer; }
  .closed:hover { text-decoration: underline; }
  .row {
    display: flex; align-items: baseline; gap: 8px; width: 100%; padding: 6px 8px; border: none; border-bottom: 1px solid var(--rule); background: none;
    color: var(--text); font-size: 14px; text-align: left; cursor: pointer;
  }
  .row:hover { background: var(--hover); }
  .row:focus-visible { outline-offset: -2px; }
  /* Where you are: the same mark as the open page in the Pages panel. */
  .row.on { background: var(--select); box-shadow: inset 3px 0 0 var(--cover); }
  .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mono { font-family: var(--font-mono); font-weight: 700; }
  .pre { color: var(--attention); }
  .pname { margin-left: 10px; font-size: 13px; }
  .n { font-size: 13px; color: var(--text-soft); font-variant-numeric: tabular-nums; }
  .todo { color: var(--attention); font-size: 12.5px; white-space: nowrap; }
  /* A closed project (Active: No), listed only under Show closed: muted, and says so. */
  .closed-row .name, .shut { color: var(--text-soft); }
  .shut { font-size: 12.5px; }
  .note { font-size: 14px; color: var(--text-soft); }
</style>
