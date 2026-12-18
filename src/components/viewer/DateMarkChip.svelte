<!--
  DateMarkChip.svelte — the HTML half of the reader's date marks (v4.4.0,
  docs/DATE-REFS-SPEC.md 3.1–3.2), beside DateMarkLayer in ReaderInk:

    - the hovered or focused mark's day in a chip above it ("Thu Nov 5 ·
      written Wed Nov 4", "?" for a guess, "in this line" when the phrase's own
      ink wasn't found). Placed from the mark's screen box every frame while one
      is hot, so it follows zoom, pan and rotation, and stays upright;
    - "N dates not marked": the page's dates that can't be put on the ink (its
      lines aren't linked to their ink, or a line has too little linked ink),
      listed with their days; a row opens its day on the Timeline.
-->
<script>
  import { onDestroy } from 'svelte';
  import { markTone, markChipText } from '$lib/viewer/date-ink.js';
  import { openDateMarkDay } from '$stores/date-marks.js';
  import { plural } from '$lib/plural.js';

  /** pageDateMarks() of the page. */
  export let marks = [];
  /** DateMarkLayer's `hot`: `{ mark, el }`, or null. */
  export let hot = null;
  /** The page's lines can be linked to their ink (isTrustworthyTranscript). */
  export let trusted = false;

  let pos = null;
  let frame = 0;
  let listOpen = false;

  $: chip = hot ? markChipText(hot.mark) : null;
  $: follow(hot);
  $: unplaced = (marks || []).filter((m) => !m.ink);
  $: if (!unplaced.length) listOpen = false;

  function follow(h) {
    cancelAnimationFrame(frame);
    if (!h) { pos = null; return; }
    const step = () => {
      const r = h.el && h.el.getBoundingClientRect ? h.el.getBoundingClientRect() : null;
      pos = r && (r.width || r.height) ? { left: r.left + r.width / 2, top: r.top } : null;
      frame = requestAnimationFrame(step);
    };
    step();
  }
  onDestroy(() => cancelAnimationFrame(frame));

  function row(m) {
    const t = markChipText(m);
    return { day: t.day, written: t.written };
  }
  function onKey(e) {
    if (e.key === 'Escape' && listOpen) { e.preventDefault(); listOpen = false; }
  }
</script>

{#if chip && pos}
  <div class="dmc {markTone(hot.mark)}" style="left: {pos.left}px; top: {pos.top}px;" role="tooltip">
    <b>{chip.day}</b>{#if chip.written}<span>{chip.written}</span>{/if}{#if chip.where}<span>{chip.where}</span>{/if}
  </div>
{/if}

{#if unplaced.length}
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="dml" on:keydown={onKey}>
    <button type="button" class="dml-btn" aria-expanded={listOpen} on:click={() => (listOpen = !listOpen)}
      title={trusted ? 'Dates whose ink could not be found on this page' : "This page's lines aren't linked to their ink, so its dates can't be marked on it"}>
      {unplaced.length} {plural(unplaced.length, 'date')} not marked {listOpen ? '▴' : '▾'}
    </button>
    {#if listOpen}
      <ul class="dml-list">
        {#each unplaced as m (`${m.lineIndex}:${m.start}`)}
          {@const r = row(m)}
          <li>
            <button type="button" class="dml-row {markTone(m)}" disabled={!m.from} on:click={() => openDateMarkDay(m.from)}
              title={m.from ? 'Open this day on the Timeline' : "The day this line was written isn't known"}>
              <span class="dml-phrase">“{m.phrase}”</span>
              <span class="dml-day">{r.day}</span>
              {#if r.written}<span class="dml-written">{r.written}</span>{/if}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{/if}

<style>
  .dmc {
    position: fixed; z-index: 40; transform: translate(-50%, calc(-100% - 6px)); pointer-events: none;
    display: flex; gap: 6px; align-items: baseline; white-space: nowrap;
    padding: 2px 8px; border-radius: var(--radius); background: var(--date); color: var(--paper); font-size: 12px; line-height: 16px;
    box-shadow: none;
  }
  .dmc.back, .dmc.guess { background: var(--attention); }
  .dmc.unknown { background: var(--text-soft); }
  .dmc b { font-weight: 600; }
  .dmc span { opacity: 0.85; }
  .dml { position: absolute; left: 8px; bottom: 8px; z-index: 21; max-width: calc(100% - 16px); }
  .dml-btn {
    padding: 3px 9px; border: 1px solid var(--rule); border-radius: var(--radius); background: color-mix(in srgb, var(--paper) 95%, transparent);
    color: var(--text-soft); font-size: 12px; cursor: pointer;
  }
  .dml-btn:hover { border-color: var(--date); color: var(--text); }
  .dml-list {
    position: absolute; left: 0; bottom: calc(100% + 4px); min-width: 240px; max-height: 260px; overflow-y: auto;
    margin: 0; padding: 4px; list-style: none; background: var(--paper); border: 1px solid var(--rule); border-radius: var(--radius);
    box-shadow: var(--shadow-menu);
  }
  .dml-row {
    width: 100%; display: flex; gap: 8px; align-items: baseline; padding: 4px 6px; border: none; border-radius: var(--radius);
    background: none; font-size: 12px; text-align: left; cursor: pointer; color: var(--text);
  }
  .dml-row:hover:not(:disabled) { background: color-mix(in srgb, var(--date) 10%, transparent); }
  .dml-row:disabled { cursor: default; color: var(--text-soft); }
  .dml-phrase { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dml-day { font-weight: 600; color: var(--date); white-space: nowrap; }
  .dml-row.back .dml-day, .dml-row.guess .dml-day { color: var(--attention); }
  .dml-row.unknown .dml-day { color: var(--text-soft); }
  .dml-written { color: var(--text-soft); font-size: 12px; white-space: nowrap; }
</style>
