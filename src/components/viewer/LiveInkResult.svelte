<!--
  LiveInkResult.svelte — the live pen window's last line: what its Transcribe made of the page shown,
  with Review… and Save… (docs/TIMELINE-LIVE-PEN-SPEC.md, "After a run"). Nothing here saves by itself.
-->
<script>
  import { liveNotSent } from '$lib/live-ink.js';
  import { transcriptionPageKey } from '$lib/canvas-save-plan.js';
  import { plural } from '$lib/plural.js';
  import { pageTranscriptions } from '$stores/transcription.js';
  import { liveRuns, liveRunning } from '$stores/live-transcribe.js';
  import { decorativeKinds } from '$stores/editor-edits.js';
  import { requestReview } from '$stores/review-request.js';
  import { requestCanvasSave } from '$stores/save-request.js';

  /** The liveWindow page shown. */
  export let page;

  $: storeKey = transcriptionPageKey(page.pageInfo);
  $: waiting = $pageTranscriptions.get(storeKey) || null;
  $: run = $liveRuns.get(page.key) || null;
  // Only for the run it describes: the page may have been transcribed in the Editor since.
  $: mine = run && waiting && run.sentIds === waiting.transcribedStrokeIds ? run : null;
  $: lines = waiting && waiting.lines ? waiting.lines.length : 0;
  $: edited = !!waiting && Array.isArray(waiting.editorBaseIds);
  $: kinds = mine ? decorativeKinds(mine.stats) : '';
  $: fresh = waiting ? liveNotSent(page.strokes, waiting, mine ? mine.leftOut : undefined) : 0;
  // "Nothing new to transcribe" is true only until the next stroke; a failure stands until the next run.
  $: note = run && run.note && (run.failed || run.inkCount === page.strokes.length) ? run.note : null;
  $: busy = $liveRunning === page.key;
</script>

{#if waiting || note}
  <div class="lr" role="status">
    <div class="lr-text">
      {#if note}<span class:bad={run.failed}>{note}</span>{/if}
      {#if waiting}
        <span><b>{lines} {plural(lines, 'line')}</b>, {edited ? 'edited, ' : ''}not saved{#if kinds}{' · '}left out {kinds}{/if}{#if fresh}{' · '}{fresh} {plural(fresh, 'stroke')} not transcribed{/if}</span>
      {/if}
    </div>
    {#if waiting}
      <button type="button" disabled={busy} on:click={() => requestReview(storeKey)}
        title="Correct the lines before they are saved">Review…</button>
      <button type="button" disabled={busy} on:click={requestCanvasSave}>Save…</button>
    {/if}
  </div>
{/if}

<style>
  .lr { display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-top: 1px solid var(--rule-soft); background: var(--page); }
  .lr-text { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 12.5px; line-height: 1.4; color: var(--text); }
  .lr-text b { font-weight: 650; }
  .bad { color: var(--error); }
  .lr button {
    height: 28px;
    padding: 0 10px;
    font: inherit;
    font-size: 12px;
    color: var(--text);
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    cursor: pointer;
    white-space: nowrap;
  }
  .lr button:hover:not(:disabled) { background: var(--hover); }
  .lr button:disabled { opacity: 0.5; cursor: default; }
</style>
