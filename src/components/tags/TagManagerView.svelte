<!--
  TagManagerView.svelte — Library › Manage tags (v3.2.0): the tag table
  (TagManager) as a Library view beside the notebooks and the tag cards, where
  pages and notebooks are already managed. It was a dialog under Settings →
  Tags. Opened from the Library home's Manage tags button (openLibraryView
  `{ kind: 'tags' }`); the breadcrumb's Library goes back.

  v3.22.0: a row's Details opens that tag's Details panel (TagDetails) beside
  the table; it closes when the tag is gone (renamed, merged or deleted).
-->
<script>
  import { tagStatsList, tagInfo } from '$stores/tags.js';
  import { withInfoOnlyTags } from '$lib/tags.js';
  import { plural } from '$lib/plural.js';
  import TagManager from './TagManager.svelte';
  import TagDetails from './TagDetails.svelte';
  import MarginPage from '../ui/MarginPage.svelte';
  import { confirmDiscard } from '$stores/confirm.js';

  let selected = null;
  let detailsDirty = false;

  // Another row's Details replaces the form, so unsaved changes are asked about first (V4-02).
  async function showDetails(t) {
    if (t === selected) return;
    if (selected && detailsDirty && !(await confirmDiscard('Your changes to these details aren’t saved.'))) return;
    detailsDirty = false;
    selected = t;
  }

  // Tags on no page that kept their details count and stay selectable (v3.22.0).
  $: all = withInfoOnlyTags($tagStatsList, $tagInfo);
  $: count = all.length;
  $: if (selected && !all.some((r) => r.tag === selected)) selected = null;
</script>

<div class="tmv"><MarginPage margin={48}><div class="tmv-in">
  <div class="tmv-head">
    <h2>Manage tags</h2>
    <span class="tmv-sum">{count} {plural(count, 'tag')} · rename, merge or delete; Details for a tag's type, names and notes; click a tag to see its pages</span>
  </div>
  <div class="tmv-body" class:split={selected}>
    <TagManager {selected} onDetails={showDetails} />
    {#if selected}
      {#key selected}
        <TagDetails tag={selected} bind:dirty={detailsDirty} onClose={() => { detailsDirty = false; selected = null; }} />
      {/key}
    {/if}
  </div>
</div></MarginPage></div>

<style>
.tmv { flex: 1; min-height: 0; overflow-y: auto; }
  .tmv-in { padding: 16px 24px 32px calc(var(--margin-col) + 24px); }
  .tmv-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 14px; margin-bottom: 10px; }
  h2 { font-size: 23px; font-weight: 600; line-height: 36px; }
  .tmv-sum { font-size: 13.5px; color: var(--text-soft); }
  .tmv-body { display: flex; align-items: flex-start; gap: 24px; }
  .tmv-body :global(.tm) { flex: 1; min-width: 0; max-width: 860px; }
  .tmv-body :global(.td) { flex: 0 0 320px; position: sticky; top: 12px; }
  /* Side by side only where the whole table still fits beside the form. */
  @media (max-width: 1640px) {
    .tmv-body.split { flex-direction: column-reverse; align-items: stretch; }
    .tmv-body :global(.td) { flex: none; width: 100%; max-width: 860px; position: static; }
  }
</style>
