<!--
  HideLayer.svelte: over the paper while strokes are being hidden (stores/sheet-hide.js). A drag draws a loop. A click takes
  the stroke under it, which is lit as the pointer passes; beside the ink it is the first corner of a box, and the next press
  is the other (let go where it should be). The wheel, the middle button and the left one with Space held go on to SheetStage,
  which pans and zooms as always.

  Loop and box are kept in sheet inches, so zooming halfway through one moves nothing already drawn. They are in an svg of
  their own, so following the pointer never repaints the ink below.
-->
<script>
  import { onDestroy } from 'svelte';
  import { hidingPlaced, hideTool, hideBoxing, takeLoop, takeClick, strokeUnder } from '$stores/sheet-hide.js';
  import { outlinePath } from '$lib/sheets/ink.js';
  import { inkTransform, SHEET_UNITS as U } from '$lib/sheets/layout.js';
  import { toSheet } from '$lib/sheets/view.js';

  export let view;
  export let width;
  export let height;
  /** Space is held: the left button moves the paper, which SheetStage does. */
  export let space = false;

  /** How near a click has to be to a line, px on screen. */
  const REACH = 8;
  /** A press that moved less than this is a click, px. */
  const CLICK = 5;
  /** Presses this soon after the mode began still belong to the double-click that began it, ms. */
  const SETTLE = 350;

  const began = performance.now();
  let el;
  let loop = null; // { x, y, far, points: sheet inches, last: px, d }
  let box = null; // { a, b: its corners, sheet inches; last: the pointer, px; closing: the button is down for b }
  let lit = null;
  let frame = 0;
  let pointer = null;

  // The paper moved under a resting pointer (wheel, a key that zooms): the open corner stays with the pointer.
  $: follow(view);
  function follow() {
    if (box) aim(box.last);
  }
  $: boxing = !!box; // of its own, so that the store is set only when it changes, not at every move
  $: hideBoxing.set(boxing);
  onDestroy(() => hideBoxing.set(false));

  // What is under the pointer may have changed: the tool, an undo, a key that zooms.
  $: relight($hidingPlaced, $hideTool, view);
  function relight() {
    lit = null;
    if (pointer) light();
  }

  const at = (e) => {
    const r = el.getBoundingClientRect();
    return toSheet(view, e.clientX - r.left, e.clientY - r.top);
  };

  function onDown(e) {
    if (e.button !== 0 || space) return;
    e.preventDefault();
    e.stopPropagation(); // the paper stays put
    if (e.timeStamp - began < SETTLE) return;
    document.activeElement?.blur?.();
    el.setPointerCapture(e.pointerId);
    const p = at(e);
    if (box) {
      box = { ...box, b: p, last: e, closing: true };
      return;
    }
    loop = { x: e.clientX, y: e.clientY, far: 0, points: [p], last: e, d: `M${p.x * U} ${p.y * U}` };
  }

  /** The box's open corner to a pointer event: from the window, as while the paper is being moved the stage has the pointer. */
  function aim(e) {
    if (box) box = { ...box, b: at(e), last: e };
  }

  function onMove(e) {
    if (box) return;
    if (!loop) {
      pointer = e;
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (pointer && !loop) light(); });
      return;
    }
    const seen = e.getCoalescedEvents?.() || [];
    for (const c of seen.length ? seen : [e]) {
      if (Math.hypot(c.clientX - loop.last.clientX, c.clientY - loop.last.clientY) < 1.5) continue;
      const p = at(c);
      loop.points.push(p);
      loop.last = c;
      loop.far = Math.max(loop.far, Math.hypot(c.clientX - loop.x, c.clientY - loop.y));
      loop.d += `L${(p.x * U).toFixed(1)} ${(p.y * U).toFixed(1)}`;
    }
    if (loop.far >= CLICK) lit = null;
    loop = loop;
  }

  function onUp(e) {
    const l = loop;
    if (!l && !box?.closing) return;
    loop = null;
    pointer = e;
    if (!l) closeBox(at(e));
    else if (l.far >= CLICK) takeLoop(l.points);
    else if (!takeClick(l.points[0].x, l.points[0].y, REACH / view.z)) box = { a: l.points[0], b: at(e), last: e };
  }

  /** The second corner; right on the first one (a double-click) it only ends the box. */
  function closeBox(b) {
    const { a } = box;
    box = null;
    if (Math.hypot(b.x - a.x, b.y - a.y) * view.z < CLICK) return;
    takeLoop([a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], 'box');
  }

  function light() {
    if (space || box) return;
    const p = at(pointer);
    lit = strokeUnder(p.x, p.y, REACH / view.z);
  }
  function leave() {
    pointer = null;
    lit = null;
  }

  /** Forget a loop or box being drawn. @returns {boolean} whether there was one */
  export function drop() {
    const had = !!loop || !!box;
    loop = null;
    box = null;
    return had;
  }

  $: if (space || box) lit = null;

  const boxPath = ({ a, b }) => `M${a.x * U} ${a.y * U}H${b.x * U}V${b.y * U}H${a.x * U}Z`;
  /** A cross on the first corner, the same size at any zoom: there is no box to see yet. */
  const cornerPath = ({ a }, r) => `M${a.x * U - r} ${a.y * U}h${2 * r}M${a.x * U} ${a.y * U - r}v${2 * r}`;
</script>

<svelte:window on:pointermove|capture={aim} />

<div class="layer" class:space role="presentation" bind:this={el} on:pointerdown={onDown} on:pointermove={onMove} on:pointerup={onUp}
  on:pointercancel={drop} on:pointerleave={leave}>
  <svg {width} {height} aria-hidden="true">
    <g transform="translate({view.x} {view.y}) scale({view.z / U})">
      {#if lit && $hidingPlaced}
        <g transform={inkTransform($hidingPlaced.item, $hidingPlaced.geo)}><path class="lit" d={outlinePath([lit])} /></g>
      {/if}
      {#if loop && loop.far >= CLICK}<path class="loop" d={loop.d} />{/if}
      {#if box}
        <path class="loop" d={boxPath(box)} />
        <path class="corner" d={cornerPath(box, (6 * U) / view.z)} />
      {/if}
    </g>
  </svg>
</div>

<style>
  .layer { position: absolute; inset: 0; cursor: crosshair; touch-action: none; }
  .layer.space { cursor: grab; }
  svg { position: absolute; inset: 0; display: block; will-change: transform; }
  path { vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-linejoin: round; }
  .lit { fill: none; stroke: var(--pick); stroke-width: 4; stroke-opacity: 0.75; }
  .loop { fill: var(--pick); fill-opacity: 0.1; stroke: var(--pick); stroke-width: 1.6; }
  .corner { fill: none; stroke: var(--pick); stroke-width: 1.6; }
</style>
