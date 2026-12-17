<!--
  ReaderInk.svelte — one reader page's ink (PageInk) with the sketch wiring
  (v3.24.0), so PageSpreadView stays its size:
    - sketch lines' ink: their stroke counts go to `readerSketches` for the
      transcript's SketchRows, and a hovered SketchRow (`sketchHover`) lights its
      ink, on any page (a sketch's links are made by hand, so they are exact);
    - Mark sketch (SketchMarkLayer) and PageInk's box mode, in the Ink view as well as Ink + text
      (LIB-05, deferred past Wave 3: the page is biggest in the Ink view).
  zoomBy() / fit() and `zoom` pass straight through to PageInk.
  Date marks (v4.4.0, docs/DATE-REFS-SPEC.md Phase 3): the page's date phrases
  underlined on their ink (DateMarkLayer, in PageInk's frame) with the day on
  hover (DateMarkChip), computed from `doc`, the page the reader already holds, and
  the page's raw capture-date index entry; never during Mark sketch.
-->
<script>
  import { onDestroy } from 'svelte';
  import { strokesByLine } from '$lib/viewer/ink-text.js';
  import { isKindLine } from '$lib/line-kinds.js';
  import { sketchHover, readerSketches, stopSketchMark } from '$stores/sketch-lines.js';
  import PageInk from './PageInk.svelte';
  import SketchMarkLayer from './SketchMarkLayer.svelte';
  import DateMarkLayer from './DateMarkLayer.svelte';
  import DateMarkChip from './DateMarkChip.svelte';
  import { timelineIndex } from '$stores/timeline.js';
  import { pageOrientations } from '$stores/orientation.js';
  import { dateMarksEnabled } from '$stores/date-marks.js';
  import { rotationFor } from '$lib/page-orientation.js';
  import { isTrustworthyTranscript } from '$lib/viewer/ink-text.js';
  import { docDateRefs, pageDateMarks } from '$lib/viewer/date-ink.js';

  export let book;
  export let pageId;
  export let doc = null;
  export let strokes = [];
  export let lines = [];
  export let dayModel = null;
  export let highlight = null;
  export let onOpenDay = () => {};
  export let zoom = 1;
  /** Focus mode: PageInk's sheet, its size and whether it was zoomed by hand (passed straight through). */
  export let sheet = false;
  export let sheetSize = null;
  export let moved = false;

  let ink = null;
  let markLayer = null;
  let boxMode = null;
  /** Mark sketch's pick, drawn in colour (v3.29.0). */
  let marks = null;

  export function zoomBy(factor) { ink && ink.zoomBy(factor); }
  export function fit() { ink && ink.fit(); }

  $: key = `${book}:${pageId}`;
  $: kindInk = lines.some(isKindLine) ? strokesByLine(strokes, lines.filter(isKindLine)) : new Map();
  // Boxable wherever this page's ink is drawn (it is, whenever ReaderInk is).
  $: publish(key, kindInk, true);
  let published = null;
  function publish(k, inkMap, boxable) {
    readerSketches.update((m) => {
      const next = new Map(m);
      if (published && published !== k) next.delete(published);
      next.set(k, { counts: new Map([...inkMap].map(([id, list]) => [id, list.length])), boxable });
      return next;
    });
    published = k;
  }
  onDestroy(() => {
    if (published) readerSketches.update((m) => { const next = new Map(m); next.delete(published); return next; });
  });

  // Date marks: a page's own lines, anchored on the RAW index entry (lineDays indexes its days).
  $: dateEntry = $timelineIndex && $timelineIndex.pages ? $timelineIndex.pages[`${book}/${pageId}`] || null : null;
  $: dateTrusted = doc ? isTrustworthyTranscript(doc) : false;
  $: dateRefs = $dateMarksEnabled && doc ? docDateRefs(doc, dateEntry) : [];
  $: dateMarks = dateRefs.length
    ? pageDateMarks(doc, dateRefs, { trusted: dateTrusted, rotation: rotationFor($pageOrientations, book, pageId) })
    : [];
  $: shownDates = marks || boxMode ? [] : dateMarks;
  let dateHot = null;

  $: hovered = $sketchHover && $sketchHover.key === key ? kindInk.get($sketchHover.lineId) : null;
  $: shown = hovered && hovered.length ? { strokes: hovered } : highlight;
</script>

<PageInk
  bind:this={ink}
  bind:zoom
  bind:sheetSize
  bind:moved
  {sheet}
  {book}
  {pageId}
  {strokes}
  {dayModel}
  highlight={shown}
  {onOpenDay}
  {boxMode}
  {marks}
  onBox={(b, how, yFrac) => markLayer && markLayer.pick(b, how, yFrac)}
  onBoxClick={(pt, tol, how) => markLayer && markLayer.click(pt, tol, how)}
  onBoxCancel={stopSketchMark}
  let:viewBounds
>
  <DateMarkLayer marks={shownDates} {viewBounds} bind:hot={dateHot} />
</PageInk>
<div class="ri-dates" class:sheet><DateMarkChip marks={shownDates} hot={dateHot} trusted={dateTrusted} /></div>
<SketchMarkLayer bind:this={markLayer} bind:boxMode bind:marks {book} {pageId} {doc} />

<style>
  .ri-dates { display: contents; }
  /* In focus mode nothing stays on the page: "N dates not marked" shows while the pointer or the keyboard is there. */
  .ri-dates.sheet :global(.dml) { opacity: 0; transition: opacity 0.15s; }
  :global(.pv-ink:hover) .ri-dates.sheet :global(.dml),
  .ri-dates.sheet :global(.dml:focus-within) { opacity: 1; }
</style>
