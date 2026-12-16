<!--
  TagManager.svelte — the tag table (v3.1.0 page tags; mockup 7), shown in the
  Library's Manage tags view (TagManagerView, v3.2.0; it was a Settings
  dialog): every tag with how many pages and notebooks carry it (straight from
  the sidecar) and its type (v3.22.0), and Details (opens TagDetails beside the
  table), Rename, Merge into…, Delete; plus Reset dismissed
  suggestions. A tag's chip opens its pages. Click a column header to sort by
  it, again to reverse (remembered per viewer). After a rename, merge, delete
  or reset, a bar offers Undo until the next tag change (`tagUndo`).

  Renaming onto a name that already exists is a merge and asks first. Delete
  removes the label from pages and never touches a page. Every change is one
  locked write of `_tags.json` (stores/tags.js), rolled back with an Activity
  Log entry if it fails.
-->
<script>
  import { tick } from 'svelte';
  import {
    tagStatsList, pageTags, dismissedTags, tagInfo, renameTag, mergeTags, deleteTag, resetDismissed, tagUndo, undoTagChange
  } from '$stores/tags.js';
  import { openLibraryView } from '$stores/viewer.js';
  import { dataFolderReady } from '$stores/settings.js';
  import {
    normalizeTag, sortTagStats, nextTagStatSort, parseTagStatSort, tagTypeOf, tagLabel, renameIsMerge, withInfoOnlyTags,
    isPlaceholderProject, renameRefused, TAG_MANAGER_SORT_KEY
  } from '$lib/tags.js';
  import { readJson, write } from '$lib/safe-storage.js';
  import { plural } from '$lib/plural.js';
  import TagChip from './TagChip.svelte';
  import { confirmAction } from '$stores/confirm.js';

  /** The tag whose Details panel is open (v3.22.0), and how to open one. */
  export let selected = null;
  export let onDetails = () => {};

  const TYPE_NAMES = { project: 'Project', person: 'Person', topic: 'Topic' };

  let editing = null;   // tag being renamed
  let draft = '';
  let merging = null;   // tag whose Merge into… list is open
  let field;

  let sort = parseTagStatSort(readJson(TAG_MANAGER_SORT_KEY, null));
  // v3.22.0: tags on no page whose details were kept are listed too (0 pages), so they can be edited or deleted.
  $: rows = sortTagStats(withInfoOnlyTags($tagStatsList, $tagInfo).map((r) => ({ ...r, type: tagTypeOf(r.tag, $tagInfo) })), sort);

  const COLUMNS = [
    { by: 'tag', label: 'Tag' },
    { by: 'type', label: 'Type' },
    { by: 'pages', label: 'Pages' },
    { by: 'notebooks', label: 'Notebooks' }
  ];

  function sortBy(by) {
    sort = nextTagStatSort(sort, by);
    write(TAG_MANAGER_SORT_KEY, JSON.stringify(sort));
  }

  // Reactive, so the headers re-render when `sort` changes.
  $: ariaSort = (by) => (sort.by === by ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
  $: dismissedCount = Object.values($dismissedTags).reduce((n, l) => n + l.length, 0);
  $: disabled = !$dataFolderReady;

  const pagesOf = (tag) => rows.find((r) => r.tag === tag)?.pages || 0;
  const n = (k) => `${k} ${plural(k, 'page')}`;
  // Names in the confirms are the tags' labels (v4.0.0), never raw keys.
  const name = (tag) => tagLabel(tag, $tagInfo);

  async function startRename(tag) {
    merging = null;
    editing = tag;
    draft = tag;
    await tick();
    field && field.select();
  }

  async function commitRename() {
    const from = editing;
    const to = normalizeTag(draft);
    editing = null;
    if (!from || !to || to === from || renameRefused(from, to)) return;
    if (renameIsMerge($pageTags, $tagInfo, to)) {
      if (!(await confirmAction({
        title: `Merge “${name(from)}” into “${name(to)}”?`,
        message: `“${name(to)}” already exists. ${n(pagesOf(from))} relabelled; “${name(from)}” is removed.`,
        confirmLabel: 'Merge',
        destructive: true
      }))) return;
    }
    await renameTag(from, to);
  }

  function onKey(e) {
    if (e.key === 'Enter') { e.preventDefault(); commitRename(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); editing = null; }
  }

  async function merge(from, into) {
    merging = null;
    if (!into || into === from) return;
    if (!(await confirmAction({
      title: `Merge “${name(from)}” into “${name(into)}”?`,
      message: `${n(pagesOf(from))} relabelled; “${name(from)}” is removed.`,
      confirmLabel: 'Merge',
      destructive: true
    }))) return;
    await mergeTags(from, into);
  }

  async function remove(tag) {
    const onPages = pagesOf(tag);
    if (!(await confirmAction({
      title: onPages ? `Delete the tag “${name(tag)}”?` : `Forget “${name(tag)}”?`,
      message: onPages
        ? `It comes off ${n(onPages)}. The pages themselves are not touched.`
        : 'It is on no page; its details are forgotten.',
      confirmLabel: onPages ? 'Delete tag' : 'Forget',
      destructive: true
    }))) return;
    await deleteTag(tag);
  }

  async function reset() {
    if (!(await confirmAction({
      title: 'Bring back dismissed suggestions?',
      message: `${dismissedCount} dismissed ${plural(dismissedCount, 'suggestion')} will be suggested again.`,
      confirmLabel: 'Bring back',
      destructive: false
    }))) return;
    await resetDismissed();
  }
</script>

<div class="tm">
  {#if $tagUndo && !disabled}
    <div class="undo" role="status">
      <span class="undo-msg">{$tagUndo.label}.</span>
      <button type="button" class="undo-btn" on:click={undoTagChange}>Undo</button>
      <button type="button" class="undo-x" aria-label="Dismiss" title="Dismiss" on:click={() => tagUndo.set(null)}>×</button>
    </div>
  {/if}
  {#if disabled}
    <p class="help">Choose a data folder to manage tags.</p>
  {:else if !rows.length}
    <p class="help">No tags yet. Tag a page beside it in the reader, or Select pages in a notebook's grid and add a tag to all of them.</p>
  {:else}
    <table>
      <thead>
        <tr>
          {#each COLUMNS as c (c.by)}
            <th aria-sort={ariaSort(c.by)}>
              <button type="button" class="sort" class:on={sort.by === c.by} on:click={() => sortBy(c.by)} title="Sort by {c.label.toLowerCase()}">
                {c.label}<span class="arrow" aria-hidden="true">{sort.by === c.by ? (sort.dir === 'asc' ? '▲' : '▼') : ''}</span>
              </button>
            </th>
          {/each}
          <th><span class="sr">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {#each rows as r (r.tag)}
          <tr class:sel={selected === r.tag}>
            <td class="name">
              {#if editing === r.tag}
                <input bind:this={field} bind:value={draft} aria-label="New name for {r.tag}" on:keydown={onKey} on:blur={commitRename} />
              {:else}
                <TagChip tag={r.tag} onClick={() => openLibraryView({ kind: 'tag', tag: r.tag })} title="Show the pages tagged {tagLabel(r.tag, $tagInfo)}" />
              {/if}
            </td>
            <td class="type">{TYPE_NAMES[r.type]}</td>
            <td>{r.pages}</td>
            <td>{r.notebooks}</td>
            <td class="acts">
              {#if merging === r.tag}
                <select aria-label="Merge {r.tag} into" on:change={(e) => merge(r.tag, e.currentTarget.value)} on:blur={() => (merging = null)}>
                  <option value="">Merge into…</option>
                  {#each rows.filter((x) => x.tag !== r.tag && !isPlaceholderProject(x.tag)) as o (o.tag)}<option value={o.tag}>{o.tag}</option>{/each}
                </select>
              {:else}
                <button type="button" class:on={selected === r.tag} aria-pressed={selected === r.tag}
                  on:click={() => onDetails(selected === r.tag ? null : r.tag)}>Details</button>
                {@const builtIn = isPlaceholderProject(r.tag)}
                <button type="button" disabled={builtIn} title={builtIn ? 'PRELIMINARY is built in: it keeps its name' : null}
                  on:click={() => startRename(r.tag)}>Rename</button>
                <button type="button" disabled={rows.length < 2 || builtIn} title={builtIn ? 'Assign its blocks from its tag page instead' : null}
                  on:click={() => { editing = null; merging = r.tag; }}>Merge into…</button>
                <button type="button" class="del" on:click={() => remove(r.tag)}>Delete</button>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
  {#if !disabled}
    <div class="foot">
      <button type="button" disabled={!dismissedCount} on:click={reset}>Reset dismissed suggestions{dismissedCount ? ` (${dismissedCount})` : ''}</button>
    </div>
    <p class="help">Tags are kept in pages/_tags.json beside your pages; they never change a page's ink or transcript.</p>
  {/if}
</div>

<style>
  .tm { font-size: 13px; color: var(--text); }
  table { width: 100%; border-collapse: collapse; background: var(--paper); border: 1px solid var(--rule); border-radius: var(--radius); }
  th, td { padding: 7px 10px; border-bottom: 1px solid var(--rule-soft); text-align: left; vertical-align: middle; }
  tbody tr:last-child td { border-bottom: none; }
  th { font-size: 12px; font-weight: 600; color: var(--text-soft); }
  td { font-variant-numeric: tabular-nums; }
  th button.sort {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
  }
  th button.sort:hover { background: none; color: var(--text); }
  th button.sort.on { color: var(--link); }
  .arrow { display: inline-block; width: 8px; font-size: 12px; }
  td.name { max-width: 260px; }
  td.type { font-size: 12px; color: var(--text-soft); }
  tr.sel td { background: var(--select); }
  .acts button.on { border-color: var(--link); color: var(--link); background: var(--select); }
  .acts { text-align: right; white-space: nowrap; }
  button, select, input {
    padding: 3px 9px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    color: var(--text-soft);
    font-size: 12px;
    cursor: pointer;
  }
  .acts button + button { margin-left: 4px; }
  button:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  button:disabled { opacity: 0.45; cursor: default; }
  button.del { color: var(--destructive); }
  button.del:hover:not(:disabled) { border-color: var(--destructive-hover); background: var(--destructive-hover); color: var(--paper); }
  input { width: 100%; cursor: text; color: var(--text); }
  input:focus, select:focus { outline: none; border-color: var(--link); }
  .foot { margin-top: 12px; }
  .undo {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 12px;
    padding: 7px 10px 7px 14px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--select);
    color: var(--link);
  }
  .undo-msg { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .undo-btn { border-color: var(--link); color: var(--link); font-weight: 600; }
  .undo-btn:hover:not(:disabled) { background: var(--select); color: var(--link); }
  .undo-x { border: none; background: none; color: var(--link); font-size: 16px; line-height: 1; padding: 0 4px; }
  .undo-x:hover:not(:disabled) { background: none; color: var(--text); }
  .help { margin: 10px 0 0; font-size: 12px; color: var(--text-soft); line-height: 1.5; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
</style>
