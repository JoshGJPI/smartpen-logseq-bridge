<!--
  PageInk.svelte — one page's ink in the Library reader: paper, strokes, local
  zoom/pan, hover-to-reveal times, and the page-corner orientation control.

  Extracted from PageSpreadView (reading-first package D). Zoom is still per
  page (each page fits its own ink or paper), but the shared spread toolbar
  drives both pages through the exported zoomBy() / fit(), and `zoom` is bound
  out so it can show their percentages.

  Highlights: the ink under the pointer (SittingHover, Times) wins; otherwise
  `highlight` from the parent (a ribbon day chip or an Ink + text line) is drawn.
  Either way it is the same cheap path: the page's paths grey by one class and
  SittingInk redraws only the highlighted strokes on top.

  Rotation is display-only and ONE transform per page: the content group's
  `transform`, inside which paper, ink and SittingInk all sit.

  Box mode (v3.24.0, `boxMode`): BoxSelect covers the canvas and a drag hands
  back a box in Ncode (`onBox`), for Mark sketch and a sketch's Add / Remove strokes.
  v3.29.0: a click hands back a point (`onBoxClick`), `marks` draws Mark sketch's
  pick over the greyed page (taken in orange, left-in-line in blue, the sketch's
  other ink in ink), and the middle button pans while the box is up.

  Sheet (focus mode, `sheet`): the pane IS the page. The page is drawn on its paper, or on a standard sheet
  (lib/viewer/focus-mode.js sheetBounds), and fills the pane edge to edge; `sheetSize` hands its proportions out so
  the spread can size the pane, and a resize keeps what was zoomed in on.
