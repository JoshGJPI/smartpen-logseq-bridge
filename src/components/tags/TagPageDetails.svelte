<!--
  TagPageDetails.svelte — a tag's details at the top of its own page (v4.7.0):
  what Manage tags → Details holds (name, client, status, company, aliases,
  note), read-only, with Edit details… opening that same form in place
  (TagDetails `bare`). One write path: the form saves through stores/tags.js
  setTagInfo, as in Manage tags. The display name is the page's chip, so it is
  edited here but not repeated in the summary (lib/tag-details.js
  detailsSummary); nor is a project's name, which the page's heading says after the number (Field Book slice 6). Showing another tag closes the form.
-->
<script>
  import { tagInfo } from '$stores/tags.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { detailsSummary } from '$lib/tag-details.js';
  import TagDetails from './TagDetails.svelte';
  import TextButton from '../ui/TextButton.svelte';

  export let tag;

  let editing = false;
  let editingFor = null;
  $: if (tag !== editingFor) { editingFor = tag; editing = false; }
  $: summary = detailsSummary(tag, $tagInfo);
  $: fields = summary.fields.filter((f) => f.label !== 'Name');
  $: listed = fields.length > 0 || summary.aliases.length > 0;
</script>

<div class="tpd">
  {#if editing}
    <TagDetails {tag} bare onClose={() => (editing = false)} onSaved={() => (editing = false)} />
  {:else}
    {#if listed}
      <dl class="tpd-sum">
        {#each fields as f (f.label)}
          <div><dt>{f.label}</dt><dd>{f.value}</dd></div>
        {/each}
        {#if summary.aliases.length}
          <div><dt>Also written</dt><dd>{summary.aliases.join(', ')}</dd></div>
        {/if}
      </dl>
    {/if}
    <TextButton tone="link" disabled={!$dataFolderReady}
      title="Edit this tag's name, aliases and other details (the same as Manage tags → Details)"
      on:click={() => (editing = true)}>{summary.empty ? 'Add details…' : 'Edit details…'}</TextButton>
    {#if summary.note}<p class="tpd-note">{summary.note}</p>{/if}
  {/if}
</div>

<style>
  .tpd { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 14px; margin-top: 2px; font-size: 13.5px; }
  .tpd :global(.td) { flex: 1 1 100%; margin-top: 8px; }
  .tpd :global(.text-button) { margin-left: -6px; }
  .tpd-sum { display: flex; flex-wrap: wrap; gap: 2px 20px; margin-right: 6px; }
  .tpd-sum div { display: flex; gap: 6px; align-items: baseline; }
  dt { color: var(--text-soft); }
  .tpd-note { flex: 1 1 100%; max-width: 90ch; color: var(--text-soft); white-space: pre-line; }
</style>
