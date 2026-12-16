<!--
  TagDetails.svelte — Manage tags → a tag's Details (v3.22.0, spec Phase C.3):
  its type, display name, aliases, company or client, and a note.

  A project number's type is fixed (Job or Proposal, by its pattern) and it has
  a name, client, Active and, for a proposal, the job it became. A keyword
  switches between Person and Topic; a person has a company. Display names and
  aliases keep their capitals (Phase D matches people case-sensitively); the
  tag itself stays lowercase.

  Save writes the one record at once through stores/tags.js setTagInfo (the
  `info` section of pages/_tags.json, same lock as page tags; rolled back with
  an Activity Log entry if the write fails). The form is rebuilt from the store
  whenever the tag or its stored record changes. lib/tag-details.js maps the
  form to the record.

  v4.7.0: the tag's own page edits with the same form (TagPageDetails): `bare`
  drops the chip / ✕ header and shows Cancel in place of Revert; a save that
  wrote calls `onSaved()`. A failed write says so under the buttons.
-->
<script>
  import { tagInfo, setTagInfo } from '$stores/tags.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { detailsDraft, detailsRecord, detailsChanged } from '$lib/tag-details.js';
  import { infoOf, isPlaceholderProject } from '$lib/tags.js';
  import TagChip from './TagChip.svelte';
  import { confirmDiscard } from '$stores/confirm.js';

  export let tag;
  export let onClose = () => {};
  /** Out: the form holds changes not saved (TagManagerView asks before showing another tag, V4-02). */
  export let dirty = false;
  /** The tag page's inline form: no header, Cancel closes (asking once something changed). */
  export let bare = false;
  /** Called after a save that wrote. */
  export let onSaved = () => {};

  let draft = detailsDraft(tag, $tagInfo);
  let saving = false;
  let failed = false;
  let shownFor = null;

  // Rebuild the form when another tag is chosen or its stored record changes.
  $: stored = JSON.stringify(infoOf($tagInfo, tag));
  $: if (`${tag}|${stored}` !== shownFor) {
    shownFor = `${tag}|${stored}`;
    draft = detailsDraft(tag, $tagInfo);
  }
  $: placeholder = isPlaceholderProject(tag);
  $: project = draft.type === 'project' && !placeholder;
  $: changed = detailsChanged(tag, $tagInfo, draft);
  $: dirty = changed;
  $: disabled = !$dataFolderReady || saving;

  async function save() {
    if (!changed) return;
    saving = true;
    failed = false;
    let ok = false;
    try {
      ok = await setTagInfo(tag, detailsRecord(tag, draft));
    } finally {
      saving = false;
    }
    if (ok) onSaved();
    else failed = true;
  }

  function revert() {
    draft = detailsDraft(tag, $tagInfo);
  }

  // Escape and ✕ ask once the form has unsaved changes (V4-02); Revert stays immediate.
  async function requestClose() {
    if (changed && !(await confirmDiscard('Your changes to these details aren’t saved.'))) return;
    onClose();
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); requestClose(); }
  }
</script>

