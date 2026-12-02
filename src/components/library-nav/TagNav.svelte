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
-->
<script>
  import { untaggedSummary, openLibraryView } from '$stores';
  import { tagStatsList, tagInfo } from '$stores/tags.js';
  import { compareTags, groupByTagType, tagLabel, isPlaceholderProject, isProjectTag, infoOf } from '$lib/tags.js';
  import { preliminaryToAssign } from '$stores/preliminary.js';

  /** The open Library view (`libraryView`), to mark the current tag. */
  export let view = null;

  $: sorted = [...$tagStatsList].sort((a, b) => compareTags(a.tag, b.tag));
  // v3.22.0: Projects, People, Topics.
  $: groups = groupByTagType(sorted, $tagInfo);
  $: current = view?.kind === 'tag' ? view.tag : view?.kind === 'untagged' ? '\u0000untagged' : null;
</script>

<div class="tn">
  {#each groups as g (g.id)}
    <p class="h">{g.label} <span>{g.items.length}</span></p>
    {#each g.items as t (t.tag)}
      {@const label = tagLabel(t.tag, $tagInfo)}
      {@const pname = isProjectTag(t.tag) ? infoOf($tagInfo, t.tag).name || '' : ''}
      <button type="button" class="row" class:on={current === t.tag} aria-current={current === t.tag ? 'page' : undefined}
        on:click={() => openLibraryView({ kind: 'tag', tag: t.tag })}
        title="{label}{pname ? ` ${pname}` : ''}: {t.pages} {t.pages === 1 ? 'page' : 'pages'} in {t.notebooks} {t.notebooks === 1 ? 'notebook' : 'notebooks'}">
        <span class="name"><span class:mono={g.id === 'project'}>{label}</span>{#if pname}<span class="pname">{pname}</span>{/if}</span>
        {#if isPlaceholderProject(t.tag) && $preliminaryToAssign}
          <span class="todo" title="{$preliminaryToAssign} {$preliminaryToAssign === 1 ? 'block' : 'blocks'} to assign a project">{$preliminaryToAssign} to assign</span>
        {/if}
        <span class="n">{t.pages}</span>
      </button>
    {/each}
  {/each}
  {#if $untaggedSummary.pageCount}
    <p class="h">Other</p>
    <button type="button" class="row" class:on={current === '\u0000untagged'} on:click={() => openLibraryView({ kind: 'untagged' })}
      title="Pages with no tag">
      <span class="name untagged">Untagged</span>
      <span class="n">{$untaggedSummary.pageCount}</span>
    </button>
  {/if}
  {#if !groups.length}
    <p class="note">No tags yet. Tag a page from the reader's tag strip or a page grid's + tag.</p>
  {/if}
</div>

<style>
  .tn { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; }
  .h { margin: 12px 0 4px; font-size: 0.8rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-secondary); }
  .h:first-child { margin-top: 0; }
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
  .note { margin: 0; font-size: 1rem; color: var(--text-secondary); }
</style>
