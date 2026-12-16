<!--
  TagPageDetails.svelte — a tag's details at the top of its own page (v4.7.0):
  what Manage tags → Details holds (name, client, status, company, aliases,
  note), read-only, with Edit details… opening that same form in place
  (TagDetails `bare`). One write path: the form saves through stores/tags.js
  setTagInfo, as in Manage tags. The display name is the page's chip, so it is
  edited here but not repeated in the summary (lib/tag-details.js
  detailsSummary). Showing another tag closes the form.
-->
<script>
  import { tagInfo } from '$stores/tags.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { detailsSummary } from '$lib/tag-details.js';
  import TagDetails from './TagDetails.svelte';

  export let tag;

  let editing = false;
  let editingFor = null;
  $: if (tag !== editingFor) { editingFor = tag; editing = false; }
  $: summary = detailsSummary(tag, $tagInfo);
</script>

<div class="tpd">
  {#if editing}
    <TagDetails {tag} bare onClose={() => (editing = false)} onSaved={() => (editing = false)} />
  {:else}
    {#if !summary.empty}
      <dl class="tpd-sum">
        {#each summary.fields as f (f.label)}
          <div><dt>{f.label}</dt><dd>{f.value}</dd></div>
        {/each}
        {#if summary.aliases.length}
          <div><dt>Also</dt><dd class="tpd-al">{#each summary.aliases as a (a)}<span>{a}</span>{/each}</dd></div>
        {/if}
      </dl>
      {#if summary.note}<p class="tpd-note">{summary.note}</p>{/if}
    {/if}
    <button type="button" class="tpd-edit" disabled={!$dataFolderReady}
      title="Edit this tag's name, aliases and other details (the same as Manage tags → Details)"
      on:click={() => (editing = true)}>{summary.empty ? 'Add details…' : 'Edit details…'}</button>
  {/if}
</div>

<style>
  .tpd { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; margin: -8px 0 16px; font-size: 13px; color: var(--text); }
  .tpd :global(.td) { flex: 1 1 100%; }
  .tpd-sum { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 0; }
  .tpd-sum div { display: flex; gap: 6px; align-items: baseline; }
  dt { font-size: 12px; color: var(--text-soft); }
  dd { margin: 0; color: var(--text); }
  .tpd-al { display: flex; flex-wrap: wrap; gap: 4px; }
  .tpd-al span { padding: 0 7px; border: 1px solid var(--rule); border-radius: 0; background: var(--page); font-size: 12px; }
  .tpd-note { flex: 1 1 100%; margin: 0; color: var(--text-soft); white-space: pre-line; }
  .tpd-edit { padding: 2px 9px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text-soft); font-size: 12px; cursor: pointer; }
  .tpd-edit:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  .tpd-edit:disabled { opacity: 0.45; cursor: default; }
</style>
