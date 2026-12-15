<!--
  LiveInkWindow.svelte — the live pen window (docs/TIMELINE-LIVE-PEN-SPEC.md): what the pen is writing,
  at the top of today's section, with the page's saved ink grey around it. Read-only for ink.

  It shows only while a pen is connected and writing strokes dated today (stores/live-ink.js decides;
  the host mounts it on that). FeedDay or FeedEmptyDay hosts it, and the day's first save swaps one for
  the other, so everything it must remember is in that store.
-->
<script>
  import LiveInkSheet from './LiveInkSheet.svelte';
  import { liveWindow, liveWhole, liveUnsaved } from '$stores/live-ink.js';
  import { bookAliases, navigateTo } from '$stores';
  import { pageLabel } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import { SITTING_TITLE } from '$lib/timeline-feed.js';

  let at = null; // where the window looks on the page

  $: page = $liveWindow.page;
  $: count = $liveWindow.sitting ? $liveWindow.sitting.count : 0;
  $: unsaved = $liveUnsaved;
  $: writing = $liveWindow.phase === 'writing';
  const n = (x) => x.toLocaleString();
</script>

{#if page}
  <div class="lw-row">
    <div class="lw-rail" aria-hidden="true"><i class="line"></i><i class="dot"></i><span>Now</span></div>
    <section class="lw" class:quiet={!writing} aria-label="What the pen is writing">
      <header class="lw-head">
        <span class="lw-state"><i></i>{writing ? 'Writing' : 'Paused'}</span>
        {#if at}
          <span class="lw-loc" title="Where this is on the page">
            <i style:top="{(at.top / at.pageHeight) * 100}%" style:height="{Math.min(100, (at.height / at.pageHeight) * 100)}%"></i>
          </span>
        {/if}
        <div class="lw-id">
          <div class="lw-title">{pageLabel(page.pageInfo.book, page.pageInfo.page, $bookAliases)}</div>
          <div class="lw-meta" title={SITTING_TITLE}>
            {n(count)} {plural(count, 'stroke')} · {#if unsaved}<b>{unsaved === count ? 'not saved' : `${n(unsaved)} not saved`}</b>{:else}saved{/if}
          </div>
        </div>
      </header>
      <LiveInkSheet {page} whole={$liveWhole} onPlace={(next) => { at = next; }} />
      <footer class="lw-foot">
        <span class="grow"></span>
        <button type="button" class="lw-btn" on:click={() => ($liveWhole = !$liveWhole)}>{$liveWhole ? 'Follow the pen' : 'Whole page'}</button>
        <button type="button" class="lw-btn" on:click={() => navigateTo('editor')} title="To select, delete or flag ink">Open in Editor</button>
      </footer>
    </section>
  </div>
{/if}

<style>
  .lw-row { display: flex; align-items: stretch; margin-bottom: 18px; }

  .lw-rail { position: relative; width: 84px; flex-shrink: 0; }
  .lw-rail .line { position: absolute; top: 0; bottom: -18px; right: 15px; width: 2px; background: #dcdce2; }
  .lw-rail .dot {
    position: absolute; top: 17px; right: 10px; width: 12px; height: 12px; border-radius: 50%; background: #2f5fd8;
  }
  .lw-rail span { position: absolute; top: 14px; right: 30px; font-size: 12px; font-weight: 600; color: #2f5fd8; }

  .lw {
    flex: 1;
    min-width: 0;
    background: #fff;
    border: 1px solid #9fb6ec;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 0 0 3px rgba(47, 95, 216, 0.1);
  }
  .lw.quiet { border-color: #d6d6de; box-shadow: none; }

  .lw-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 12px;
    background: #fafafb;
    border-bottom: 1px solid #e6e6ea;
  }
  .lw-state {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 66px;
    font-size: 12px;
    font-weight: 650;
    color: #2f5fd8;
    white-space: nowrap;
  }
  .lw-state i { width: 8px; height: 8px; border-radius: 50%; background: currentColor; animation: lw-pulse 1.4s ease-in-out infinite; }
  .quiet .lw-state { color: #62626e; }
  .quiet .lw-state i { animation: none; }
  @keyframes lw-pulse { 50% { opacity: 0.35; } }

  .lw-loc { position: relative; width: 20px; height: 27px; flex-shrink: 0; background: #fff; border: 1.5px solid #c9c9d2; border-radius: 2px; }
  .lw-loc i { position: absolute; left: 1px; right: 1px; box-sizing: border-box; background: rgba(47, 95, 216, 0.22); border: 1px solid #2f5fd8; }

  .lw-id { flex: 1; min-width: 0; line-height: 1.35; }
  .lw-id div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lw-title { font-size: 13.5px; font-weight: 650; color: #1f1f28; }
  .lw-meta { font-size: 12px; color: #62626e; font-variant-numeric: tabular-nums; }
  .lw-meta b { color: #8a4b00; font-weight: 600; }

  .lw-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px 12px; border-top: 1px solid #eeeef2; }
  .grow { flex: 1; }
  .lw-btn {
    height: 28px;
    padding: 0 10px;
    font: inherit;
    font-size: 12px;
    color: #3a3a46;
    background: #fff;
    border: 1px solid #dcdce2;
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;
  }
  .lw-btn:hover { background: #f2f2f4; }
  @media (prefers-reduced-motion: reduce) { .lw-state i { animation: none; } }
</style>
