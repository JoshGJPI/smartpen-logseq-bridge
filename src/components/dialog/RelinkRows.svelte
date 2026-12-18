<!--
  RelinkRows.svelte — the Relink dialog's table (v3.21.0, spec B.4): stored text
  on the left (kept), MyScript's reading beside it in grey, a match column.

    matched   ✓ and the similarity; MyScript's differing words in amber, each
              with Use (decision 2: nothing changes unless clicked). Link / Don't link
              on hover (v4.0.0, V4-28: a wrong match can be refused; RelinkMatchCell)
    confirm   Link / Don't link (word fixes as for matched, while linked); "moved" when the
              reading is elsewhere on the page (stored out of place; linking keeps its place)
    no ink    the stored line is kept, with no ink ("not in this selection" on a
              selection pass over a page already linked: it keeps its ink)
    leftover  ink MyScript read that no stored line matches, one segmented control
              (v4.0.0, RelinkLeftoverChoice): Later (default, saved unlinked) · + New
              line · Add to #N ▾ (the suggestion, or any stored line from a searchable
              list with the suggestion first, RelinkAddTo) · Not text · Sketch (every
              row marked so becomes one sketch line, in the same write). A line given
              ink takes it beside its own (a no-ink line becomes linked), its text
              kept; its reading then shows the leftover's words too, each fix offered
              with Use.
  A stored line merged by hand from several written rows takes several MyScript
  lines; its reading shows them joined, a ⏎ where the next one starts.

  v3.30.0: a new line's row edits it (RelinkNewLine: text, indent, merge into
  the new line above), shown at the indent the save will give it (`newPlaces`).

  `decisions` is lib/relink.js defaultDecisions()' shape, replaced on each change
  (bind:decisions). The rows shown are reviewRows(model, decisions). Pure presentation; the dialog saves. Hovering a row (or
  focusing inside it) calls `onHover(row)`, and `onHover(null)` on leaving, so
  the dialog can light that row's ink (v3.27.0).
-->
<script>
  import RelinkNewLine from './RelinkNewLine.svelte';
  import RelinkMatchCell from './RelinkMatchCell.svelte';
  import RelinkLeftoverChoice from './RelinkLeftoverChoice.svelte';
  import { addedGroups, applyWordFixes, reviewRows, rowOwnLinked } from '$lib/relink.js';
  import { stripTaskMarker } from '$lib/task-markers.js';

  /** classifyRelink() result */
  export let model;
  export let decisions;
  export let disabled = false;
  /** What a stored line with no MyScript partner reads as */
  export let noinkLabel = 'no ink';
  /** (row | null) => void: the row under the pointer, for the dialog's ink preview */
  export let onHover = () => {};
  /** The row lit in the preview (its key), for the row's own highlight */
  export let hot = null;
  /** lib/relink-plan.js newLinePreview(): first MyScript index of a new line → { indentLevel, max } */
  export let newPlaces = new Map();

  const rowKey = (r) => r.lineId || `ms${r.ms}`;

  // Its own reading counts (matched or confirm, unless Don't link), or it was given leftover ink.
  const linked = (r) => rowOwnLinked(r, decisions) || !!r.added;

  function toggleFix(r, k) {
    const taken = new Set(decisions.fixes[r.lineId] || []);
    if (taken.has(k)) taken.delete(k);
    else taken.add(k);
    decisions.fixes[r.lineId] = [...taken].sort((a, b) => a - b);
    decisions = decisions;
  }


  /**
   * MyScript's reading: a task box it read in front (grey, not one of the line's
   * words), then its words, each marked when it is a fix (wordFixes indexes the
   * words after the box) and whether taken.
   */
  function readingParts(r, fixesTaken) {
    const raw = r.reading.trim();
    const body = stripTaskMarker(raw);
    const at = body ? raw.lastIndexOf(body) : raw.length;
    const byMs = new Map(r.fixes.map((f, k) => [f.msAt, k]));
    return {
      box: raw.slice(0, Math.max(0, at)).trim(),
      words: body.split(/\s+/).filter(Boolean).map((w, i) => {
        const k = byMs.has(i) ? byMs.get(i) : null;
        return { w, k, taken: k !== null && fixesTaken.includes(k), br: r.breaks.includes(i) };
      })
    };
  }

  $: rows = reviewRows(model, decisions);
  // New lines (v3.30.0): the group each Add-as-new-line row belongs to.
  $: groupOf = new Map(addedGroups(model, decisions).flatMap((g) => g.ms.map((ms) => [ms, g])));
  $: fixesFor = (r) => decisions.fixes[r.lineId] || [];
