<!-- WordsHand.svelte: Arial or one's own handwriting for typed words, and how the handwriting is drawn (lib/sheets/hand.js). -->
<script>
  import { editSheet, endSheetMerge, sheet } from '$stores/sheets.js';
  import { letterSet, loadLetters, openLetters } from '$stores/letters.js';
  import { setWords, setInk, MIN_WEIGHT, MAX_WEIGHT } from '$lib/sheets/edits.js';
  import { missingLetters, letterProfile, newSeed } from '$lib/sheets/letters.js';
  import { isHand } from '$lib/sheets/words.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';

  /** One of stores/sheet-ink.js placedItems. */
  export let placed;
  export let off = false;

  $: ({ item, ink } = placed);
  $: hand = isHand(item.source);
  $: look = item.ink;
  $: missing = hand && ink?.letters ? missingLetters(item.source.text, ink.letters) : [];

  const set = (patch) => editSheet((s) => setWords(s, item.id, patch));
  const lines = (patch, merge = null) => editSheet((s) => setInk(s, item.id, patch, ink?.letters && letterProfile(ink.letters)), { merge });

  async function choose(lettering) {
    if (lettering === 'arial') { set({ lettering }); return; }
    const mine = item.id;
    const byHand = () => editSheet((s) => setWords(s, mine, { lettering: 'hand', seed: newSeed() }));
    if ((await loadLetters()).set) byHand();
    else openLetters(byHand);
  }
</script>

<Segmented label="Lettering" value={hand ? 'hand' : 'arial'} onChange={choose}
  items={[{ id: 'arial', label: 'Arial', disabled: off }, { id: 'hand', label: 'My handwriting', title: 'Written with your own letters', disabled: off }]} />
{#if hand}
  {#if !ink}
    <p class="hint">{$letterSet.state === 'failed' ? $letterSet.error : $letterSet.state === 'loading' ? 'Reading your letters…' : 'Your letters are not in this data folder, so these words can’t be drawn.'}</p>
  {/if}
  {#if missing.length}<p class="hint"><b>{missing.join(' ')}</b> {missing.length === 1 ? 'is' : 'are'} not among your letters, so written in Arial.</p>{/if}
  <div class="acts">
    <TextButton tone="link" disabled={off} title="Other copies of the same letters" on:click={() => set({ seed: newSeed() })}>Shuffle</TextButton>
    {#if !$sheet.frozen}<TextButton tone="link" on:click={() => openLetters()}>My letters…</TextButton>{/if}
  </div>
  <Segmented label="Line" value={look.pressure === 'all' ? 'all' : 'off'} onChange={(pressure) => lines(pressure === 'all' ? { pressure, style: 'own' } : { pressure })}
    items={[{ id: 'off', label: 'Even line', disabled: off || !ink }, { id: 'all', label: 'Thick and thin', title: 'By how hard you pressed when you wrote the letters', disabled: off || !ink }]} />
  <label class="wide weight">Line weight: {Math.round(look.weight * 100)}%
    <input type="range" min={MIN_WEIGHT * 100} max={MAX_WEIGHT * 100} step="5" value={Math.round(look.weight * 100)} disabled={off}
      on:input={(e) => lines({ weight: Number(e.currentTarget.value) / 100 }, `weight:${item.id}`)} on:change={endSheetMerge} />
  </label>
{/if}

<style>
  .acts { margin: 4px 0 6px -6px; }
  .weight { margin-top: 12px; }
  b { color: var(--text); word-spacing: 3px; }
  input { accent-color: var(--link); }
</style>
