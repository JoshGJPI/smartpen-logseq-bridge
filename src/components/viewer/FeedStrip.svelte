<!--
  FeedStrip.svelte — the body of a FeedPart (split out in v4.5.0): the sitting's
  strips (or the whole page), its ink black and everything else context grey, the
  paper behind when there is one, and the date marks (v4.5.0,
  docs/DATE-REFS-SPEC.md D7): DateMarkLayer per strip, DateMarkChip on hover.

  The body is a `div role="button"` (a focusable mark can't sit inside a <button>):
  a click on the ink, or Enter / Space on the body itself, expands or collapses
  it. A press that moves is no click. A click or Enter on a mark opens its day
  (DateMarkLayer stops it there), so it never toggles the strip; the cursor is a
  pointer over a mark and the zoom glass elsewhere.
-->
<script>
  import { NCODE_SCALE as S, DEFAULT_STROKE_WIDTH, strokeToPathD, strokeToWidthRuns } from '$lib/viewer/page-svg.js';
  import { marksByView } from '$lib/viewer/feed-date-marks.js';
  import { sketchProfile } from '$stores';
  import { inkWeightPrefs } from '$stores/ink-weight.js';
  import { inkWeight } from '$lib/ink-weight.js';
  import DateMarkLayer from './DateMarkLayer.svelte';
  import DateMarkChip from './DateMarkChip.svelte';

  /** [{ y0, y1, ours, theirs }] from FeedPart: one per strip, or the whole page. */
  export let views = [];
  /** The sitting's bands (tinted when expanded). */
  export let bands = [];
  export let expanded = false;
  /** The turned frame { x0, y0, x1, y1 } the strips are cut from. */
  export let shown;
  /** The stored frame the paper image covers. */
  export let frame;
  /** The page's paper { url } or null. */
  export let bg = null;
  /** The SVG transform that turns stored coordinates upright, or null. */
  export let turn = null;
  export let greyNote = '';
  /** Date marks to draw (FeedPart picks them: the sitting's, or the whole page's). */
  export let marks = [];
  export let onToggle = () => {};

  const ORIGIN = { minX: 0, minY: 0 };
  const INK = 'var(--ink)';
  // canvas-renderer's contextInkColor: grey by colour, not by thinning, so it
  // reads as background rather than as faint handwriting.
  const CONTEXT = 'var(--ink-context)';
  /** Screen px a press may move and still toggle (DateMarkLayer's slop). */
  const CLICK_SLOP = 4;

  $: fw = shown.x1 - shown.x0;
  // Lines are drawn thinner on a narrow frame, which is magnified more (lib/ink-weight.js).
  $: weight = inkWeight(fw, $inkWeightPrefs);
  $: lineWidth = DEFAULT_STROKE_WIDTH * weight;
  $: viewMarks = marksByView(marks, views.map((v) => [...v.ours, ...v.theirs].map((it) => it.stroke)));
  // One hot mark per strip's layer (a shared one would be cleared by the other layers).
  let hots = [];
  // A new set of strips (expand / collapse) starts with nothing hovered.
  $: expanded, (hots = []);
  $: hot = hots.find(Boolean) || null;
  $: chipMarks = viewMarks.flat();

  let downAt = null;
  function onDown(e) { downAt = { x: e.clientX, y: e.clientY }; }
  function onClick(e) {
    const moved = downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > CLICK_SLOP;
    downAt = null;
    if (!moved) onToggle();
  }
  function onKey(e) {
    // Only the body itself: a focused mark handles (and stops) its own keys.
    if (e.target !== e.currentTarget) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onToggle();
  }
</script>

<div class="fp-body" role="button" tabindex="0" aria-expanded={expanded}
  aria-label={expanded ? 'Show only this sitting' : 'Show the whole page'}
  on:pointerdown={onDown} on:click={onClick} on:keydown={onKey}>
  {#each views as v, i}
    {#if i > 0}
      <span class="fp-cut" aria-hidden="true"></span>
    {/if}
    <svg viewBox="{shown.x0 * S} {v.y0 * S} {fw * S} {(v.y1 - v.y0) * S}" preserveAspectRatio="xMidYMin meet">
      {#if bg}
        <!-- The whole sheet, placed in Ncode units × S like the strokes; this
             strip's viewBox just shows the slice of it the sitting covers. -->
        <image href={bg.url} x={frame.x0 * S} y={frame.y0 * S} width={(frame.x1 - frame.x0) * S} height={(frame.y1 - frame.y0) * S} preserveAspectRatio="none" transform={turn} />
      {/if}
      {#if expanded}
        {#each bands as b}
          <rect x={shown.x0 * S} y={b.y0 * S} width={fw * S} height={(b.y1 - b.y0) * S} fill="var(--link)" fill-opacity="0.06" />
        {/each}
      {/if}
      <g transform={turn}>
      {#each v.theirs as it}
        <path d={strokeToPathD(it.stroke, ORIGIN)} stroke={CONTEXT} stroke-width={lineWidth} fill="none" stroke-linecap="round" stroke-linejoin="round" />
      {/each}
      {#each v.ours as it}
        {#if it.stroke.sketch}
          {#each strokeToWidthRuns(it.stroke, ORIGIN, $sketchProfile, S, weight) as run}
            <path d={run.d} stroke={INK} stroke-width={run.width} fill="none" stroke-linecap="round" stroke-linejoin="round" />
          {/each}
        {:else}
          <path d={strokeToPathD(it.stroke, ORIGIN)} stroke={INK} stroke-width={lineWidth} fill="none" stroke-linecap="round" stroke-linejoin="round" />
        {/if}
      {/each}
      {#if viewMarks[i] && viewMarks[i].length}
        <DateMarkLayer marks={viewMarks[i]} viewBounds={ORIGIN} bind:hot={hots[i]} />
      {/if}
      </g>
    </svg>
  {/each}
  {#if greyNote}
    <span class="fp-legend"><i></i>{greyNote}</span>
  {/if}
</div>
{#if chipMarks.length}
  <DateMarkChip marks={chipMarks} {hot} trusted />
{/if}

<style>
  .fp-body {
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    border: none;
    background: var(--paper);
    cursor: zoom-in;
  }

  .fp-body[aria-expanded='true'] {
    cursor: zoom-out;
  }

  .fp-body:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: -2px;
  }

  .fp-body svg {
    display: block;
    width: 100%;
    height: auto;
  }

  /* Where blank page between two strips was cut out. */
  .fp-cut {
    display: block;
    height: 0;
    margin: 6px 12px;
    border-top: 1.5px dashed var(--rule);
  }

  .fp-legend {
    position: absolute;
    top: 8px;
    right: 10px;
    display: flex;
    align-items: center;
    gap: 6px;
    background: color-mix(in srgb, var(--paper) 92%, transparent);
    border: 1px solid var(--rule);
    border-radius: 0;
    padding: 2px 8px;
    font-size: 12px;
    color: var(--text-soft);
    pointer-events: none;
  }

  .fp-legend i {
    width: 14px;
    height: 3px;
    border-radius: 2px;
    background: var(--bar);
  }
</style>
