<!--
  DateMarkLayer.svelte — date marks on the ink (v4.4.0, docs/DATE-REFS-SPEC.md 3.2).

  Rendered in PageInk's content group (its slot), so it is drawn in the page's
  stored frame through the same rotation transform as the ink. Each mark is a thin
  underline under the strokes of a date phrase (lib/viewer/date-ink.js
  pageDateMarks): accent for today or later, the muted colour for earlier, dashed
  for a past-tense guess (D3). Hover or focus reports the mark through `hot`
  (ReaderInk's DateMarkChip shows the day); a click or Enter opens that day on the
  Timeline. Marks are focusable in reading order (pageDateMarks sorts them).

  A press that moves is a pan (PageInk), never a click on the mark. The click is
  kept from the page's SittingHover, which would open the ink's own day instead.
-->
<svelte:options namespace="svg" />

<script>
  import { NCODE_SCALE } from '$lib/viewer/page-svg.js';
  import { markTone, markChipText } from '$lib/viewer/date-ink.js';
  import { openDateMarkDay } from '$stores/date-marks.js';

  /** pageDateMarks(): only marks with `ink` are drawn. */
  export let marks = [];
  /** { minX, minY } the page's SVG is drawn from. */
  export let viewBounds = null;
  /** Out: the hovered or focused mark `{ mark, el }`, or null. */
  export let hot = null;

  /** Screen px a press may move and still open the mark. */
  const CLICK_SLOP = 4;
  let downAt = null;

  $: drawn = viewBounds ? (marks || []).filter((m) => m.ink && m.ink.shapes.length) : [];
  $: if (hot && !drawn.includes(hot.mark)) hot = null;

  const x = (p) => ((p[0] - viewBounds.minX) * NCODE_SCALE).toFixed(2);
  const y = (p) => ((p[1] - viewBounds.minY) * NCODE_SCALE).toFixed(2);
  const pts = (corners) => corners.map((p) => `${x(p)},${y(p)}`).join(' ');

  function label(m) {
    const t = markChipText(m);
    return `${m.phrase}: ${[t.day, t.written, t.where].filter(Boolean).join(' · ')}`;
  }

  function show(m, e) { hot = { mark: m, el: e.currentTarget }; }
  function hide(m) { if (hot && hot.mark === m) hot = null; }
  function open(m) { if (m.from) openDateMarkDay(m.from); }

  function onDown(e) { downAt = { x: e.clientX, y: e.clientY }; }
  function onClick(m, e) {
    e.stopPropagation();
    const moved = downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > CLICK_SLOP;
    downAt = null;
    if (!moved) open(m);
  }
  function onKey(m, e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation();
    open(m);
  }
</script>

{#each drawn as m, i (`${m.lineIndex}:${m.start}`)}
  <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
  <g class="dm {markTone(m)}" class:on={hot && hot.mark === m} class:dead={!m.from}
    tabindex="0" role={m.from ? 'link' : 'note'} aria-label={label(m)}
    on:pointerenter={(e) => show(m, e)} on:pointerleave={() => hide(m)}
    on:focus={(e) => show(m, e)} on:blur={() => hide(m)}
    on:pointerdown={onDown} on:click={(e) => onClick(m, e)} on:keydown={(e) => onKey(m, e)}>
    {#each m.ink.shapes as s, j (j)}
      <polygon class="dm-hit" points={pts(s.corners)} />
      <line class="dm-line" x1={x(s.underline[0])} y1={y(s.underline[0])} x2={x(s.underline[1])} y2={y(s.underline[1])} />
    {/each}
  </g>
{/each}

<style>
  .dm { cursor: pointer; outline: none; --dm: var(--date); --dm-soft: color-mix(in srgb, var(--date) 16%, transparent); }
  .dm.back, .dm.guess { --dm: var(--attention); --dm-soft: color-mix(in srgb, var(--attention) 16%, transparent); }
  .dm.unknown { --dm: var(--bar); --dm-soft: color-mix(in srgb, var(--bar) 16%, transparent); }
  .dm.dead { cursor: default; }
  .dm-hit { fill: transparent; stroke: none; }
  .dm-line { stroke: var(--dm); stroke-width: 0.6; stroke-linecap: round; opacity: 0.85; }
  .dm.guess .dm-line, .dm.unknown .dm-line { stroke-dasharray: 2 1.4; }
  .dm:hover .dm-hit, .dm.on .dm-hit { fill: var(--dm-soft); }
  .dm:focus-visible .dm-hit { fill: var(--dm-soft); stroke: var(--dm); stroke-width: 0.5; }
  .dm:hover .dm-line, .dm.on .dm-line { opacity: 1; stroke-width: 0.85; }
</style>