-->
<script>
  import { onMount, onDestroy, tick } from 'svelte';
  import { NCODE_SCALE, DEFAULT_STROKE_WIDTH, computeStrokeBounds, strokeToPathD, strokeToWidthRuns } from '$lib/viewer/page-svg.js';
  import { sketchProfile, backgroundsEnabled, resolvePageBackground } from '$stores';
  import { frameToBounds } from '$lib/neo-backgrounds.js';
  import { inkWeightPrefs } from '$stores/ink-weight.js';
  import { inkWeight } from '$lib/ink-weight.js';
  import { sheetBounds } from '$lib/viewer/focus-mode.js';
  import { pageOrientations } from '$stores/orientation.js';
  import { rotationFor, rotateFrame, svgRotationTransform } from '$lib/page-orientation.js';
  import SittingHover from './SittingHover.svelte';
  import SittingInk from './SittingInk.svelte';
  import OrientationControl from './OrientationControl.svelte';
  import BoxSelect from './BoxSelect.svelte';

  export let book;
  export let pageId;
  /** The PageDoc's strokes. */
  export let strokes = [];
  /** { groups, groupOf } from pageDayGroups(), built once by the parent. */
  export let dayModel = null;
  /** Strokes to draw in ink over a greyed page ({ strokes }), or null. */
  export let highlight = null;
  /** (day) => void: the hovered ink was clicked. */
  export let onOpenDay = () => {};
  /** Out: current zoom factor. */
  export let zoom = 1;
  /** Drag a box instead of panning (v3.24.0): `{ hint }`, or null. */
  export let boxMode = null;
  /** ({ minX, maxX, minY, maxY } in Ncode, how, yFrac) => void */
  export let onBox = () => {};
  export let onBoxCancel = () => {};
  /** ({ x, y }, tolNcode, how) => void: a click in box mode. */
  export let onBoxClick = null;
  /** Mark sketch's pick (lib/viewer/sketch-pick.js pickMarks): `{ taken, offered, base }`, or null. */
  export let marks = null;
  /** Focus mode: the page is a sheet that fills the pane. */
  export let sheet = false;
  /** Out: the page's size as shown (turned), `{ w, h }` in drawing units. */
  export let sheetSize = null;
  /** Out: zoomed or panned by hand since the last fit. */
  export let moved = false;

  /** A screen point in Ncode, through the page's zoom, pan and rotation (null before layout). */
  function toNcode(clientX, clientY) {
    const m = contentEl && contentEl.getScreenCTM && contentEl.getScreenCTM();
    if (!m || !viewBounds) return null;
    const u = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: u.x / NCODE_SCALE + viewBounds.minX, y: u.y / NCODE_SCALE + viewBounds.minY };
  }

  let containerEl;
  let svgEl;
  let contentEl;
  let panX = 0;
  let panY = 0;
  let isPanning = false;
  let panArmed = false;
  let panStart = { x: 0, y: 0, px: 0, py: 0 };
  // A press only becomes a pan once it moves PAN_SLOP px, so a plain click on
  // ink keeps its hover highlight and reaches SittingHover as a click.
  const PAN_SLOP = 4;
  let hotSitting = null;
  // Until the reader zooms or pans by hand, the page keeps fitting its pane as
  // the pane changes size (window resize, panel toggle, header wrapping): `moved`.
  let resizeObs = null;
  /** The pane's width at the last fit or resize (sheet mode scales what is shown by its change). */
  let paneWidth = 0;

  // The printed page behind the strokes ({ frame, url }), when the book has one
  // and backgrounds are switched on. Resolution never throws: no paper is null.
  let bg = null;
  let bgKey = null;
  $: updateBackground(book, pageId, $backgroundsEnabled);

  async function updateBackground(b, p, enabled) {
    if (!enabled) {
      bgKey = null;
      if (bg) { bg = null; refit(); }
      return;
    }
    const key = `${b}:${p}`;
    if (key === bgKey) return;
    bgKey = key;
    bg = null;                                   // never show another page's paper
    const next = await resolvePageBackground(b, p);
    if (bgKey !== key) return;                   // a newer page won the race
    bg = next;
    refit();
  }

  $: bounds = computeStrokeBounds(strokes);
  // With paper, the page is the printed sheet; without, it is the ink's own box.
  $: viewBounds = bg ? frameToBounds(bg.frame) : sheet ? sheetBounds(bounds) : bounds;
  $: svgWidth = viewBounds ? (viewBounds.maxX - viewBounds.minX) * NCODE_SCALE : 0;
  $: svgHeight = viewBounds ? (viewBounds.maxY - viewBounds.minY) * NCODE_SCALE : 0;

  // The svg takes the turned frame's size, so a landscape page lays out landscape.
  $: rotation = rotationFor($pageOrientations, book, pageId);
  $: pageFrame = { x0: 0, y0: 0, x1: svgWidth, y1: svgHeight };
  $: shownFrame = rotateFrame(pageFrame, rotation);
  $: shownWidth = shownFrame.x1 - shownFrame.x0;
  $: shownHeight = shownFrame.y1 - shownFrame.y0;
  $: sheetSize = shownWidth > 0 && shownHeight > 0 ? { w: shownWidth, h: shownHeight } : null;
  $: contentTransform = svgRotationTransform(rotation, pageFrame) || null;
  // The page fits the pane, so a narrow frame is magnified more: thin its lines to match (lib/ink-weight.js).
  $: weight = inkWeight(shownWidth / NCODE_SCALE, $inkWeightPrefs);
  $: rotation, refit();
  $: strokes, refit();
  $: sheet, refit();

  $: shown = marks ? null : (hotSitting || highlight);

  async function refit() {
    await tick();
    requestAnimationFrame(fit);
  }

  export function fit() {
    if (!viewBounds || !containerEl) return;
    const cw = containerEl.clientWidth;
    const ch = containerEl.clientHeight;
    const edge = sheet ? 0 : 20;
    const sw = shownWidth + edge;
    const sh = shownHeight + edge;
    if (sw <= 0 || sh <= 0 || cw <= 0 || ch <= 0) return;
    zoom = Math.min(cw / sw, ch / sh) * (sheet ? 1 : 0.92);
    panX = (cw - sw * zoom) / 2;
    panY = (ch - sh * zoom) / 2;
    moved = false;
    paneWidth = cw;
  }

  /** The pane changed size: fit again, or in a sheet that was zoomed keep the same part of the page in view. */
  function onResize() {
    if (!moved) return fit();
    const cw = containerEl ? containerEl.clientWidth : 0;
    if (!sheet || !(cw > 0) || !(paneWidth > 0)) return;
    const k = cw / paneWidth;
    zoom *= k;
    panX *= k;
    panY *= k;
    paneWidth = cw;
  }

  /** Zoom by `factor` about the middle of this page's pane. */
  export function zoomBy(factor) {
    if (!containerEl) return;
    const nz = Math.max(0.1, Math.min(20, zoom * factor));
    const mx = containerEl.clientWidth / 2;
    const my = containerEl.clientHeight / 2;
    panX = mx - (mx - panX) * (nz / zoom);
    panY = my - (my - panY) * (nz / zoom);
    zoom = nz;
    moved = true;
  }

  onMount(() => {
    refit();
    if (typeof ResizeObserver === 'undefined') return;
    resizeObs = new ResizeObserver(() => requestAnimationFrame(onResize));
    resizeObs.observe(containerEl);
  });
  onDestroy(() => resizeObs && resizeObs.disconnect());

  function handleWheel(e) {
    e.preventDefault();
    const rect = containerEl.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const nz = Math.max(0.1, Math.min(20, zoom * (e.deltaY > 0 ? 0.9 : 1.1)));
    panX = mx - (mx - panX) * (nz / zoom);
    panY = my - (my - panY) * (nz / zoom);
    zoom = nz;
    moved = true;
  }

  function handleMouseDown(e) {
    // Left pans; so does the middle button, which is how to pan under the Mark sketch box.
    if (e.button !== 0 && e.button !== 1) return;
    if (e.button === 1) e.preventDefault();
    panArmed = true;
    panStart = { x: e.clientX, y: e.clientY, px: panX, py: panY };
  }
  function handleMouseMove(e) {
    if (!panArmed) return;
    if (!isPanning && Math.hypot(e.clientX - panStart.x, e.clientY - panStart.y) <= PAN_SLOP) return;
    isPanning = true;
    moved = true;
    panX = panStart.px + (e.clientX - panStart.x);
    panY = panStart.py + (e.clientY - panStart.y);
  }
  function endPan() { panArmed = false; isPanning = false; }
