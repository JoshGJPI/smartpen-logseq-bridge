<!--
  SheetAddPanel.svelte: the left panel's Add: a notebook's pages, or its marked sketches (from the scan records, so no page is
  read); a click puts one on the open sheet, a drag where it is let go. One can be on it more than once. Text (SheetAddWords) adds typed words.
-->
<script>
  import { pagesByBook, bookIds } from '$stores';
  import { bookAliases } from '$stores/book-aliases.js';
  import { sheet, sheetAddBook } from '$stores/sheets.js';
  import { addToSheet } from '$stores/sheet-actions.js';
  import { startCarry } from '$stores/sheet-move.js';
  import { sourceKey } from '$lib/sheets/source.js';
  import { SKETCH_DEFAULT_LABEL } from '$lib/line-kinds.js';
  import { notebookName, pageLabel } from '../../utils/formatting.js';
  import PageThumb from '../viewer/PageThumb.svelte';
  import SheetAddWords from './SheetAddWords.svelte';
  import Segmented from '../ui/Segmented.svelte';

  $: lastBook = $sheet?.items.filter(sourceKey).at(-1)?.source.book;
  $: book = [$sheetAddBook, lastBook, $bookIds[0]].find((b) => b != null && $pagesByBook[b]) ?? null;
  $: pages = (book ? $pagesByBook[book] : []).map((p) => ({
    id: p.pageId, line: null, name: `P${p.pageId}`, title: '', full: pageLabel(p.book, p.pageId, $bookAliases),
    source: { kind: 'page', book: String(p.book), page: String(p.pageId) }
  }));
  $: sketches = (book ? $pagesByBook[book] : []).flatMap((p) => (p.sketches || []).map((s) => ({
    id: `${p.pageId}#${s.id}`, line: s.id, name: `${s.label} · P${p.pageId}`, title: s.label === SKETCH_DEFAULT_LABEL ? '' : s.label,
    full: `the sketch “${s.label}” of ${pageLabel(p.book, p.pageId, $bookAliases)}`,
    source: { kind: 'sketch', book: String(p.book), page: String(p.pageId), line: s.id }
  })));
  let show = 'pages';
  $: used = countUses($sheet);

  /** Pressed on a page: `{ p, x, y, carried }`. SheetStage follows the pointer once it is a drag. */
  let press = null;
  function onMove(e) {
    if (press && !press.carried && !(e.buttons & 1)) press = null; // let go beside it
    if (!press || press.carried || Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
    press.carried = true;
    const { source, title, name } = press.p;
    startCarry({ source, title, name, x: e.clientX, y: e.clientY });
  }
  function onClick(p) {
    const dragged = press?.carried; // let go where it began
    press = null;
    if (!dragged) addToSheet(p.source, { title: p.title });
  }

  function countUses(s) {
    const n = {};
    for (const { source } of s?.items || []) n[useKey(source)] = (n[useKey(source)] || 0) + 1;
    return n;
  }
  const useKey = ({ kind, book: b, page, line }) => [kind, b, page, line].join('/');
</script>

<svelte:window on:pointermove={onMove} />

{#if $sheet?.frozen}
  <p class="note">This sheet is frozen. Unfreeze it to add pages.</p>
{:else}
  <div class="show"><Segmented label="Show" value={show} onChange={(v) => { show = v; }}
    items={[{ id: 'pages', label: 'Pages' }, { id: 'sketches', label: `Sketches (${sketches.length})` }, { id: 'text', label: 'Text' }]} /></div>
{/if}
{#if $sheet?.frozen}
  <!-- said above -->
{:else if show === 'text'}
  <SheetAddWords />
{:else if !book}
  <p class="note">No saved pages yet.</p>
{:else}
  <label>Notebook
    <select value={book} on:change={(e) => sheetAddBook.set(e.currentTarget.value)}>
      {#each $bookIds as b (b)}<option value={b}>{notebookName(b, $bookAliases)}</option>{/each}
    </select>
  </label>
  {#if show === 'sketches' && !sketches.length}
    <p class="note">No drawing in this notebook is marked as a sketch. Make sketch in the Editor, or Mark sketch in the Library, does that.</p>
  {/if}
  {#key `${book} ${show}`}
    <ul>
      {#each show === 'pages' ? pages : sketches as p (p.id)}
        {@const n = used[useKey(p.source)]}
        <li>
          <button type="button" disabled={!$sheet} title="Add {p.full} to the sheet: click, or drag it there"
            on:pointerdown={(e) => { press = e.button === 0 ? { p, x: e.clientX, y: e.clientY } : null; }} on:dragstart|preventDefault on:click={() => onClick(p)}>
            <PageThumb book={p.source.book} pageId={p.source.page} lineId={p.line} height="118px" />
            <span class="name"><span>{p.name}</span>{#if n}<small>{n > 1 ? `on the sheet × ${n}` : 'on the sheet'}</small>{/if}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/key}
{/if}

<style>
  .note { margin: 6px 0; line-height: 1.5; color: var(--text-soft); }
  label { flex: none; display: flex; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 13.5px; color: var(--text-soft); }
  .show { flex: none; margin: 0 0 10px; }
  select { flex: 1; min-width: 0; padding: 5px 7px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text); font: inherit; }
  ul { flex: 1; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); align-content: start; gap: 10px; margin: 0; padding: 2px; list-style: none; }
  button { display: block; width: 100%; padding: 0; border: 1px solid var(--rule); background: var(--paper); color: var(--text); font-size: 13px; cursor: pointer; }
  button:hover:not(:disabled) { border-color: var(--link); outline: 1px solid var(--link); }
  .name { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 6px; padding: 3px 7px; border-top: 1px solid var(--rule-soft); background: var(--page); font-weight: 600; }
  .name span { overflow-wrap: anywhere; text-align: left; }
  small { font-size: 12px; font-weight: 400; color: var(--text-soft); }
</style>
