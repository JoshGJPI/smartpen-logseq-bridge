<!--
  PlannerDay.svelte: one day's column of a planner's week page, in the Timeline's side column (PointedHerePanel).

  Only that day's box: the ink in it over a drawn version of the printed column (hour lines, hours, All Day, Memo), cut
  below the last Memo ink. Drawn rather than Neo's page image, which Neo doesn't publish for every year; the lines are
  lib/planner.js dayPaper. The page is read when the day comes near the view and let go when it leaves; the box keeps
  its height meanwhile. A click opens the page in the Library.
  A page with no file yet (`column.rev` null) is the blank hours only, with nothing to open.
-->
<script>
  import SittingInk from './SittingInk.svelte';
  import { bookAliases } from '$stores';
  import { openPageInLibrary } from '$stores/viewer.js';
  import { planners } from '$stores/planners.js';
  import { inkWeightPrefs } from '$stores/ink-weight.js';
  import { getPage } from '$lib/storage/local-store.js';
  import { plannerDay, dayInk, dayPaper } from '$lib/planner.js';
  import { NCODE_SCALE as S } from '$lib/viewer/page-svg.js';
  import { dayShort } from '$lib/date-refs.js';
  import { debug } from '$lib/debug.js';
  import { pageLabel } from '$utils/formatting.js';

  export let day;
  /** `{ book, pageId, rev }` from stores/planner-days.js. */
  export let column;
  export let active = false;

  let strokes = [];
  let shownFor = ''; // what `strokes` were read for
  let failed = false;
  let token = 0;

  $: box = plannerDay($planners[column.book], day)?.box || null;
  $: want = active && box && column.rev ? `${column.book}/${column.pageId}@${column.rev}:${box.x0},${box.y0}` : '';
  $: read(want);

  async function read(key) {
    if (key === shownFor) return;
    shownFor = key;
    const my = ++token;
    if (!key) { strokes = []; return; }
    const at = box;
    try {
      const doc = await getPage(column.book, column.pageId);
      if (my !== token) return;
      strokes = dayInk(doc?.strokes, at);
      failed = false;
    } catch (err) {
      if (my !== token) return;
      debug('[planner] could not read', key, err);
      strokes = [];
      failed = true;
    }
  }

  // The height last drawn, so a day scrolled away and back doesn't jump.
  let paper = null;
  $: if (box && (strokes.length || !paper)) paper = dayPaper(box, strokes);
  $: b = paper && paper.bounds;
  $: px = (x) => (x - b.minX) * S;
  $: py = (y) => (y - b.minY) * S;
  $: name = pageLabel(column.book, column.pageId, $bookAliases);
  $: hint = column.rev ? `Open ${name} in the Library` : `Nothing written on ${name} yet`;
</script>

{#if box && b}
  <section class="pd">
    <h3>Planner</h3>
    <button type="button" disabled={!column.rev} on:click={() => openPageInLibrary(column.book, column.pageId)}
      title={hint} aria-label="Planner for {dayShort(day)}. {hint}">
      <svg viewBox="0 0 {(b.maxX - b.minX) * S} {(b.maxY - b.minY) * S}" aria-hidden="true">
        {#each paper.rules as y}<line class="rule" x1={px(box.x0)} x2={px(box.x1)} y1={py(y)} y2={py(y)} />{/each}
        {#each [box.x0, box.x1] as x}<line class="rule" x1={px(x)} x2={px(x)} y1={py(box.y0)} y2={py(paper.end)} />{/each}
        {#each paper.labels as l}<text x={px(box.x0 + 0.9)} y={py(l.y)} dominant-baseline="central">{l.text}</text>{/each}
        <SittingInk sitting={{ strokes }} viewBounds={b} weight={$inkWeightPrefs.scale} />
      </svg>
    </button>
    {#if failed}<p>This page couldn't be read.</p>{/if}
  </section>
{/if}

<style>
  h3 { margin: 14px 0 6px; font-family: var(--font-head); font-size: 17px; font-weight: 600; line-height: 26px; color: var(--text); }
  .pd:first-child h3 { margin-top: 0; }
  button { display: block; width: 100%; padding: 0; border: none; background: var(--paper); cursor: pointer; }
  button:disabled { cursor: default; }
  button:hover:enabled { outline: 1px solid var(--link); }
  svg { display: block; width: 100%; height: auto; }
  .rule { stroke: var(--rule); stroke-width: 1; vector-effect: non-scaling-stroke; }
  text { font-family: var(--font-body); font-size: 2.1px; fill: var(--text-soft); }
  p { margin: 4px 0 0; font-size: 12.5px; color: var(--text-soft); }
</style>
