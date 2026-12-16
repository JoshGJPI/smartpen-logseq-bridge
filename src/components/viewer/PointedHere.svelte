<!--
  PointedHere.svelte — a Timeline day's "N notes pointed here" (v4.3.0, docs/DATE-REFS-SPEC.md Phase 2).

  The lines, written on other days, whose dates resolve to this day ("Roof Trusses come tomorrow",
  written Wed Nov 4, under Thu Nov 5). Collapsed to the count; open, one row per line: how long before
  it was written, the line with its date words marked, the page and the day written. Week refs list
  under "Sometime this week". A past-tense guess (D3) shows "?". A row opens the Timeline on the day it
  was written, at its page's sitting (stores/pointed-here.js openPointedSitting, v4.10.0; no ink that day under the filters = a toast, no move).

  Rows come from lib/pointed-here.js pointedHereRows over stores/date-refs.js refsByDay (every Timeline
  filter; tag filter by block, by line). Month refs are never listed (D6). Nothing here reads a page.
-->
<script>
  import { bookAliases } from '$stores';
  import { refsByDay } from '$stores/date-refs.js';
  import { pointedHereContext, openPointedSitting } from '$stores/pointed-here.js';
  import { pointedHereRows, phraseSegments } from '$lib/pointed-here.js';
  import { dayShort } from '$lib/date-refs.js';
  import { pageLabel, pageKeyLabel } from '$utils/formatting.js';

  /** The day key this list is for. */
  export let day;
  /** Open at first (v4.10.0: an empty day's header, where the list is the point). */
  export let startOpen = false;

  let open = startOpen;

  $: list = pointedHereRows($refsByDay.get(day), day, $pointedHereContext);
  $: groups = [
    { id: 'days', title: '', rows: list.days },
    { id: 'weeks', title: 'Sometime this week', rows: list.weeks }
  ].filter((g) => g.rows.length);

  const GUESS = 'A guess: the line is in the past tense, so the day is read as the one before it was written';

  function agoTitle(r) {
    const when = `Written ${dayShort(r.writtenDay)}`;
    return r.guess ? `${when}. ${GUESS}` : when;
  }
</script>

{#if list.count}
  <div class="ph">
    <button type="button" class="ph-pill" aria-expanded={open} on:click={() => (open = !open)}
      title={open ? 'Hide the notes that named this day' : 'Show the notes, written on other days, that named this day'}>
      <span class="ph-caret" class:open aria-hidden="true">▸</span>
      {list.count} {list.count === 1 ? 'note' : 'notes'} pointed here
    </button>
    {#if open}
      {#each groups as g (g.id)}
        {#if g.title}<div class="ph-group">{g.title}</div>{/if}
        <ul class="ph-rows">
          {#each g.rows as r (r.key)}
            <li>
              <button type="button" class="ph-row" on:click={() => openPointedSitting(r)}
                title="Open {pageLabel(r.book, r.pageId, $bookAliases)} on the Timeline, on the day this was written">
                <span class="ph-ago" title={agoTitle(r)}>
                  <b>{r.ago ? r.ago.n : ''}{r.guess ? ' ?' : ''}</b>{r.ago ? r.ago.side : ''}
                </span>
                <span class="ph-text">
                  {#each phraseSegments(r.text, r.phrases) as s}{#if s.hit}<mark>{s.text}</mark>{:else}{s.text}{/if}{/each}
                </span>
                <span class="ph-meta">
                  <span title={pageKeyLabel(r.book, r.pageId)}>{pageLabel(r.book, r.pageId, $bookAliases)}</span>
                  <span>{dayShort(r.writtenDay)}</span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {/each}
    {/if}
  </div>
{/if}

<style>
  .ph { margin: -4px 0 14px 84px; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }

  .ph-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 10px;
    border: none;
    border-radius: var(--radius);
    background: var(--select);
    color: var(--link);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .ph-pill:hover { background: var(--select); }
  .ph-caret { display: inline-block; font-size: 12px; transition: transform 0.12s; }
  .ph-caret.open { transform: rotate(90deg); }

  .ph-group { margin-top: 4px; font-size: 12px; font-weight: 600; color: var(--text-soft); }

  .ph-rows { list-style: none; margin: 0; padding: 0; width: 100%; display: flex; flex-direction: column; gap: 6px; }

  .ph-row {
    width: 100%;
    display: grid;
    grid-template-columns: 3.4rem minmax(0, 1fr) auto;
    gap: 12px;
    align-items: center;
    padding: 7px 10px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
    text-align: left;
    cursor: pointer;
    font: inherit;
  }
  .ph-row:hover { border-color: var(--rule); background: var(--paper); }

  .ph-ago { display: flex; flex-direction: column; align-items: center; font-size: 12px; color: var(--text-soft); font-variant-numeric: tabular-nums; }
  .ph-ago b { font-size: 14px; color: var(--text); }

  .ph-text { font-size: 13.5px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ph-text mark { background: none; color: var(--link); font-weight: 600; text-decoration: underline; text-decoration-color: var(--rule); text-underline-offset: 3px; }

  .ph-meta { display: flex; flex-direction: column; align-items: flex-end; font-size: 12px; color: var(--text-soft); white-space: nowrap; }
</style>
