<!--
  TagMergeButton.svelte — Merge into… on a tag's own page (v4.7.0): pick another
  tag (grouped Projects, People, Topics, by label; lib/tag-merge.js), confirm,
  then the same stores/tags.js mergeTags() as Manage tags (one `_tags.json`
  write: pages, details, block corrections), shown in the shared toast with
  Undo. The page then shows the tag it was merged into, replacing this one in
  Back / Forward (this tag no longer exists). Never offered on PRELIMINARY.
-->
<script>
  import { tick } from 'svelte';
  import { tagStatsList, tagInfo, mergeTags } from '$stores/tags.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { openLibraryView } from '$stores/viewer.js';
  import { replaceNextView } from '$stores/view-history.js';
  import { confirmAction } from '$stores/confirm.js';
  import { withInfoOnlyTags } from '$lib/tags.js';
  import { mergeTargetGroups, mergeConfirmText, canMergeFrom } from '$lib/tag-merge.js';

  export let tag;

  let picking = false;
  let busy = false;
  let field;

  $: rows = withInfoOnlyTags($tagStatsList, $tagInfo);
  $: groups = mergeTargetGroups(tag, rows.map((r) => r.tag), $tagInfo);
  $: pages = rows.find((r) => r.tag === tag)?.pages || 0;
  $: if (tag) picking = false;

  async function open() {
    picking = true;
    await tick();
    field && field.focus();
  }

  async function merge(into) {
    picking = false;
    if (!into || into === tag) return;
    const text = mergeConfirmText(tag, into, $tagInfo, pages);
    if (!(await confirmAction({ ...text, confirmLabel: 'Merge', destructive: true }))) return;
    busy = true;
    try {
      if (await mergeTags(tag, into, { toast: true })) {
        replaceNextView();
        openLibraryView({ kind: 'tag', tag: into });
      }
    } finally {
      busy = false;
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); picking = false; }
  }
</script>

{#if canMergeFrom(tag)}
  {#if picking}
    <select bind:this={field} class="tmb" aria-label="Merge {tag} into"
      on:change={(e) => merge(e.currentTarget.value)} on:blur={() => (picking = false)} on:keydown={onKey}>
      <option value="">Merge into…</option>
      {#each groups as g (g.type)}
        <optgroup label={g.name}>
          {#each g.tags as o (o.tag)}<option value={o.tag}>{o.label}{o.label !== o.tag ? ` (${o.tag})` : ''}</option>{/each}
        </optgroup>
      {/each}
    </select>
  {:else}
    <button type="button" class="tmb" disabled={!$dataFolderReady || busy || !groups.length}
      title={groups.length ? 'Merge this tag into another: its pages take that tag, and this one is removed' : 'No other tag to merge into'}
      on:click={open}>Merge into…</button>
  {/if}
{/if}

<style>
  .tmb { padding: 3px 10px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text-soft); font-size: 12px; cursor: pointer; }
  button.tmb:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  button.tmb:disabled { opacity: 0.45; cursor: default; }
  select.tmb:focus { outline: none; border-color: var(--link); }
</style>
