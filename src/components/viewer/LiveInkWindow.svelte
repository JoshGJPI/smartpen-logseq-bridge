<!--
  LiveInkWindow.svelte — the live pen window (docs/TIMELINE-LIVE-PEN-SPEC.md): what the pen is writing,
  at the end of today's section (the day reads oldest to newest), with the page's saved ink grey around it. Read-only for ink; Transcribe
  (stores/live-transcribe.js) sends the page shown, and LiveInkResult says what came of it.

  It shows only while a pen is connected and writing strokes dated today (stores/live-ink.js decides;
  the host mounts it on that). FeedDay or FeedEmptyDay hosts it, and the day's first save swaps one for
  the other, so everything it must remember is in that store.

  When a sitting begins while today is the day in view, the feed scrolls here once, since today's cards are
  above it. Otherwise only LiveInkPill's Show does (revealLiveWindow).
-->
<script>
  import { onMount } from 'svelte';
  import LiveInkSheet from './LiveInkSheet.svelte';
  import LiveInkResult from './LiveInkResult.svelte';
  import { liveWindow, liveWhole, liveUnsaved, livePicked, liveView, liveReveal, firstSight } from '$stores/live-ink.js';
  import { transcribeLivePage, liveRunning } from '$stores/live-transcribe.js';
  import { pageTranscriptions, isTranscribing } from '$stores/transcription.js';
  import { hasMyScriptCredentials } from '$stores/settings.js';
  import { openSettings } from '$stores/ui.js';
  import { bookAliases, navigateTo, feedDayInView } from '$stores';
  import { transcriptionPageKey } from '$lib/canvas-save-plan.js';
  import { pageLabel } from '$utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import { SITTING_TITLE } from '$lib/timeline-feed.js';

  /** Less of the window than this in view and it reads as out of sight (px). */
  const IN_VIEW_PX = 60;

  let at = null; // where the window looks on the page
  let el;

  $: page = $liveWindow.page;
  $: count = $liveWindow.sitting ? $liveWindow.sitting.count : 0;
  $: unsaved = $liveUnsaved;
  $: writing = $liveWindow.phase === 'writing';
  $: pages = $liveWindow.sitting ? $liveWindow.sitting.pages : [];
  // "P42" is enough unless the sitting is in two notebooks.
  $: oneBook = pages.every((p) => p.pageInfo.book === pages[0].pageInfo.book);
  const n = (x) => x.toLocaleString();

  $: running = !!page && $liveRunning === page.key;
  // Each chip says when its page has a result waiting for Save.
  function chipLabel(p, transcriptions, aliases, one) {
    const name = one ? `P${p.pageInfo.page}` : pageLabel(p.pageInfo.book, p.pageInfo.page, aliases);
    const waiting = transcriptions.get(transcriptionPageKey(p.pageInfo));
    const lines = waiting && waiting.lines ? waiting.lines.length : 0;
    return waiting ? `${name} · ${lines} ${plural(lines, 'line')}` : name;
  }

  // Scroll the window into view, and again while the day's cards load in above it; the user's own
  // scroll, click or key ends that.
  const SETTLE_MS = 2500;
  let settled = () => {};
  function reveal() {
    settled();
    const go = () => el.scrollIntoView({ block: el.offsetHeight < window.innerHeight * 0.7 ? 'center' : 'start' });
    const sizes = new ResizeObserver(go);
    const timer = setTimeout(() => settled(), SETTLE_MS);
    const events = ['wheel', 'pointerdown', 'keydown'];
    settled = () => {
      sizes.disconnect();
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, settled);
      settled = () => {};
    };
    for (const e of events) window.addEventListener(e, settled, { passive: true });
    sizes.observe(el.parentElement);
    go();
  }

  // Says whether the window can be seen, for LiveInkPill.
  onMount(() => {
    let asked = $liveReveal;
    const unsubReveal = liveReveal.subscribe((k) => {
      if (k === asked) return;
      asked = k;
      reveal();
    });
    if ($liveWindow.sitting && firstSight($liveWindow.sitting.startTime) && $feedDayInView === $liveWindow.today) reveal();
    liveView.set('out');
    const observer = new IntersectionObserver((entries) => {
      liveView.set(entries[entries.length - 1].intersectionRect.height >= IN_VIEW_PX ? 'in' : 'out');
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
    observer.observe(el);
    return () => {
      observer.disconnect();
      unsubReveal();
      settled();
      liveView.set('away');
    };
  });
</script>

<div class="lw-at" bind:this={el}>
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
            {#if count}
              {n(count)} {plural(count, 'stroke')} · {#if unsaved}<b>{unsaved === count ? 'not saved' : `${n(unsaved)} not saved`}</b>{:else}saved{/if}
            {:else}
              First stroke
            {/if}
          </div>
        </div>
      </header>
      <LiveInkSheet {page} whole={$liveWhole} onPlace={(next) => { at = next; }} />
      <footer class="lw-foot">
        {#if pages.length > 1}
          <div class="lw-pages" role="group" aria-label="Pages of this sitting">
            {#each pages as p (p.key)}
              <button type="button" class="lw-chip" class:on={p.key === page.key} aria-pressed={p.key === page.key}
                title="{pageLabel(p.pageInfo.book, p.pageInfo.page, $bookAliases)}: shown until the pen writes again"
                on:click={() => livePicked.set(p.key)}>
                {chipLabel(p, $pageTranscriptions, $bookAliases, oneBook)}
              </button>
            {/each}
          </div>
        {/if}
        <div class="lw-acts">
          {#if $hasMyScriptCredentials}
            <button type="button" class="lw-btn main" disabled={$isTranscribing || !count} on:click={transcribeLivePage}
              title="Send this page's new ink to MyScript, without underlines, boxes and circles. Nothing is saved yet">
              {running ? 'Transcribing…' : 'Transcribe'}
            </button>
          {:else}
            <button type="button" class="lw-link" on:click={() => openSettings('handwriting')}>Add MyScript keys</button>
            <button type="button" class="lw-btn main" disabled title="Transcribing needs MyScript keys (Settings)">Transcribe</button>
          {/if}
          <button type="button" class="lw-btn" on:click={() => ($liveWhole = !$liveWhole)}>{$liveWhole ? 'Follow the pen' : 'Whole page'}</button>
          <button type="button" class="lw-btn" on:click={() => navigateTo('editor')} title="To select, delete or flag ink">Open in Editor</button>
        </div>
      </footer>
      <LiveInkResult {page} />
    </section>
  </div>
{/if}
</div>

<style>
  .lw-at { scroll-margin: 64px 0 16px; } /* clear of the day's sticky heading */
  .lw-row { display: flex; align-items: stretch; }

  .lw-rail { position: relative; width: 84px; flex-shrink: 0; }
  .lw-rail .line { position: absolute; top: 0; bottom: 0; right: 15px; width: 2px; background: #dcdce2; }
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
  .lw-acts { display: flex; gap: 6px; margin-left: auto; }
  .lw-pages { display: flex; flex-wrap: wrap; gap: 4px; }
  .lw-chip {
    height: 26px;
    padding: 0 9px;
    font: inherit;
    font-size: 12px;
    color: #3a3a46;
    background: #f2f2f4;
    border: 1px solid transparent;
    border-radius: 99px;
    cursor: pointer;
    white-space: nowrap;
  }
  .lw-chip:hover { background: #e6e6ea; }
  .lw-chip.on { color: #2f5fd8; font-weight: 600; background: #e9effc; border-color: #9fb6ec; }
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
  .lw-btn.main { color: #fff; background: #2f5fd8; border-color: #2f5fd8; }
  .lw-btn.main:hover:not(:disabled) { background: #264fb8; }
  .lw-btn:disabled { opacity: 0.5; cursor: default; }
  .lw-link { padding: 0 4px; font: inherit; font-size: 12px; color: #2f5fd8; background: none; border: none; text-decoration: underline; cursor: pointer; }
  @media (prefers-reduced-motion: reduce) { .lw-state i { animation: none; } }
</style>