<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<section class="td" class:bare aria-label="Details of {tag}" on:keydown={onKey}>
  {#if !bare}
    <header>
      <TagChip {tag} />
      <button type="button" class="x" aria-label="Close" title="Close" on:click={requestClose}>✕</button>
    </header>
  {/if}

  <form on:submit|preventDefault={save}>
    <div class="row">
      <span class="lab">Type</span>
      {#if placeholder}
        <span class="fixed">Project · placeholder <small>(built in: assign its blocks from its tag page)</small></span>
      {:else if project}
        <span class="fixed">Project · {draft.kind === 'proposal' ? 'proposal' : 'job'} <small>(set by the number)</small></span>
      {:else}
        <div class="seg" role="radiogroup" aria-label="Type">
          <label class:on={draft.type === 'topic'}><input type="radio" bind:group={draft.type} value="topic" {disabled} />Topic</label>
          <label class:on={draft.type === 'person'}><input type="radio" bind:group={draft.type} value="person" {disabled} />Person</label>
        </div>
      {/if}
    </div>

    {#if project}
      <label class="row"><span class="lab">Name</span><input bind:value={draft.name} {disabled} placeholder="Project name" /></label>
      <label class="row"><span class="lab">Client</span><input bind:value={draft.client} {disabled} /></label>
      <label class="row"><span class="lab">Active</span>
        <select bind:value={draft.active} {disabled}>
          <option value={null}>Not set</option>
          <option value={true}>Active</option>
          <option value={false}>Closed</option>
        </select>
      </label>
      {#if draft.kind === 'proposal'}
        <label class="row"><span class="lab">Became job</span><input bind:value={draft.job} {disabled} placeholder="2327-018" /></label>
      {/if}
    {:else if !placeholder}
      <label class="row"><span class="lab">Display name</span><input bind:value={draft.label} {disabled} placeholder={tag} /></label>
      {#if draft.type === 'person'}
        <label class="row"><span class="lab">Company</span><input bind:value={draft.company} {disabled} /></label>
      {/if}
    {/if}
    <label class="row"><span class="lab">Aliases</span><input bind:value={draft.aliases} {disabled} placeholder="Comma-separated" /></label>
    <label class="row top"><span class="lab">Note</span><textarea rows="3" bind:value={draft.note} {disabled}></textarea></label>

    {#if placeholder}
      <p class="help">A block starts where PRELIMINARY is written in capitals; aliases count as written (PRELIM, not prelim).</p>
    {/if}
    {#if draft.type === 'person'}
      <p class="help">Names and aliases keep their capitals: “Rich” is a person, “rich” is a word.</p>
    {/if}

    <div class="acts">
      <button type="submit" class="save" disabled={disabled || !changed}>{saving ? 'Saving…' : 'Save'}</button>
      {#if bare}
        <button type="button" disabled={saving} on:click={requestClose}>Cancel</button>
      {:else}
        <button type="button" disabled={disabled || !changed} on:click={revert}>Revert</button>
      {/if}
    </div>
    {#if failed}
      <p class="err" role="alert">Couldn’t save these details. The Activity Log has the reason.</p>
    {/if}
  </form>
</section>

<style>
  .td { padding: 12px 14px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); font-size: 13px; color: var(--text); }
  header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
  header :global(.tg) { font-size: 13px; padding: 2px 10px; }
  .x { border: none; background: none; color: var(--text-soft); font-size: 18px; line-height: 1; padding: 0 4px; cursor: pointer; }
  .x:hover { color: var(--text); }
  form { display: flex; flex-direction: column; gap: 8px; }
  .row { display: grid; grid-template-columns: 96px 1fr; align-items: center; gap: 8px; }
  .row.top { align-items: start; }
  .lab { font-size: 12px; color: var(--text-soft); }
  .fixed { color: var(--date); font-weight: 600; }
  .fixed small { color: var(--text-soft); font-weight: 400; }
  input, select, textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 4px 8px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text);
    font: inherit;
    font-size: 12.5px;
  }
  textarea { resize: vertical; }
  input:focus, select:focus, textarea:focus { outline: none; border-color: var(--link); }
  .seg { display: inline-flex; width: max-content; }
  .seg label { padding: 3px 12px; cursor: pointer; color: var(--text-soft); font-size: 12px; background: none; border: none; border-bottom: 2px solid var(--rule); }
  .seg label.on { background: none; color: var(--text); font-weight: 600; border-bottom-color: var(--text); }
  .seg input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .td.bare { max-width: 560px; }
  .err { margin: 0; font-size: 12px; color: var(--error); }
  .help { margin: 0; font-size: 12px; color: var(--text-soft); }
  .acts { display: flex; gap: 6px; margin-top: 4px; }
  .acts button { padding: 4px 12px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text-soft); font-size: 12px; cursor: pointer; }
  .acts button:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  .acts .save { border-color: var(--link); color: var(--link); font-weight: 600; }
  button:disabled { opacity: 0.45; cursor: default; }
</style>
