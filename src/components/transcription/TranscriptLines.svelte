<!--
  TranscriptLines.svelte — a page's transcript as read (not edited) in the
  Library: indented lines with TODO/DONE/WAITING/CANCELLED markers, or the empty state.

  With `taskBook` / `taskPageId` (v3.4.0) a task line's marker is a button
  (TaskBox: TODO ↔ DONE) with a ⋯ menu beside it (TaskMenu: set / clear
  WAITING), both writing through stores/tasks.js; `taskLock` disables them
  (the page has an unsaved draft). The state shown includes a change still
  being written (`taskOverrides`).

  Extracted from TranscriptPane (reading-first package D), which keeps the
  editor. Ink + text passes `onHoverLine` on pages whose stroke links can be
  trusted (lib/viewer/ink-text.js), and each line then lights its ink on the
  page; on other pages `linkNote` explains why there is no linking. The note sits
  at the TOP of the transcript (v4.0.0, V4-21) as "↻ Lines aren't linked to their
  ink yet." with a Relink… button when `onRelink` is given.

  Task markers use the one icon set (TaskGlyph / TaskBox, v4.0.0): ▢ TODO, ■✓
  DONE, ▢◷ WAITING, ▢⊘ CANCELLED.

  Top- and second-level lines carry a copy button (shown on hover) that copies
  that line and everything nested under it (`onCopyLine(index)`).

  Block scope (v3.23.0, docs/TRANSCRIPT-STRUCTURE-SPEC.md D.4): with task markers
  on, a line's ⋯ menu also offers Tag this block… (TagBlockDialog) and, on a
  root, Not Tom’s block (stores/tags.js untagBlock); and when
  a Person or Project tag is picked in the page's tag strip (scopeTagShown), a
  faint bar in the tag's colour marks the lines it covers (lib/tag-scope.js).

  Sketch lines (v3.24.0, Phase E) are SketchRows: thumbnail, label, stroke count
  (stores/sketch-lines.js `readerSketches`, from ReaderInk) and the block they sit
  in; hovering one lights its ink on any page (`sketchHover`: a sketch's links are exact). Another line `kind` (E.7) shows
  as `[kind] text`, read only.

  Empty state: "Transcribe in Editor" only when MyScript is configured
  (transcribing is an Editor action: the button loads the page there, and the
  capture bar's Transcribe does the rest); otherwise it says where to add a key.
-->
<script>
  import { onDestroy } from 'svelte';
  import { hasMyScriptCredentials } from '$stores';
  import { taskOverrides, toggleTask, changeTask } from '$stores/tasks.js';
  import { taskStateOf, taskKey, isClosedState, NOT_A_TASK } from '$lib/tasks.js';
  import TaskBox from '../tasks/TaskBox.svelte';
  import TaskGlyph from '../tasks/TaskGlyph.svelte';
  import TaskMenu from '../tasks/TaskMenu.svelte';
  import { pageTags, tagInfo, tagBlocks, untagBlock } from '$stores/tags.js';
  import { scopeTagShown, openTagBlockDialog } from '$stores/tag-scope.js';
  import { tagKey, tagTypeOf, tagLabel } from '$lib/tags.js';
  import { coveredLineIds, rootsOnLine, pageScopes } from '$lib/tag-scope.js';
  import { isKindLine, isSketchLine, lineScanText } from '$lib/line-kinds.js';
  import SketchRow from './SketchRow.svelte';
  import { readerSketches, sketchHover } from '$stores/sketch-lines.js';

  export let lines = [];
  /** (index) => void: copy that line and its children; null hides the buttons. */
  export let onCopyLine = null;
  /** Deepest indent level that gets a copy button (0 = top, 1 = second). */
  const COPY_LEVELS = 1;
  /** (line|null) => void, or null when lines can't be linked to ink. */
  export let onHoverLine = null;
  // Gone while a line is pointed at (focus mode hides the transcript): no mouseleave comes.
  onDestroy(() => onHoverLine && onHoverLine(null));
  /** Ink + text when linking is off: the note's detail (its tooltip); any text turns the note on. */
  export let linkNote = '';
  /** () => void: the note's Relink… button; null hides the button. */
  export let onRelink = null;
  export let onAddTranscript = () => {};
  /** Loads the page into the Editor to transcribe it; null hides the button. */
  export let onTranscribe = null;
  /** A global search hit's line on a trusted page: marked and scrolled to. */
  export let focusId = null;
  /** Book key and page id that make task markers clickable; null = read only. */
  export let taskBook = null;
  export let taskPageId = null;
  /** Why task markers can't be clicked now, or ''. */
  export let taskLock = '';
  // Sketch rows (v3.24.0): counts and Ink + text from the page's ReaderInk.
  $: inkHere = interactive ? $readerSketches.get(`${taskBook}:${taskPageId}`) : null;

  $: interactive = taskBook != null && taskPageId != null;

  // Block scope on this page (v3.23.0): corrections, the tag picked in the strip, its covered lines.
  $: pageKey = interactive ? tagKey(taskBook, taskPageId) : null;
  $: onPage = (pageKey && $pageTags[pageKey]) || [];
  $: corrections = (pageKey && $tagBlocks[pageKey]) || {};
  $: barTag = $scopeTagShown && $scopeTagShown.key === pageKey && onPage.includes($scopeTagShown.tag) ? $scopeTagShown.tag : null;
  $: barIds = barTag ? new Set(coveredLineIds(lines, [barTag], $tagInfo, corrections)[barTag] || []) : null;
  $: barType = barTag ? tagTypeOf(barTag, $tagInfo) : null;
  $: blockItems = (line) => [
    { label: 'Tag this block…', title: 'Make this line the head of a tag’s block', onSelect: () => openTagBlockDialog(taskBook, taskPageId, line) },
    ...rootsOnLine(lines, line.id, onPage, $tagInfo, corrections).map((r) => ({
      label: `Not ${tagLabel(r.tag, $tagInfo)}’s block`,
      title: 'This line names the tag by accident: it no longer heads a block',
      onSelect: () => untagBlock(taskBook, taskPageId, r.tag, line.id, { byText: r.byText })
    }))
  ];
  // Where a sketch sits: the Project / Person block holding it, else the line above it.
  $: sketchScopes = interactive && lines.some(isSketchLine) ? pageScopes(lines, onPage, $tagInfo, corrections) : {};
  function contextOf(i) {
    const tags = Object.values(sketchScopes).filter((s) => !s.wholePage && s.covered.has(i)).map((s) => tagLabel(s.tag, $tagInfo));
    if (tags.length) return `in the ${tags.join(' / ')} block`;
    const lvl = lines[i].indentLevel || 0;
    for (let j = i - 1; lvl > 0 && j >= 0; j--) {
      if ((lines[j].indentLevel || 0) < lvl) {
        const t = String(lines[j].text || '');
        return `under #${j + 1} ${t.length > 32 ? `${t.slice(0, 31)}…` : t}`;
      }
    }
    return '';
  }

  // An override of Not a task shows the line plain while the write runs.
  $: stateOf = (line) => {
    const over = interactive && $taskOverrides.get(taskKey(taskBook, taskPageId, line.id));
    if (over) return over === NOT_A_TASK ? null : over;
    return taskStateOf(line);
  };

  // After layout settles (the page's ink fits in the same frame), so the line
  // lands mid-pane rather than where it was before the pane had its height.
  function scrollTo(el, on) {
    const go = (now) => now && setTimeout(() => el.isConnected && el.scrollIntoView({ block: 'center' }), 120);
    go(on);
    return { update: go };
  }

  let hotId = null;
  const indentOf = (line) => `${14 + (line.indentLevel || 0) * 18}px`;

  $: hasContent = lines.some((l) => (l.text || '').trim() !== '');


  function hover(line) {
    if (!onHoverLine) return;
    hotId = line ? line.id : null;
    onHoverLine(line);
  }
</script>

{#if hasContent}
  {#if linkNote}
    <p class="tl-note" title={linkNote}>
      <span aria-hidden="true">↻</span> Lines aren’t linked to their ink yet.
      {#if onRelink}<button type="button" class="tl-relink" on:click={() => onRelink()}
        title="Find each line’s ink, keeping the text and tasks">Relink…</button>{/if}
    </p>
  {/if}
  <div class="tl" class:linked={!!onHoverLine} role="list" on:mouseleave={() => hover(null)}>
    {#each lines as line, i (line.id)}
      {#if isSketchLine(line)}
        <div class="tl-sketch">
        <SketchRow {line} n={i + 1} book={taskBook} pageId={taskPageId} count={inkHere ? inkHere.counts.get(line.id) || 0 : null}
          context={contextOf(i)} {interactive} lock={taskLock} boxable={!!(inkHere && inkHere.boxable)} hot={!!$sketchHover && $sketchHover.lineId === line.id} focus={focusId === line.id}
          onHover={interactive ? (l) => sketchHover.set(l ? { key: `${taskBook}:${taskPageId}`, lineId: l.id } : null) : null} />
        </div>
      {:else if isKindLine(line)}
        <div role="listitem" class="tl-line">
          <span class="tl-margin">{i + 1}</span>
          <div class="tl-body" style="padding-left: {indentOf(line)}"><span class="tl-text tl-kind">{lineScanText(line)}</span></div>
        </div>
      {:else}
      <div
        role="listitem"
        class="tl-line"
        class:hot={hotId === line.id}
        class:focus={focusId === line.id}
        class:scoped={!!barIds && barIds.has(line.id)}
        class:sp={barType === 'person'}
        class:st={barType === 'topic'}
        use:scrollTo={focusId === line.id}
        on:mouseenter={() => hover(line)}
      >
        <!-- Left of the red line: the task's box, else the line's number. -->
        <span class="tl-margin">{#if interactive && stateOf(line)}
          <TaskBox variant="glyph" state={stateOf(line)} lock={taskLock}
            onToggle={() => toggleTask(taskBook, taskPageId, line.id, { from: stateOf(line) })} />
        {:else}
          {#if stateOf(line)}<TaskGlyph state={stateOf(line)} size={14} />{:else}{i + 1}{/if}
        {/if}</span>
        <div class="tl-body" style="padding-left: {indentOf(line)}">
        <span class="tl-text" class:top={!(line.indentLevel || 0)} class:done={isClosedState(stateOf(line))}>{#if stateOf(line) === 'waiting'}<span class="tl-wait">WAITING</span> {:else if stateOf(line) === 'cancelled'}<span class="tl-cancel">CANCELLED</span> {/if}{line.text}</span>
        {#if interactive && (stateOf(line) || (line.text || '').trim())}
          <!-- A plain line's menu offers Make task. -->
          <span class="tl-task-menu">
            <TaskMenu state={stateOf(line)} lock={taskLock} extra={(line.text || '').trim() ? blockItems(line) : []}
              onSet={(s) => changeTask(taskBook, taskPageId, line.id, s,
                { from: stateOf(line) || NOT_A_TASK, allowPlain: !stateOf(line) })} />
          </span>
        {/if}
        {#if onCopyLine && (line.indentLevel || 0) <= COPY_LEVELS && (line.text || '').trim()}
          <button
            type="button"
            class="tl-copy"
            on:click={() => onCopyLine(i)}
            title="Copy this line and everything under it (LogSeq format)"
            aria-label="Copy this line and everything under it"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          </button>
        {/if}
        </div>
      </div>
      {/if}
    {/each}
  </div>
{:else}
  <div class="tl-empty">
    <p>No transcript for this page yet.</p>
    {#if $hasMyScriptCredentials}
      <div class="tl-actions">
        {#if onTranscribe}
          <button class="tl-btn primary" on:click={() => onTranscribe()}
            title="Open this page in the Editor, where Transcribe in the capture bar sends it to MyScript">Transcribe in Editor</button>
        {/if}
        <button class="tl-btn" on:click={onAddTranscript}>Type one</button>
      </div>
    {:else}
      <p class="tl-sub">To transcribe handwriting, add your MyScript keys in Settings → Handwriting recognition.</p>
      <button class="tl-btn" on:click={onAddTranscript}>Type one</button>
    {/if}
  </div>
{/if}

<style>
  /* A ruled row of the field book page: the margin column (MarginPage's --margin-col), then the text. */
  .tl-line { display: flex; align-items: stretch; min-height: 33px; border-bottom: 1px solid var(--rule); }
  .tl-margin {
    flex: 0 0 var(--margin-col, 44px); display: flex; justify-content: flex-end; align-items: flex-start;
    padding: 7px 8px 0 0; color: var(--text-soft); font-family: var(--font-mono); font-size: 12px; line-height: 18px;
  }
  .tl-body { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 8px; padding: 5px 8px 5px 14px; }
  .tl-text.top { font-weight: 600; }
  .tl-sketch { padding-left: calc(var(--margin-col, 44px) + 3px); border-bottom: 1px solid var(--rule); }
  .linked .tl-line { cursor: default; }
  .linked .tl-line.hot { background: var(--select); }
  .tl-line.focus { background: var(--highlight); }
  /* Block scope (v3.23.0): a faint bar in the tag's colour (project teal, person violet). */
  .tl-line.scoped { background-image: linear-gradient(to right, color-mix(in srgb, var(--date) 35%, transparent) 3px, transparent 3px); }
  .tl-line.scoped.sp { background-image: linear-gradient(to right, color-mix(in srgb, var(--sketch) 35%, transparent) 3px, transparent 3px); }
  .tl-line.scoped.st { background-image: linear-gradient(to right, var(--bar) 3px, transparent 3px); }
  .tl-wait { font-size: 12px; font-weight: 700; letter-spacing: 0.05em; padding: 0 5px; border-radius: var(--radius); background: var(--sketch-fill); color: var(--sketch); }
  /* The chip sits inside the struck-through text; keep it legible. */
  .tl-cancel { display: inline-block; font-size: 12px; font-weight: 700; letter-spacing: 0.05em; padding: 0 5px; border-radius: var(--radius); background: var(--hover); color: var(--text-soft); }
  /* The task menu, like the copy button, stays out of the way until hovered. */
  .tl-task-menu { flex-shrink: 0; align-self: center; opacity: 0; }
  .tl-line:hover .tl-task-menu,
  .tl-task-menu:focus-within { opacity: 1; }
  .tl-text { min-width: 0; }
  .tl-kind { color: var(--text-soft); font-style: italic; }
  .tl-text.done { color: var(--text-soft); text-decoration: line-through; }
  /* Per-node copy: out of the way until the line is hovered or the button focused. */
  .tl-copy {
    flex-shrink: 0;
    align-self: center;
    display: flex;
    padding: 3px;
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    color: var(--text-soft);
    cursor: pointer;
    opacity: 0;
  }
  .tl-line:hover .tl-copy,
  .tl-copy:focus-visible { opacity: 1; }
  .tl-copy:hover { background: var(--select); border-color: var(--rule); color: var(--link); }
  .tl-note {
    display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
    margin: 0; padding: 6px 10px 6px calc(var(--margin-col, 44px) + 14px); border-bottom: 1px solid var(--rule); color: var(--text-soft); font-size: 12px; line-height: 1.4;
  }
  .tl-relink {
    padding: 1px 8px; font-size: 12px; cursor: pointer;
    border: 1px solid var(--rule); border-radius: 0; background: var(--select); color: var(--link);
  }
  .tl-relink:hover { border-color: var(--link); }

  .tl-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    color: var(--text-soft);
    padding: 32px 12px 32px calc(var(--margin-col, 44px) + 14px);
    text-align: center;
  }
  .tl-empty p { margin: 0; font-size: 14px; }
  .tl-empty .tl-sub { font-size: 12px; max-width: 34ch; line-height: 1.45; }
  .tl-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  .tl-btn {
    padding: 4px 12px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    cursor: pointer;
    font-size: 12px;
    color: var(--text-soft);
  }
  .tl-btn:hover { background: var(--hover); border-color: var(--rule); }
  .tl-btn.primary { background: var(--link); border-color: var(--link); color: var(--paper); }
  .tl-btn.primary:hover { background: var(--link-hover); }
</style>
