<!--
  FeedPart.svelte — one page's share of a sitting, inside a FeedCard.

  Collapsed it is a STRIP: the page's full width, cropped to the band the
  sitting's ink covers. Every part shares one frame width (PAGE_MIN_WIDTH), so
  handwriting reads the same size card to card and a part is only as tall as
  what was written. Ink in separate places on the page (a tick at the top and
  another at the bottom) becomes separate strips with the blank page between
  them cut out, marked by a dashed cut. Clicking the strip (or "Whole page")
  expands it to the full page, with the sitting's bands faintly tinted so they
  can be found again.

  The sitting's strokes draw in ink and everything else on the page in the
  canvas's context-ink grey — the same convention as a date load in the Editor.
  The header's actions are Open page plus a ⋯ menu (package C): Whole page /
  Strip, and whatever the card adds (`menuItems`) — a one-page card puts its
  Load sitting into Editor there instead of drawing a second header above.
-->
<script>
  import { NCODE_SCALE, DEFAULT_STROKE_WIDTH, strokeToPathD, strokeToWidthRuns } from '$lib/viewer/page-svg.js';
  import { sessionBands } from '$lib/timeline-feed.js';
  import { dayKey, dayStart } from '$lib/timeline.js';
  import { sketchProfile, backgroundsEnabled, resolvePageBackground } from '$stores';
  import { pageOrientations } from '$stores/orientation.js';
  import { rotationFor, rotateFrame, rotateBox, svgRotationTransform } from '$lib/page-orientation.js';
  import OverflowMenu from './OverflowMenu.svelte';

  /** A part from daySessions(): { book, pageId, count, strokes, firstStart, lastStart }. */
  export let part;
  /** { width, height, items } from indexPageStrokes(), for this part's page. */
  export let page;
  export let title = '';
  export let meta = '';
  /** Drawn under another part — gets a top rule rather than sitting flush. */
  export let divided = false;
  export let onOpen = () => {};
  /** Extra ⋯ entries from the card: [{ label, onSelect, disabled?, title? }]. */
  export let menuItems = [];

  const ORIGIN = { minX: 0, minY: 0 };
  const S = NCODE_SCALE;
  const INK = '#1a1a2e';
  // canvas-renderer's contextInkColor: grey by colour, not by thinning, so it
  // reads as background rather than as faint handwriting.
  const CONTEXT = '#c3c7d4';

  let expanded = false;

  // The printed page behind this part ({ frame, url }), when its book has one and
  // backgrounds are on. Resolution never throws: no paper is simply null, and the
  // part draws exactly as it did before backgrounds existed.
  let bg = null;
  let bgKey = null;

  $: updateBackground(part, $backgroundsEnabled);

  async function updateBackground(p, enabled) {
    if (!p || !enabled) {
      bgKey = null;
      bg = null;
      return;
    }
    const key = `${p.book}/${p.pageId}`;
    if (key === bgKey) return;
    bgKey = key;
    bg = null;
    const next = await resolvePageBackground(p.book, p.pageId);
    if (bgKey === key) bg = next;
  }

  // The sheet a strip is cut from. With paper that is the printed page; without
  // it, the ink's own frame from the origin (frame width/height from
  // indexPageStrokes — unchanged behaviour).
  $: frame = bg ? bg.frame : { x0: 0, y0: 0, x1: page.width, y1: page.height };

  // A page written sideways is shown turned (lib/page-orientation.js). Strips,
  // bands and the locator all work in the TURNED frame, so a strip is a
  // horizontal slice of the upright page; the ink and paper keep their page
  // coordinates and one group transform per strip turns them into it. The
  // per-stroke boxes are turned once (four numbers a stroke, not its points).
  $: rotation = rotationFor($pageOrientations, part.book, part.pageId);
  $: shown = rotateFrame(frame, rotation);
  $: turn = svgRotationTransform(rotation, frame, S) || null;
  $: items = rotation
    ? page.items.map((it) => ({ ...rotateBox(it, rotation, frame), stroke: it.stroke }))
    : page.items;
  $: fw = shown.x1 - shown.x0;
  $: fh = shown.y1 - shown.y0;

  $: bands = sessionBands(items.filter((it) => part.strokes.has(it.stroke)), shown.y1)
    .map((b) => ({ y0: Math.max(b.y0, shown.y0), y1: b.y1 }));
  // What gets drawn: one view per strip, or the whole page.
  $: views = (expanded ? [{ y0: shown.y0, y1: shown.y1 }] : bands).map((v) => {
    const visible = items.filter((it) => it.maxY >= v.y0 && it.minY <= v.y1);
    return {
      ...v,
      ours: visible.filter((it) => part.strokes.has(it.stroke)),
      theirs: visible.filter((it) => !part.strokes.has(it.stroke))
    };
  });
  $: greyNote = page.scopeWhy === 'scoped' && views.some((v) => v.theirs.length)
    ? 'Grey: outside the tagged blocks, or other times'
    : describeGrey(views.flatMap((v) => v.theirs), part.firstStart);
  // Under a tag filter (v3.26.0): a page whose ink couldn't be narrowed to the tag's blocks.
  $: scopeNote = page.scopeWhy === 'untrusted' ? 'Whole sitting shown: relink this page to narrow it to the tag'
    : page.scopeWhy === 'untranscribed' ? 'Whole sitting shown: not transcribed yet' : '';

  // Name when the grey ink was written, when that is one answer — "written
  // 12 Sep" explains a strip at a glance; "other times" is the honest fallback.
  function describeGrey(list, at) {
    if (list.length === 0) return '';
    const own = dayKey(at);
    const days = new Set();
    for (const it of list) {
      const st = Number(it.stroke.startTime);
      if (Number.isFinite(st)) days.add(dayKey(st));
      if (days.size > 1) return 'Grey: written at other times';
    }
    const only = [...days][0];
    if (!only) return 'Grey: other ink on this page';
    if (only === own) return 'Grey: other sittings that day';
    const d = dayStart(only);
    return `Grey: written ${d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : only}`;
  }

  function toggle() {
    expanded = !expanded;
  }

  // Not `items`: that name is the page's stroke boxes above.
  $: overflowItems = [
    { label: expanded ? 'Show only this sitting' : 'Show the whole page', onSelect: toggle },
    ...menuItems
  ];
