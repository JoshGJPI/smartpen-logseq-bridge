<!--
  NotebookCard.svelte — one notebook on the Library home (reading-first
  package E): a fan of its three most recently written pages, its name and
  volume, page count, when it was written and how much is transcribed. Its
  notebook type (v3.15.0) shows quietly beside the name.

  Field Book slice 6: under the name, what is in it: the project numbers written last (a click opens the project's page),
  open tasks and sketches (`facts`, lib/library-facts.js). Every number is from scan records, the tags, the task rows and the
  capture-date index, no page reads. Only the fan's thumbnails read pages, lazily (PageThumb).

  v4.0.0 (V4-21): "12 to relink · Relink all…" when some of its transcribed pages are not linked to their ink
  (lib/library-contents.js toRelinkCount); Relink all… opens Relink old transcripts scoped to this notebook
  (RelinkOldDialog `book`). The fan, the name and its dates are one button; the numbers and Relink all… are their own.
-->
<script>
  import PageThumb from './PageThumb.svelte';
  import { writtenRange, relativeDay } from '$lib/library-home.js';
  import { plural } from '$lib/plural.js';
  import { bookTypes } from '$stores/book-types.js';
  import { bookTypeOf } from '$lib/book-types.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { notebookName, volumeLabel } from '$utils/formatting.js';
  import { pagesByBook } from '$stores';
  import { timelineIndex } from '$stores/timeline.js';
  import { toRelinkCount } from '$lib/library-contents.js';
  import { openTaskText } from '$lib/library-facts.js';
  import { openLibraryView } from '$stores/viewer.js';
  import { tagInfo } from '$stores/tags.js';
  import { infoOf, tagLabel } from '$lib/tags.js';
  import TagChip from '../tags/TagChip.svelte';
  import Icon from '../ui/Icon.svelte';
  import RelinkOldDialog from '../dialog/RelinkOldDialog.svelte';

  /** A card from notebookCards(). */
  export let card;
  /** What is in it (lib/library-facts.js notebookFacts), or undefined. */
  export let facts = undefined;
  /** (book) => void */
  export let onOpen = () => {};

  const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

  $: range = writtenRange(card.first, card.last);
  $: lastLabel = card.last ? relativeDay(card.last) : '';
  $: meta = `${card.pageCount} ${plural(card.pageCount, 'page')}` + (lastLabel ? ` · last written ${lastLabel}` : '');
  $: type = bookTypeOf(card.book, $bookTypes);
  // The volume shows as a chip, so the name leaves it off (v3.32.0; Vol 1 too when there's a Vol 2).
  $: shortName = notebookName(card.book, $bookAliases, { volume: false });
  $: vol = $bookAliases && volumeLabel(card.book); // read again when the names (and known volumes) change
  $: fan = card.fan.slice(0, 3).reverse(); // oldest at the back, newest on top
  $: toRelink = toRelinkCount($pagesByBook[card.book], card.book, $timelineIndex);
  let relinkOpen = false;

  const SHOWN = 3;
  $: projects = facts?.projects || [];
  // One more row is cheaper than "1 more".
  $: shown = projects.length === SHOWN + 1 ? projects : projects.slice(0, SHOWN);
  $: more = projects.length - shown.length;
  $: notes = [openTaskText(facts), facts?.sketches ? `${facts.sketches} ${plural(facts.sketches, 'sketch', 'sketches')}` : ''].filter(Boolean).join(' · ');
</script>

<article class="nc">
  <button type="button" class="nc-open" on:click={() => onOpen(card.book)}
    title="Open {card.name}: {card.pageCount} {plural(card.pageCount, 'page')}, {card.strokes.toLocaleString()} {plural(card.strokes, 'stroke')}">
    <span class="nc-fan" class:n2={fan.length === 2} class:n1={fan.length === 1}>
      {#each fan as r, i (`${r.book}/${idOf(r)}`)}
        <span class="nc-sheet s{fan.length - 1 - i}">
          <PageThumb book={r.book} pageId={idOf(r)} height="100%" />
        </span>
      {/each}
    </span>
    <span class="nc-title">
      <span class="nc-name">{shortName}</span>
      {#if vol}<span class="nc-vol" title="{vol} of this notebook">{vol}</span>{/if}
      {#if type}<span class="nc-type" title="Notebook type">{type}</span>{/if}
    </span>
    <span class="nc-meta">{meta}</span>
    <span class="nc-range">{range || 'No dated ink'}</span>
  </button>

  {#if shown.length}
    <ul class="nc-projects" aria-label="Projects in {card.name}">
      {#each shown as p (p.tag)}
        {@const name = infoOf($tagInfo, p.tag).name || ''}
        <li>
          <button type="button" on:click={() => openLibraryView({ kind: 'tag', tag: p.tag })}
            title="Open {tagLabel(p.tag, $tagInfo)}{name ? ` ${name}` : ''}: {p.pages} {plural(p.pages, 'page')} in this notebook">
            <TagChip tag={p.tag} /><span class="pn">{name}</span><span class="pp">{p.pages} pp</span>
          </button>
        </li>
      {/each}
      {#if more > 0}<li class="nc-more">{more} more {plural(more, 'project')}</li>{/if}
    </ul>
  {/if}

  <div class="nc-foot">
    {#if notes}<div>{notes}</div>{/if}
    <div class="nc-tx" title="{card.transcribed} of {card.pageCount} {plural(card.pageCount, 'page')} transcribed">
      <span class="nc-bar"><span class="nc-fill" style="width: {card.transcribedPct}%"></span></span>
      <span>{card.transcribedPct}% transcribed</span>
    </div>
    {#if toRelink}
      <div class="nc-relink">
        <span title="Transcribed pages whose lines aren’t linked to their ink yet"><Icon name="refresh" size={13} /> {toRelink} to relink</span>
        <button type="button" on:click={() => (relinkOpen = true)}
          title="Link these pages' lines to their ink, keeping the text (preview first)">Relink all…</button>
      </div>
    {/if}
  </div>
</article>

<RelinkOldDialog bind:open={relinkOpen} book={card.book} />

<style>
  .nc { display: flex; flex-direction: column; min-width: 0; border: 1px solid var(--rule); background: var(--paper); }
  .nc:hover { border-color: var(--link); }
  .nc-open { display: flex; flex-direction: column; min-width: 0; padding: 0 0 8px; border: none; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .nc-open:hover .nc-name { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
  .nc-open:focus-visible { outline-offset: -2px; }

  /* Three sheets, fanned: the newest on top and in front. */
  .nc-fan { position: relative; height: 136px; background: var(--hover); border-bottom: 1px solid var(--rule); overflow: hidden; }
  .nc-sheet { position: absolute; top: 14px; bottom: -14px; left: 50%; width: 44%; border: 1px solid var(--rule); background: var(--paper); overflow: hidden; }
  .nc-sheet.s0 { transform: translateX(-50%); z-index: 3; }
  .nc-sheet.s1 { transform: translateX(-96%) rotate(-4deg); z-index: 2; }
  .nc-sheet.s2 { transform: translateX(-4%) rotate(4deg); z-index: 1; }
  .nc-fan.n2 .nc-sheet.s1 { transform: translateX(-80%) rotate(-4deg); }

  .nc-title { display: flex; align-items: baseline; gap: 10px; min-width: 0; padding: 10px 14px 1px; }
  .nc-name { font-family: var(--font-head); font-size: 20px; font-weight: 600; line-height: 26px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nc-vol { flex: none; font-family: var(--font-head); font-size: 16px; font-weight: 600; }
  .nc-type { margin-left: auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-soft); font-size: 13px; }
  .nc-meta, .nc-range { padding: 0 14px; font-size: 13px; }
  .nc-range { color: var(--text-soft); }

  .nc-projects { list-style: none; border-top: 1px solid var(--rule); }
  .nc-projects button {
    display: flex; align-items: center; gap: 10px; width: 100%; padding: 5px 14px; border: none; border-bottom: 1px solid var(--rule);
    background: none; color: var(--text); font-size: 13px; text-align: left; cursor: pointer;
  }
  .nc-projects button:hover { background: var(--hover); }
  .nc-projects button:focus-visible { outline-offset: -2px; }
  .nc-projects :global(.tg) { flex: none; }
  .nc-more { padding: 6px 14px 0; font-size: 13px; color: var(--text-soft); }
  .pn { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pp { color: var(--text-soft); font-variant-numeric: tabular-nums; white-space: nowrap; }

  .nc-foot { display: flex; flex-direction: column; gap: 3px; margin-top: auto; padding: 8px 14px 11px; font-size: 13px; color: var(--text-soft); }
  .nc-tx { display: flex; align-items: center; gap: 10px; }
  .nc-bar { flex: 1; height: 4px; background: var(--rule-soft); overflow: hidden; }
  .nc-fill { display: block; height: 100%; background: var(--bar); }
  .nc-relink { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .nc-relink span { display: inline-flex; align-items: center; gap: 5px; color: var(--attention); }
  .nc-relink button { padding: 0; border: none; background: none; color: var(--link); font-size: 13px; cursor: pointer; }
  .nc-relink button:hover { text-decoration: underline; }
</style>
