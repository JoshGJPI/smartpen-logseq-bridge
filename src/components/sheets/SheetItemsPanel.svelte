<!--
  SheetItemsPanel.svelte: the left panel's On this sheet: every item, the top of the stack first, with what shows of it.
  A row selects its item (Shift or Ctrl: several) and a click on the sheet lights its row. An item whose page is gone is listed too, saying so.
-->
<script>
  import { sheet, selectedItems, selectItem, selectItems, toggleItem, editSheet } from '$stores/sheets.js';
  import { placedItems } from '$stores/sheet-ink.js';
  import { removeFromSheet } from '$stores/sheet-actions.js';
  import { canHide, startHiding, showAllStrokes } from '$stores/sheet-hide.js';
  import { bookAliases } from '$stores/book-aliases.js';
  import { openPageInLibrary } from '$stores';
  import { canEditItem, setLocked } from '$lib/sheets/edits.js';
  import { hiddenStrokes } from '$lib/sheets/hide.js';
  import { isKnownSource, sourceText, sourceProblem } from '$lib/sheets/source.js';
  import { isWords, itemWordsSvg } from '$lib/sheets/words.js';
  import { SHEET_UNITS as U } from '$lib/sheets/layout.js';
  import { itemThumb } from '$lib/sheets/thumb.js';
  import { pageLabel } from '../../utils/formatting.js';
  import TextButton from '../ui/TextButton.svelte';
  import Icon from '../ui/Icon.svelte';

  $: rows = [...$placedItems].reverse().map((p) => {
    const { item, ink } = p;
    const from = sourceText(item.source, pageLabel(item.source.book, item.source.page, $bookAliases));
    // A frozen sheet's page may have moved since.
    const now = $sheet.frozen?.items?.find((i) => i.id === item.id) || item;
    return {
      id: item.id, item, page: isKnownSource(now.source) && !p.gone ? now.source : null, from, name: item.title || from, words: isWords(item), svg: isWords(item) ? wordsThumb(p) : itemThumb(ink, item), problem: sourceProblem(p, item.source),
      waiting: p.state === 'loading', hidden: ink ? hiddenStrokes(ink, item).length : 0, canHide: canHide($sheet, p)
    };
  });

  const wordsThumb = ({ item, ink, box: b }) =>
    `<svg viewBox="0 0 ${b.w * U} ${b.h * U}" width="76" height="56">${itemWordsSvg(item, ink, { x: 0, y: 0 }, $sheet)}</svg>`;

  let anchor = null; // the last row clicked without Shift, where a run of rows starts
  /** As in any list: Ctrl one more or one less, Shift all from the last one clicked. */
  function pick(e, id) {
    const at = rows.findIndex((r) => r.id === anchor);
    if (e.shiftKey && at >= 0) {
      const to = rows.findIndex((r) => r.id === id);
      selectItems(rows.slice(Math.min(at, to), Math.max(at, to) + 1).map((r) => r.id));
      return;
    }
    anchor = id;
    if (e.ctrlKey || e.metaKey) toggleItem(id);
    else selectItem(id);
  }

  /** Bring the row of an item picked on the sheet into view. */
  function reveal(node, on) {
    const show = (is) => { if (is) node.scrollIntoView({ block: 'nearest' }); };
    show(on);
    return { update: show };
  }
</script>

{#if $sheet && !rows.length}
  <p class="note">Nothing on this sheet yet. Pick a page or a sketch under Add.</p>
{/if}
<ul>
  {#each rows as r (r.id)}
    {@const picked = $selectedItems.has(r.id)}
    <li class:picked use:reveal={picked}>
      <span class="thumb" aria-hidden="true">{@html r.svg}</span>
      <!-- The press area is the whole row (.row::after); the actions lie over it. -->
      <button type="button" class="row" aria-pressed={picked} on:click={(e) => pick(e, r.id)}>
        <span class="words">
          <b>{r.name}</b>
          {#if r.item.title}<small>{r.from}</small>{/if}
          {#if r.problem}<small class:bad={!r.waiting}>{r.problem}</small>{/if}
        </span>
      </button>
      {#if r.hidden}
        <p class="hidden">{r.hidden.toLocaleString()} hidden
          <TextButton tone="link" disabled={!canEditItem($sheet, r.item)} title="Bring every hidden stroke back" on:click={() => showAllStrokes(r.id)}>Show all</TextButton></p>
      {/if}
      <div class="acts">
        {#if !r.words}
          <TextButton tone="soft" disabled={!r.canHide} title={r.item.locked ? 'Unlock it first' : 'Leave strokes out on this sheet. The page is not touched'}
            on:click={() => startHiding(r.id)}>Hide strokes…</TextButton>
        {/if}
        <TextButton tone="soft" disabled={!!$sheet.frozen} title={r.item.locked ? 'Let it be changed again' : 'Keep it from being moved, changed or removed'}
          on:click={() => editSheet((s) => setLocked(s, r.id, !r.item.locked))}><Icon name={r.item.locked ? 'lock' : 'unlock'} size={16} />{r.item.locked ? 'Unlock' : 'Lock'}</TextButton>
        <TextButton tone="soft" disabled={!canEditItem($sheet, r.item)} title={r.item.locked ? 'Unlock it first' : r.words ? 'Take it off this sheet' : 'Take it off this sheet. The page is not touched'}
          on:click={() => removeFromSheet(r.id)}>Remove</TextButton>
        {#if r.page}
          <TextButton tone="soft" title="Open {pageLabel(r.page.book, r.page.page, $bookAliases)} in the Library" on:click={() => openPageInLibrary(r.page.book, r.page.page)}>Open page</TextButton>
        {/if}
      </div>
    </li>
  {/each}
</ul>

<style>
  .note { margin: 6px 0; line-height: 1.5; color: var(--text-soft); }
  ul { flex: 1; min-height: 0; overflow-y: auto; margin: 0; padding: 0; list-style: none; }
  li { position: relative; padding: 10px 6px 6px 104px; min-height: 86px; border-bottom: 1px solid var(--rule-soft); }
  li.picked { background: var(--select); box-shadow: inset 3px 0 0 var(--cover); }
  .row { display: block; width: 100%; padding: 0; border: none; background: none; color: var(--text); font-size: 13.5px; text-align: left; cursor: pointer; }
  .row::after { content: ''; position: absolute; inset: 0; }
  .row:focus-visible { outline: none; }
  .row:focus-visible::after { outline: 2px solid var(--link); outline-offset: -2px; }
  .row:hover b { text-decoration: underline; }
  .thumb { position: absolute; top: 10px; left: 10px; display: flex; align-items: center; justify-content: center; width: 84px; height: 64px; overflow: hidden; border: 1px solid var(--rule); background: var(--paper); }
  .thumb :global(svg) { max-width: 100%; max-height: 100%; }
  .words { min-width: 0; line-height: 1.4; }
  b { display: block; font-weight: 600; overflow-wrap: anywhere; }
  small { display: block; font-size: 13px; color: var(--text-soft); }
  .bad { color: var(--attention); }
  .hidden, .acts { position: relative; z-index: 1; width: fit-content; }
  .hidden { margin: 0; font-size: 13px; color: var(--text-soft); }
  .acts { display: flex; flex-wrap: wrap; gap: 0 4px; margin-left: -6px; }
</style>