</script>

<div class="fp" class:divided>
  <div class="fp-head">
    <svg class="fp-loc" viewBox="{shown.x0} {shown.y0} {fw} {fh}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Where this sits on the page">
      <rect x={shown.x0} y={shown.y0} width={fw} height={fh} rx="2" fill="#fff" stroke="#c9c9d2" stroke-width="1.6" vector-effect="non-scaling-stroke" />
      {#each bands as b}
        <rect x={shown.x0 + 1} y={b.y0} width={fw - 2} height={b.y1 - b.y0} fill="rgba(47, 95, 216, 0.2)" stroke="#2f5fd8" stroke-width="1" vector-effect="non-scaling-stroke" />
      {/each}
    </svg>
    <div class="fp-id">
      <div class="fp-title">{title}</div>
      <div class="fp-meta">{meta}</div>
    </div>
    <button type="button" class="fp-btn" on:click={() => onOpen(part)} title="Open this page in the Library">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
      </svg>
      Open page
    </button>
    <OverflowMenu items={overflowItems} label="More for this page" />
  </div>

  <button type="button" class="fp-body" on:click={toggle} aria-expanded={expanded}
    aria-label={expanded ? 'Show only this sitting' : 'Show the whole page'}>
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
            <rect x={shown.x0 * S} y={b.y0 * S} width={fw * S} height={(b.y1 - b.y0) * S} fill="rgba(47, 95, 216, 0.06)" />
          {/each}
        {/if}
        <g transform={turn}>
        {#each v.theirs as it}
          <path d={strokeToPathD(it.stroke, ORIGIN)} stroke={CONTEXT} stroke-width={DEFAULT_STROKE_WIDTH} fill="none" stroke-linecap="round" stroke-linejoin="round" />
        {/each}
        {#each v.ours as it}
          {#if it.stroke.sketch}
            {#each strokeToWidthRuns(it.stroke, ORIGIN, $sketchProfile) as run}
              <path d={run.d} stroke={INK} stroke-width={run.width} fill="none" stroke-linecap="round" stroke-linejoin="round" />
            {/each}
          {:else}
            <path d={strokeToPathD(it.stroke, ORIGIN)} stroke={INK} stroke-width={DEFAULT_STROKE_WIDTH} fill="none" stroke-linecap="round" stroke-linejoin="round" />
          {/if}
        {/each}
        </g>
      </svg>
    {/each}
    {#if greyNote}
      <span class="fp-legend"><i></i>{greyNote}</span>
    {/if}
    {#if scopeNote}
      <span class="fp-legend scope">{scopeNote}</span>
    {/if}
  </button>
</div>

<style>
  .fp.divided { border-top: 1px solid #e6e6ea; }

  .fp-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    border-bottom: 1px solid #efeff2;
  }

  .fp-loc {
    width: 26px;
    height: 37px;
    flex-shrink: 0;
  }

  .fp-id {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .fp-title,
  .fp-meta {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .fp-title {
    font-size: 13.5px;
    font-weight: 600;
    color: #2b2b33;
  }

  .fp-meta {
    font-size: 12px;
    color: #62626e;
    font-variant-numeric: tabular-nums;
  }

  .fp-btn {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
    height: 30px;
    padding: 0 9px;
    border: 1px solid #dcdce2;
    border-radius: 6px;
    background: #fff;
    color: #45454f;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s;
  }

  .fp-btn:hover {
    background: #f2f2f4;
    border-color: #c8c8d0;
  }

  .fp-body {
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    border: none;
    background: #fdfdfb;
    cursor: zoom-in;
  }

  .fp-body[aria-expanded='true'] {
    cursor: zoom-out;
  }

  .fp-body:focus-visible {
    outline: 2px solid #2f5fd8;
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
    border-top: 1.5px dashed #d2d2da;
  }

  .fp-legend {
    position: absolute;
    top: 8px;
    right: 10px;
    display: flex;
    align-items: center;
    gap: 6px;
    background: rgba(255, 255, 255, 0.92);
    border: 1px solid #e4e4ea;
    border-radius: 10px;
    padding: 2px 8px;
    font-size: 11px;
    color: #62626e;
    pointer-events: none;
  }

  .fp-legend.scope { top: auto; bottom: 8px; color: #8a5a00; border-color: #f0dca6; }
  .fp-legend i {
    width: 14px;
    height: 3px;
    border-radius: 2px;
    background: #c3c7d4;
  }
</style>
