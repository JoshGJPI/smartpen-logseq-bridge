<!--
  LiveInkSheet.svelte — the page under the live pen window (docs/TIMELINE-LIVE-PEN-SPEC.md): reads the
  page's saved ink (grey) and its paper, and hands the drawing to lib/viewer/live-sheet.js. The canvases
  are never drawn from here directly; each dot goes from the store's callback straight to it, past this
  component's state.
-->
<script>
  import { onMount } from 'svelte';
  import { get } from 'svelte/store';
  import { createLiveSheet } from '$lib/viewer/live-sheet.js';
  import { liveContextInk } from '$lib/live-ink.js';
  import { indexPageStrokes, PAGE_MIN_WIDTH, PAGE_MIN_HEIGHT } from '$lib/timeline-feed.js';
  import { rotationFor, rotateFrame, svgRotationTransform } from '$lib/page-orientation.js';
  import { NCODE_SCALE, DEFAULT_STROKE_WIDTH } from '$lib/viewer/page-svg.js';
  import { inkWeight } from '$lib/ink-weight.js';
  import { getPage } from '$lib/storage/local-store.js';
  import { debug } from '$lib/debug.js';
  import { pageOrientations } from '$stores/orientation.js';
  import { inkWeightPrefs } from '$stores/ink-weight.js';
  import { backgroundsEnabled, resolvePageBackground } from '$stores/backgrounds.js';
  import { dataFolderReady } from '$stores/settings.js';
  import { lastPageWrite } from '$stores/viewer.js';
  import {
    getActiveStrokesForPage, getDeletedStrokeIdsForPage, getMovedAwayStrokeIdsForPage, getRetimedAwayStrokeIdsForPage
  } from '$stores/pending-changes.js';
  import { livePlace, liveStroke, onLiveStep } from '$stores/live-ink.js';

  /** A liveSitting() page: { key, pageInfo, strokes }. */
  export let page;
  export let whole = false;
  /** (at) => void: where the window looks, for the head's locator. */
  export let onPlace = () => {};

  let view, moving, base, live;
  let sheet = null;
  let width = 0;
  let size = null;  // the page in px, with its frame
  let saved = null; // { strokes, width, height }
  let paper = null; // { frame, url }
  let loaded = null;

  // Plain values: `page` is a new object at every stroke, and these must not run again for it.
  $: key = page.key;
  $: book = page.pageInfo.book;
  $: number = page.pageInfo.page;
  $: rotation = rotationFor($pageOrientations, book, number);
  $: written = $lastPageWrite?.keys.has(`${book}:${number}`) ? $lastPageWrite.n : null;

  $: readSaved(key, written, $dataFolderReady);
  $: readPaper(key, $backgroundsEnabled);

  async function readSaved(k, again, ready) {
    if (loaded !== k) saved = null;
    loaded = k;
    if (!ready) return;
    try {
      const doc = await getPage(book, number);
      if (loaded === k) saved = doc ? { strokes: doc.strokes || [], ...sizeOf(doc) } : null;
    } catch (err) {
      debug('[live-ink] could not read the saved page', k, err); // the live ink shows without it
    }
  }
  const sizeOf = (doc) => { const { width, height } = indexPageStrokes(doc); return { width, height }; };

  async function readPaper(k, on) {
    paper = null;
    const next = on ? await resolvePageBackground(book, number) : null;
    if (key === k) paper = next;
  }

  // Read when it paints: marks and moves made since don't repaint by themselves, they change `strokes`.
  function context() {
    return liveContextInk({
      saved: saved ? saved.strokes : [],
      canvas: getActiveStrokesForPage(book, number),
      own: new Set(page.strokes.map((s) => Number(s.startTime))),
      gone: new Set([
        ...getDeletedStrokeIdsForPage(book, number), ...getMovedAwayStrokeIdsForPage(book, number),
        ...getRetimedAwayStrokeIdsForPage(book, number)
      ])
    });
  }

  $: show(sheet, key, width, rotation, saved, paper, $inkWeightPrefs);
  $: if (sheet) sheet.update(page.strokes);
  $: if (sheet && size) resize(whole, size.height);

  function show(s, k, w) {
    if (!s || !(w > 0)) return;
    s.show({
      key: k, width: w, dpr: window.devicePixelRatio || 1, rotation, paper: paper ? paper.frame : null,
      savedWidth: saved ? saved.width : PAGE_MIN_WIDTH, savedHeight: saved ? saved.height : PAGE_MIN_HEIGHT,
      own: page.strokes, context, current: liveStroke,
      lineWidth: (fw, px) => (DEFAULT_STROKE_WIDTH * inkWeight(fw, get(inkWeightPrefs)) * px) / NCODE_SCALE,
      top: livePlace.key === k ? livePlace.top : null
    });
  }

  // After the new height is in the DOM.
  function resize() { requestAnimationFrame(() => sheet && sheet.resized()); }

  onMount(() => {
    sheet = createLiveSheet({
      view, sheet: moving, base, live,
      onSize: (s) => { size = s; },
      onPlace: (at) => { livePlace.key = key; livePlace.top = at.top; onPlace(at); }
    });
    const stop = onLiveStep((step) => sheet && sheet.step(step));
    return () => { stop(); sheet = null; };
  });

  $: shown = size ? rotateFrame(size.frame, rotation) : null;
</script>

<div class="lw-view" bind:this={view} bind:clientWidth={width} style:height={whole && size ? `${size.height}px` : '300px'}>
  <div class="lw-page" bind:this={moving}>
    {#if paper && shown}
      <svg width={size.width} height={size.height} viewBox="{shown.x0} {shown.y0} {shown.x1 - shown.x0} {shown.y1 - shown.y0}" aria-hidden="true">
        <image href={paper.url} x={paper.frame.x0} y={paper.frame.y0} width={paper.frame.x1 - paper.frame.x0}
          height={paper.frame.y1 - paper.frame.y0} preserveAspectRatio="none" transform={svgRotationTransform(rotation, size.frame) || null} />
      </svg>
    {/if}
    <canvas bind:this={base}></canvas>
    <canvas bind:this={live}></canvas>
  </div>
</div>

<style>
  .lw-view { position: relative; overflow: hidden; background: var(--paper); }
  .lw-page { position: absolute; left: 0; top: 0; transition: transform 0.24s cubic-bezier(0.2, 0.7, 0.3, 1); will-change: transform; }
  .lw-page:global(.snap) { transition: none; }
  .lw-page canvas, .lw-page svg { position: absolute; left: 0; top: 0; }
  .lw-page svg { background: var(--paper); isolation: isolate; }
  @media (prefers-reduced-motion: reduce) { .lw-page { transition: none; } }
</style>
