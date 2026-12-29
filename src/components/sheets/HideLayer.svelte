<!--
  HideLayer.svelte: over the paper while strokes are being hidden (stores/sheet-hide.js). The left button draws a loop, or
  takes the stroke under a click, which is lit as the pointer passes. The wheel, the middle button and the left one with
  Space held go on to SheetStage, which pans and zooms as always.

  The loop is kept in sheet inches, so zooming halfway through it moves nothing. It is drawn in an svg of its own, so
  following the pointer never repaints the ink below.
-->
<script>
  import { hidingPlaced, hideTool, takeLoop, takeClick, strokeUnder } from '$stores/sheet-hide.js';
  import { isTypingTarget, modalOpen } from '$lib/left-panel.js';
  import { outlinePath } from '$lib/sheets/ink.js';
  import { inkTransform, SHEET_UNITS as U } from '$lib/sheets/layout.js';
  import { toSheet } from '$lib/sheets/view.js';

  export let view;
  export let width;
  export let height;

  /** How near a click has to be to a line, px on screen. */
  const REACH = 8;
  /** A press that moved less than this is a click, px. */
  const CLICK = 5;
  /** Presses this soon after the mode began still belong to the double-click that began it, ms. */
  const SETTLE = 350;

  const began = performance.now();
  let el;
  let loop = null; // { x, y, far, points: sheet inches, last: px, d }
  let lit = null;
  let space = false;
  let frame = 0;
  let pointer = null;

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
    loop = { x: e.clientX, y: e.clientY, far: 0, points: [p], last: e, d: `M${p.x * U} ${p.y * U}` };
  }

  function onMove(e) {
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
    loop = null;
    if (!l) return;
    if (l.far < CLICK) takeClick(l.points[0].x, l.points[0].y, REACH / view.z);
    else takeLoop(l.points);
    pointer = e;
  }

  function light() {
    if (space) return;
    const p = at(pointer);
    lit = strokeUnder(p.x, p.y, REACH / view.z);
  }
  function leave() {
    pointer = null;
    lit = null;
  }

  /** Forget a loop being drawn. @returns {boolean} whether there was one */
  export function drop() {
    const had = !!loop;
    loop = null;
    return had;
  }

  function onKey(e) {
    if (e.code !== 'Space' || e.defaultPrevented || isTypingTarget(e.target) || e.target.closest?.('button') || modalOpen()) return;
    e.preventDefault();
    space = true;
    lit = null;
  }
  const spaceUp = (e) => { if (e.code === 'Space') space = false; };
</script>

<svelte:window on:keydown={onKey} on:keyup={spaceUp} on:blur={() => { space = false; }} />

<div class="layer" class:space role="presentation" bind:this={el} on:pointerdown={onDown} on:pointermove={onMove} on:pointerup={onUp}
  on:pointercancel={drop} on:pointerleave={leave}>
  <svg {width} {height} aria-hidden="true">
    <g transform="translate({view.x} {view.y}) scale({view.z / U})">
      {#if lit && $hidingPlaced}
        <g transform={inkTransform($hidingPlaced.item, $hidingPlaced.geo)}><path class="lit" d={outlinePath([lit])} /></g>
      {/if}
      {#if loop && loop.far >= CLICK}<path class="loop" d={loop.d} />{/if}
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
</style>