</script>

<table class="rr">
  <thead>
    <tr><th class="n">#</th><th>Stored text (kept)</th><th>MyScript read</th><th class="m">Match</th></tr>
  </thead>
  <tbody>
    {#each rows as r (rowKey(r))}
      <tr class={r.type} class:off={(r.type === 'confirm' || r.type === 'matched') && !linked(r)} class:hot={hot === rowKey(r)}
        on:mouseenter={() => onHover(r)} on:mouseleave={() => onHover(null)} on:focusin={() => onHover(r)}>
        <td class="n">{r.n ?? ''}</td>
        <td class="stored" style="padding-left: {8 + r.indentLevel * 14}px">
          {#if r.type === 'leftover' && groupOf.has(r.ms)}
            <RelinkNewLine {model} bind:decisions row={r} group={groupOf.get(r.ms)} place={newPlaces.get(groupOf.get(r.ms).head)} {disabled} />
          {:else if r.type === 'leftover'}
            <span class="none">ink left over</span>{#if r.addedTo}<span class="to"> → added to #{r.addedTo}</span>{/if}
          {:else}
            {#if r.task}<span class="task" class:closed={r.task === 'DONE' || r.task === 'CANCELLED'}>{r.task}</span>{/if}
            {linked(r) && fixesFor(r).length ? applyWordFixes(r.text, fixesFor(r).map((k) => r.fixes[k])) : r.text}
          {/if}
        </td>
        <td class="reading">
          {#if r.reading}
            {@const parts = readingParts(r, fixesFor(r))}
            {#if parts.box}<span class="box">{parts.box}</span>{' '}{/if}
            {#each parts.words as p}
              {#if p.br}<span class="br" title="The next line MyScript read: this stored line covers both">⏎</span>{' '}{/if}
              {#if p.k !== null && linked(r)}
                <span class="fix" class:taken={p.taken}>{p.w}</span><button class="use" {disabled}
                  title={p.taken ? 'Keep the stored word' : `Use “${r.fixes[p.k].to}” instead of “${r.fixes[p.k].from}”`}
                  on:click={() => toggleFix(r, p.k)}>{p.taken ? 'Undo' : 'Use'}</button>{' '}
              {:else}
                {p.w}{' '}
              {/if}
            {/each}
          {:else}
            <span class="none">—</span>
          {/if}
        </td>
        <td class="m">
          {#if r.type === 'leftover'}
            <RelinkLeftoverChoice {model} bind:decisions row={r} {disabled} />
          {:else}
            <RelinkMatchCell {model} bind:decisions row={r} {disabled} {noinkLabel} />
          {/if}
        </td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  .rr { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
  th { text-align: left; font-weight: 500; color: var(--text-secondary); padding: 4px 8px; border-bottom: 1px solid var(--border); position: sticky; top: 0; background: var(--bg-primary); }
  td { padding: 5px 8px; border-top: 1px solid var(--border); vertical-align: baseline; }
  .n { width: 28px; color: var(--text-secondary); font-variant-numeric: tabular-nums; text-align: right; }
  .m { width: 250px; }
  .stored { color: var(--text-primary); }
  .reading { color: var(--text-secondary); }
  tr.noink .stored, tr.off .stored { color: var(--text-secondary); }
  tr.leftover { background: color-mix(in srgb, var(--attention) 4%, transparent); }
  tr.hot { background: var(--selected-bg); }
  .none { color: var(--text-secondary); font-style: italic; }
  .to { color: var(--success); font-size: 0.78rem; }
  .task {
    font-size: 12px; font-weight: 600; padding: 0 4px; margin-right: 6px; border-radius: var(--radius);
    background: var(--bg-secondary); color: var(--warning);
  }
  .task.closed { color: var(--success); }
  .box { opacity: 0.7; }
  .br { color: var(--text-secondary); }
  .fix { color: var(--warning); font-weight: 600; }
  .fix.taken { text-decoration: underline; }
  .use {
    margin-left: 3px; padding: 0 5px; font-size: 12px; line-height: 1.4; border-radius: var(--radius); cursor: pointer;
    border: 1px solid var(--warning); background: transparent; color: var(--warning);
  }
  tr.leftover:has(.nl) { background: color-mix(in srgb, var(--success) 5%, transparent); }
  .use:disabled { opacity: 0.5; cursor: default; }
</style>