</script>

<div class="pi" class:sheet bind:this={containerEl}>
  {#if viewBounds}
    <!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
    <div
      class="pi-canvas"
      class:panning={isPanning}
      on:wheel={handleWheel}
      on:mousedown={handleMouseDown}
      on:mousemove={handleMouseMove}
      on:mouseup={endPan}
      on:mouseleave={endPan}
      role="application"
      aria-label="Page strokes — scroll to zoom, drag to pan"
    >
      <div class="pi-transform" style="transform: translate({panX}px, {panY}px) scale({zoom});">
        <svg bind:this={svgEl} class:paper={!!bg} class:dimmed={!!shown || !!marks} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {shownWidth.toFixed(2)} {shownHeight.toFixed(2)}" width={shownWidth.toFixed(2)} height={shownHeight.toFixed(2)}>
          <g bind:this={contentEl} transform={contentTransform}>
            {#if bg}
              <!-- The sheet is drawn 1:1 into the frame (Ncode units × NCODE_SCALE),
                   the same space the strokes are projected into below. -->
              <image href={bg.url} x="0" y="0" width={svgWidth.toFixed(2)} height={svgHeight.toFixed(2)} preserveAspectRatio="none" />
            {/if}
            {#each strokes as stroke (stroke.id)}
              {#if stroke.sketch}
                <!-- One <path> per constant-width run: SVG applies a single
                     stroke-width per path, so a pressure-varying line is split. -->
                {#each strokeToWidthRuns(stroke, viewBounds, $sketchProfile, NCODE_SCALE, weight) as run, i (i)}
                  <path d={run.d} stroke="var(--ink)" stroke-width={run.width} fill="none" stroke-linecap="round" stroke-linejoin="round" />
                {/each}
              {:else}
                <path d={strokeToPathD(stroke, viewBounds)} stroke="var(--ink)" stroke-width={DEFAULT_STROKE_WIDTH * weight} fill="none" stroke-linecap="round" stroke-linejoin="round" />
              {/if}
            {/each}
            <SittingInk sitting={shown} {viewBounds} {weight} />
            {#if marks}
              <SittingInk sitting={{ strokes: marks.base }} {viewBounds} {weight} />
              <SittingInk sitting={{ strokes: marks.offered }} {viewBounds} {weight} color="var(--pick)" widen={1.6} />
              <SittingInk sitting={{ strokes: marks.taken }} {viewBounds} {weight} color="var(--pick-taken)" widen={1.8} />
            {/if}
            <!-- Overlays drawn in the page's frame, through the same transform (v4.4.0: date marks). -->
            <slot {viewBounds} />
          </g>
        </svg>
      </div>
      {#if boxMode}<BoxSelect {toNcode} {onBox} onClick={onBoxClick} onCancel={onBoxCancel} hint={boxMode.hint} />{/if}
      <SittingHover {svgEl} frameEl={contentEl} {strokes} {dayModel} {viewBounds} view="{zoom},{panX},{panY}" paused={isPanning} bind:hot={hotSitting} on:open={(e) => onOpenDay(e.detail.day, e.detail.startTime)} />
    </div>
    <!-- One small ⟳ until the page is hovered (v3.14.0); the full control then.
         A turned page keeps the ⟳ faintly visible, so you can tell. -->
    <div class="pi-corner" class:turned={rotation !== 0}>
      <span class="pi-rot" aria-hidden="true" title="Rotate (hover)">&#x27F3;</span>
      <span class="pi-rot-full"><OrientationControl {book} {pageId} compact /></span>
    </div>
  {:else}
    <div class="pi-empty">No strokes on this page</div>
  {/if}
</div>

<style>
  .pi {
    flex: 1;
    position: relative;
    overflow: hidden;
    display: flex;
    min-width: 0;
    min-height: 0;
    background: var(--page);
  }
  .pi.sheet { background: var(--paper); }
  .pi.sheet .pi-transform :global(svg.paper) { outline: none; }
  .pi-canvas {
    flex: 1;
    position: relative;
    overflow: hidden;
    cursor: grab;
  }
  .pi-canvas.panning { cursor: grabbing; }
  .pi-transform { transform-origin: 0 0; position: absolute; top: 0; left: 0; }
  .pi-transform :global(svg) { display: block; }
  /* The printed sheet stands off the pane like a page on a desk. */
  .pi-transform :global(svg.paper) { background: var(--paper); outline: 1px solid var(--rule); }
  /* Something is highlighted: the page's own ink goes context grey (FeedPart's
     CONTEXT) and SittingInk redraws the highlighted strokes in ink on top. */
  svg.dimmed path { stroke: var(--ink-context); }
  .pi-canvas:not(.panning) svg.dimmed { cursor: pointer; }

  /* Rotation is per page, so it sits on the page. It is set about once per page,
     so it stays out of sight (v3.14.0): hidden until the page is hovered, a small
     ⟳ then, the full control when the ⟳ itself is hovered or focused. */
  .pi-corner {
    position: absolute;
    top: 6px;
    right: 6px;
    z-index: 20;
    padding: 2px;
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--paper) 90%, transparent);
    opacity: 0;
    transition: opacity 0.15s;
  }
  .pi-corner.turned { opacity: 0.45; }
  .pi:hover .pi-corner,
  .pi-corner:focus-within { opacity: 1; }
  .pi-rot { display: inline-block; padding: 0 6px; font-size: 14px; line-height: 22px; color: var(--text-soft); cursor: default; }
  /* Collapsed, not display:none, so Tab still reaches the buttons (focus-within opens it). */
  .pi-rot-full { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .pi-corner:hover .pi-rot-full,
  .pi-corner:focus-within .pi-rot-full { position: static; width: auto; height: auto; overflow: visible; clip-path: none; display: inline-flex; }
  .pi-corner:hover .pi-rot,
  .pi-corner:focus-within .pi-rot { display: none; }

  .pi-empty {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-soft);
    font-size: 14px;
  }
</style>
