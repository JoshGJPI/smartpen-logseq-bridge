<!--
  LettersDialog.svelte: one's own handwritten letters: read from a page that follows the layout, looked over, and saved for typed words on
  sheets (stores/letters.js). The page is only read. Nothing is kept until Save.
-->
<script>
  import { onMount } from 'svelte';
  import { pagesByBook, bookIds } from '$stores';
  import { bookAliases } from '$stores/book-aliases.js';
  import { confirmDiscard } from '$stores/confirm.js';
  import { letterSet, loadLetters, lettersOfPage, saveLetters } from '$stores/letters.js';
  import { withVariant, notInSet } from '$lib/sheets/letters.js';
  import { wordsSource, wordsSize, wordsSvg } from '$lib/sheets/words.js';
  import { newLook } from '$lib/sheets/edits.js';
  import { SHEET_UNITS as U } from '$lib/sheets/layout.js';
  import { notebookName, pageLabel } from '../../utils/formatting.js';
  import { plural } from '$lib/plural.js';
  import Dialog from '../dialog/Dialog.svelte';
  import SolidButton from '../ui/SolidButton.svelte';
  import PageThumb from '../viewer/PageThumb.svelte';
  import LetterGrid from './LetterGrid.svelte';

  export let onClose;
  /** () => void: saved */
  export let onSaved = () => {};

  let book = '';
  let page = '';
  let set = null; // as shown, perhaps not saved
  let builtIn = false;
  let astray = 0;
  let few = [];
  let dirty = false;
  let busy = false;
  let problem = '';

  onMount(async () => {
    const now = await loadLetters({ again: true });
    if (dirty || busy) return;
    if (now.state === 'failed') problem = now.error;
    if (!now.set) return;
    set = now.set;
    builtIn = !!now.builtIn;
    ({ book = '', page = '' } = now.set.from || {});
    if (!($pagesByBook[book] || []).some((p) => String(p.pageId) === page)) book = page = ''; // built in, from a page not in this folder
  });

  $: pages = (book && $pagesByBook[book]) || [];

  async function read() {
    busy = true;
    problem = '';
    const res = await lettersOfPage(book, page, set || $letterSet.set);
    busy = false;
    if (!res.ok) { problem = res.message; return; }
    ({ set, astray, few } = res);
    dirty = true;
  }
  function toggle(ch, at, on) {
    set = withVariant(set, ch, at, on);
    dirty = true;
  }
  async function save() {
    busy = true;
    problem = await saveLetters(set);
    busy = false;
    if (!problem) onSaved();
  }
  async function close() {
    if (!dirty || await confirmDiscard('These letters are not saved.')) onClose();
  }

  $: lists = set ? Object.values(set.letters).flat() : [];
  $: doubts = lists.filter((v) => v.doubt && !v.off).length;
  $: absent = set ? notInSet(set) : [];

  const SAMPLE = wordsSource({ text: 'Sphinx of black quartz, judge my vow 1234567890', width: 7.6, height: 0.2, lines: 1, lettering: 'hand', seed: 7 });
  const sample = wordsSize(SAMPLE);
</script>

<Dialog title="My letters" subtitle="Typed words on a sheet can be written with them" width="860px" maxHeight="90vh" {busy} {dirty} on:close={close}>
  <div class="from">
    <label>Notebook
      <select bind:value={book} disabled={busy} on:change={() => { page = ''; }}>
        <option value="" disabled>Choose one</option>
        {#each $bookIds as b (b)}<option value={b}>{notebookName(b, $bookAliases)}</option>{/each}
      </select>
    </label>
    <label>Page
      <select bind:value={page} disabled={busy || !book}>
        <option value="" disabled>Choose one</option>
        {#each pages as p (p.pageId)}<option value={String(p.pageId)}>P{p.pageId}</option>{/each}
      </select>
    </label>
    <SolidButton kind={set ? 'outline' : 'primary'} disabled={busy || !book || !page} on:click={read}>{busy ? 'Reading…' : set ? 'Read the page again' : 'Read the letters'}</SolidButton>
  </div>
  {#if problem}<p class="bad" role="alert">{problem}</p>{/if}

  {#if set}
    <svg class="sample" viewBox="0 {-0.08 * U} {sample.w * U} {(sample.h + 0.08) * U}" role="img" aria-label="A sample of the letters">{@html wordsSvg(SAMPLE, { x: 0, y: 0 }, { letters: set, ink: newLook() })}</svg>
    <p>
      {Object.keys(set.letters).length} characters, {lists.length} copies{set.from ? `, from ${pageLabel(set.from.book, set.from.page, $bookAliases)}` : ''}. Click a copy to leave it out.
      {#if doubts}{doubts} {plural(doubts, 'is', 'are')} unlike the other copies (dashed): look at {plural(doubts, 'it', 'them')}.{/if}
      {#if few.length}Fewer than three copies: {few.join(' ')}.{/if}
      {#if astray}{astray} {plural(astray, 'stroke')} on the page {plural(astray, 'was', 'were')} no letter’s and left aside, such as a heading.{/if}
    </p>
    {#if builtIn}<p>These letters are built into the app. Changes you save are kept in this data folder and used instead.</p>{/if}
    {#if absent.length}<p>Without a copy, so written in Arial: <span class="signs">{absent.join(' ')}</span></p>{/if}
    <LetterGrid {set} onToggle={toggle} />
  {:else}
    <div class="how">
      <div>
        <p>Write every letter three times on one page, in nine columns, then choose that page above. A heading over them does no harm.</p>
        <ul>
          <li>Three columns of A to Z, a row left empty, then {'{ } Ω φ'}</li>
          <li>Three columns of a to z, a row left empty, then | ^ ø</li>
          <li>Three columns of 0 to 9, then . , : - ! ? / \ ' " _ @ # & ( ) [ ] &lt; &gt;</li>
        </ul>
        <p>Keep the rows evenly spaced, on the lines of the paper. The page is only read, never changed.</p>
      </div>
      {#if book && page}<div class="thumb"><PageThumb {book} pageId={page} height="230px" /></div>{/if}
    </div>
  {/if}
  <svelte:fragment slot="footer">
    <SolidButton kind="outline" disabled={busy} on:click={close}>{dirty ? 'Cancel' : 'Close'}</SolidButton>
    <SolidButton disabled={busy || !set || !dirty} on:click={save}>Save my letters</SolidButton>
  </svelte:fragment>
</Dialog>

<style>
  .from { display: flex; align-items: flex-end; gap: 12px; margin-bottom: 14px; }
  label { display: flex; flex-direction: column; gap: 3px; color: var(--text-soft); }
  select { min-width: 110px; max-width: 300px; padding: 5px 7px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text); font: inherit; }
  .sample { display: block; width: 100%; height: 58px; margin-bottom: 12px; padding: 4px 10px; box-sizing: border-box; background: var(--paper); border: 1px solid var(--rule-soft); }
  p { margin: 0 0 12px; font-size: 13.5px; line-height: 1.5; color: var(--text-soft); }
  p.bad { color: var(--error); }
  .signs { color: var(--text); word-spacing: 4px; }
  .how { display: flex; gap: 24px; }
  .how ul { margin: 0 0 12px; padding-left: 20px; font-size: 13.5px; line-height: 1.7; }
  .thumb { flex: none; width: 180px; border: 1px solid var(--rule); }
</style>
