<!--
  TagCardGrid.svelte — the Library home in Tag grouping (v3.1.0 page tags;
  mockup 4): project-number tags under Projects, Person tags under People and
  the other keywords under Topics (v3.22.0), each in the chosen sort, then the dashed Untagged card. A card opens that tag's
  pages across notebooks (TagPages) through openLibraryView. Everything comes
  from derived stores (sidecar + scan); nothing here reads a page.

  v3.11.0: each group header folds its group shut (collapsedTagGroups), and the
  display is Cards (TagCard, thumbnail fans; the default) or List (TagPill,
  one ruled row each), both remembered per viewer. The list never loads a
  thumbnail.
-->
<script>
  import {
    tagCardList, untaggedSummary, libraryTagSort, libraryTagView, collapsedTagGroups, toggleTagGroup, openLibraryView
  } from '$stores';
  import { tagInfo } from '$stores/tags.js';
  import { sortTagCards, groupByTagType } from '$lib/tags.js';
  import { visibleTaskRows } from '$stores/tasks.js';
  import { openTasksByTag } from '$lib/library-facts.js';
  import FoldHeading from './FoldHeading.svelte';
  import TagCard from './TagCard.svelte';
  import TagPill from './TagPill.svelte';

  $: sorted = sortTagCards($tagCardList, $libraryTagSort);
  // v3.22.0: Projects, People, Topics (lib/tags.js groupByTagType), keyed by type.
  $: groups = groupByTagType(sorted, $tagInfo).map((g) => ({ ...g, cards: g.items }));
  $: pills = $libraryTagView === 'pills';
  $: tasks = openTasksByTag($visibleTaskRows);
  $: Item = pills ? TagPill : TagCard;
</script>

{#if !sorted.length}
  <div class="tcg-msg">
    <p>No tags yet.</p>
    <p class="sub">Tag a page beside it in the reader, or Select pages in a notebook's grid and add a tag to all of them.</p>
  </div>
{/if}

{#each groups as g (g.id)}
  {@const open = !$collapsedTagGroups.includes(g.id)}
  <section class="tcg-sec">
    <FoldHeading label={g.label} count={String(g.cards.length)} {open} onToggle={() => toggleTagGroup(g.id)} />
    {#if open}
      <div class="tcg" class:pills>
        {#each g.cards as card (card.tag)}
          <svelte:component this={Item} {card} tasks={tasks.get(card.tag)} onOpen={() => openLibraryView({ kind: 'tag', tag: card.tag })} />
        {/each}
      </div>
    {/if}
  </section>
{/each}

{#if $untaggedSummary.pageCount}
  <section class="tcg-sec">
    {#if sorted.length}<h3 class="sr">Untagged</h3>{/if}
    <div class="tcg" class:pills>
      <svelte:component this={Item} card={$untaggedSummary} untagged onOpen={() => openLibraryView({ kind: 'untagged' })} />
    </div>
  </section>
{/if}

<style>
  .tcg-sec { padding: 0 24px 0 calc(var(--margin-col) + 24px); }
  .tcg { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; padding: 12px 0 4px; }
  .tcg.pills { grid-template-columns: repeat(auto-fill, minmax(440px, 1fr)); gap: 0 32px; padding-top: 0; }
  h3.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .tcg-msg { padding: 24px 24px 24px calc(var(--margin-col) + 24px); font-size: 14px; color: var(--text-soft); }
  .tcg-msg .sub { margin-top: 6px; font-size: 13px; }
</style>
