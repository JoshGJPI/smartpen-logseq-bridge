<!-- SheetAddWords.svelte: the left panel's Add → Text: typed words, and the fields of a title block one makes oneself. -->
<script>
  import { sheet } from '$stores/sheets.js';
  import { addWordsToSheet } from '$stores/sheet-actions.js';
  import { loadLetters, openLetters, newWordsLettering } from '$stores/letters.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import { WORDS_CHOICES } from '$lib/sheets/words.js';

  const [plain, ...fields] = WORDS_CHOICES;

  async function choose(id) {
    if (id === 'arial' || (await loadLetters()).set) newWordsLettering.set(id);
    else openLetters(() => newWordsLettering.set('hand'));
  }
</script>

<div class="scroll">
  <Segmented label="Lettering of new words" value={$newWordsLettering} onChange={choose}
    items={[{ id: 'arial', label: 'Arial' }, { id: 'hand', label: 'My handwriting', title: 'New words are written with your own letters' }]} />
  <div class="mine"><TextButton tone="link" title="Make them from a page, or leave copies out" on:click={() => openLetters()}>My letters…</TextButton></div>
  <button type="button" disabled={!$sheet} on:click={() => addWordsToSheet(plain)}>{plain.label}</button>
  <h4>Fields for a title block</h4>
  <p>Put them where the words should go. On another sheet, choose this one under Template → My title block, and type each field there.</p>
  {#each fields as f (f.id)}
    <button type="button" disabled={!$sheet} on:click={() => addWordsToSheet(f)}>{f.label}</button>
  {/each}
</div>

<style>
  .scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 2px; }
  h4 { margin: 18px 0 4px; font-size: 14px; }
  p { margin: 0 0 10px; font-size: 13.5px; line-height: 1.5; color: var(--text-soft); }
  .mine { margin: 2px 0 8px -6px; }
  .scroll > button { display: block; width: 100%; margin-bottom: 6px; padding: 7px 10px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper); color: var(--text); font-size: 14px; text-align: left; cursor: pointer; }
  .scroll > button:hover:not(:disabled) { border-color: var(--link); outline: 1px solid var(--link); }
</style>
