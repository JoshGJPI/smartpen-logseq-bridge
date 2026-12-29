<!--
  SheetList.svelte: every sheet in the data folder, the last changed first. A file that can't be read, or that a newer
  version wrote, is shown saying so and is never opened or written.
-->
<script>
  import { sheetList, sheetListError, openSheetId, loadSheetList, flushSheets } from '$stores/sheets.js';
  import { createSheet, duplicateSheet, renameSheetFile, deleteSheet, nextSheetName } from '$stores/sheet-actions.js';
  import { dataRoot, dataFolderReady } from '$stores/settings.js';
  import { sheetDims, sizeLabel, isSheetSize } from '$lib/sheets/sizes.js';
  import { plural } from '$lib/plural.js';
  import PageThumb from '../viewer/PageThumb.svelte';
  import OverflowMenu from '../viewer/OverflowMenu.svelte';
  import SolidButton from '../ui/SolidButton.svelte';
  import SheetDialog from './SheetDialog.svelte';

  /** null | { sheet: null (new) | a list row } */
  let dialog = null;

  // The open sheet's last change may still be on its way to the disk.
  async function refresh() {
    await flushSheets();
    await loadSheetList();
  }
  $: if ($dataFolderReady && $dataRoot) refresh();

  const PROBLEM = { corrupt: 'This file can’t be read. It is left as it is.', newer: 'Made by a newer version of the app.' };
  const day = (ms) => new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const factsOf = (s) => [isSheetSize(s.size) ? `${sizeLabel(s.size)}${s.landscape ? ', landscape' : ''}` : null, `${s.items} ${plural(s.items, 'item')}`, s.frozen && 'Frozen']
    .filter(Boolean).join(' · ');
  function paper(s) {
    const { w, h } = sheetDims(s);
    const k = 150 / Math.max(w, h);
    return { w: Math.round(w * k), h: Math.round(h * k) };
  }
  const menuOf = (s) => [
    ...(s.state === 'ok' ? [
      { label: 'Rename…', onSelect: () => { dialog = { sheet: s }; }, disabled: s.frozen, title: s.frozen ? 'Unfreeze it first' : undefined },
      { label: 'Duplicate', onSelect: () => duplicateSheet(s.id) }
    ] : []),
    { label: 'Delete…', onSelect: () => deleteSheet(s.id, s.name || `${s.id}.json`) }
  ];

  async function submit({ name, size, landscape }) {
    const row = dialog.sheet;
    if (row) await renameSheetFile(row.id, name);
    else if (!(await createSheet({ name, size, landscape }))) return;
    dialog = null;
  }
</script>

<div class="list">
  <div class="head">
    <h2>Sheets</h2>
    <SolidButton disabled={!$dataFolderReady} on:click={() => { dialog = { sheet: null }; }}>New sheet…</SolidButton>
  </div>

  {#if !$dataFolderReady}
    <p class="note">Sheets are kept in the data folder. Pick one in Settings first.</p>
  {:else if $sheetListError}
    <p class="note bad" role="alert">The sheets can’t be listed: {$sheetListError}</p>
  {:else if $sheetList && !$sheetList.length}
    <p class="note">Lay out notebook pages on paper from 8 × 10 up to 36 × 48 inches, and save a true-size PDF.
      A sheet follows its pages, so ink you add to a page later shows on it too.</p>
  {/if}

  {#if $dataFolderReady && $sheetList}
    <ul>
      {#each $sheetList as s (s.id)}
        <li>
          {#if s.state === 'ok'}
            {@const p = paper(s)}
            <button type="button" class="card" on:click={() => openSheetId.set(s.id)}>
              <span class="desk"><span class="paper" style:width="{p.w}px" style:height="{p.h}px">
                {#if s.first}<PageThumb book={s.first.book} pageId={s.first.page} lineId={s.first.line ?? null} height="{p.h}px" />{/if}
              </span></span>
              <b>{s.name || 'Untitled sheet'}</b>
              <small>{factsOf(s)}</small>
              <small>Changed {day(s.updated)}</small>
            </button>
          {:else}
            <div class="card">
              <span class="desk"></span>
              <b>{s.name || `${s.id}.json`}</b>
              <small class="bad">{PROBLEM[s.state]}</small>
            </div>
          {/if}
          <div class="menu"><OverflowMenu quiet items={menuOf(s)} label="More for {s.name || s.id}" /></div>
        </li>
      {/each}
    </ul>
  {/if}
</div>

{#if dialog}
  <SheetDialog rename={!!dialog.sheet} name={dialog.sheet ? dialog.sheet.name : nextSheetName()} onSubmit={submit} onClose={() => { dialog = null; }} />
{/if}

<style>
  .list { flex: 1; min-height: 0; overflow: auto; padding: 20px 32px 40px; }
  .head { display: flex; align-items: center; gap: 24px; margin-bottom: 18px; }
  h2 { margin: 0; font-size: 22px; }
  .note { max-width: 560px; margin: 0 0 18px; font-size: 14.5px; line-height: 1.55; color: var(--text-soft); }
  .bad { color: var(--error); }
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 22px; margin: 0; padding: 0; list-style: none; }
  li { position: relative; min-width: 0; }
  .card { display: block; width: 100%; padding: 0; border: none; background: none; color: var(--text); text-align: left; }
  button.card { cursor: pointer; }
  .desk { display: flex; align-items: center; justify-content: center; height: 182px; margin-bottom: 8px; background: var(--desk); }
  button.card:hover .desk { outline: 2px solid var(--link); }
  .paper { display: block; overflow: hidden; background: var(--paper); box-shadow: var(--shadow-page); }
  b { display: block; padding-right: 34px; font-size: 15px; line-height: 1.35; overflow-wrap: anywhere; }
  small { display: block; font-size: 13px; line-height: 1.45; color: var(--text-soft); }
  small.bad { color: var(--error); }
  .menu { position: absolute; top: 186px; right: 0; }
</style>
