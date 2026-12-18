<!--
  FeedLines.svelte: a sitting's text beside its ink (Field Book slice 2): one ruled row per line, task boxes that tick the task
  in place (v5.0.0, through stores/tasks.js toggleTask, the one write path),
  the date words underlined where the ink has a date mark. As many rows as the ink is tall, then "N more lines".
  With no text: what to do about it. The rows come from lib/viewer/feed-lines.js; nothing here reads a page.
-->
<script>
  import { savedPages } from '$stores/saved-pages.js';
  import { openRelink } from '$stores/relink.js';
  import { loadPageIntoEditor } from '$lib/viewer/load-into-editor.js';
  import { phraseSegments } from '$lib/pointed-here.js';
  import { rowsShown } from '$lib/viewer/feed-lines.js';
  import { plural } from '$lib/plural.js';
  import TaskBox from '../tasks/TaskBox.svelte';
  import { toggleTask } from '$stores/tasks.js';
  import { viewerDirtyPages } from '$stores';
  import { TASK_DRAFT_LOCK } from '$lib/tasks.js';
  import TextButton from '../ui/TextButton.svelte';
  import SolidButton from '../ui/SolidButton.svelte';

  /** sittingText()'s result. */
  export let text;
  export let book;
  export let pageId;
  /** Every date mark of the page (`page.dateMarks`), for the underlined words. */
  export let marks = [];
  /** The ink's height beside the list, px. */
  export let inkHeight = 0;
  /** The Not linked note is already said under the ink (ScopeNote). */
  export let noteElsewhere = false;

  let all = false;
  let opening = false;

  $: rows = text.lines;
  $: fit = rowsShown(rows.length, inkHeight);
  $: shown = all ? rows : rows.slice(0, fit);
  $: phrases = phrasesByLine(marks);
  $: lock = $viewerDirtyPages.has(`${book}:${pageId}`) ? TASK_DRAFT_LOCK : '';

  function phrasesByLine(list) {
    const out = new Map();
    for (const m of list || []) out.set(m.lineIndex, [...(out.get(m.lineIndex) || []), m.phrase]);
    return out;
  }

  async function openInEditor() {
    const record = $savedPages.find((r) => String(r.book) === String(book) && String(r.pageId ?? r.page) === String(pageId));
    if (opening || !record) return;
    opening = true;
    try { await loadPageIntoEditor(record); } finally { opening = false; }
  }
</script>

{#if text.kind === 'none' || text.kind === 'unread'}
  <div class="fl-none">
    <p>{text.kind === 'unread' ? 'The page has text, but this ink isn’t in it. Transcribe it in the Editor.' : 'Open this page in the Editor to read its ink as text.'}</p>
    <SolidButton small kind="outline" disabled={opening} on:click={openInEditor}
      title="Loads the page. Transcribe is in the Editor">Open in Editor</SolidButton>
  </div>
{:else if text.kind === 'not-text'}
  <div class="fl-none"><p>This ink is marked Not text.</p></div>
{:else}
  {#if text.kind === 'page' && !noteElsewhere}
    <p class="fl-note">Text of the whole page: its lines aren’t linked to the ink.
      <TextButton tone="link" on:click={() => openRelink(book, pageId)}
        title="Link this page's lines to its ink, so each sitting shows its own lines">Relink…</TextButton></p>
  {/if}
  {#if rows.length}
    <ul class="fl">
      {#each shown as r (r.index)}
        <li style:padding-left={r.depth ? `${r.depth * 18}px` : null} class:closed={r.task === 'cancelled'} class:sketch={r.sketch}>
          {#if r.task}<span class="box"><TaskBox state={r.task} {lock} onToggle={() => toggleTask(book, pageId, r.id)} /></span>{/if}
          <span>{#if r.sketch}Sketch: {/if}{#each phraseSegments(r.text, phrases.get(r.index)) as s}{#if s.hit}<u>{s.text}</u>{:else}{s.text}{/if}{/each}</span>
        </li>
      {/each}
    </ul>
    {#if rows.length > fit}
      <TextButton tone="link" aria-expanded={all} on:click={() => (all = !all)}>{all ? 'Show fewer lines' : `${rows.length - fit} more ${plural(rows.length - fit, 'line')}`}</TextButton>
    {/if}
  {/if}
{/if}

<style>
  .fl { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--rule); }
  .fl li {
    display: flex; align-items: baseline; gap: 10px; min-height: 33px; padding: 6px 0; box-sizing: border-box;
    border-bottom: 1px solid var(--rule); font-size: 13.5px; line-height: 20px; color: var(--text);
  }
  .fl li span { min-width: 0; overflow-wrap: anywhere; }
  .fl li .box { flex: none; align-self: flex-start; display: flex; margin: -4px 0; }
  .fl li.closed span:not(.box) { color: var(--text-soft); text-decoration: line-through; }
  .fl li.sketch span { color: var(--text-soft); }
  .fl u { text-decoration: none; box-shadow: 0 2px 0 var(--link); }
  .fl + :global(.text-button) { margin: 4px 0 0 -6px; }

  .fl-none { padding-top: 12px; border-top: 1px solid var(--rule); }
  .fl-none p { margin: 0 0 10px; font-size: 13.5px; line-height: 1.5; color: var(--text); }
  .fl-note { margin: 0 0 6px; font-size: 12.5px; line-height: 1.5; color: var(--text-soft); }
  .fl-note :global(.text-button) { padding: 0 2px; font-size: 12.5px; }
</style>
