<!-- WordsProps.svelte: typed words selected on the sheet: what they say, their place and how they are set (lib/sheets/words.js). -->
<script>
  import { sheet, editSheet, endSheetMerge } from '$stores/sheets.js';
  import { canEditItem, editItem, setLocked, setWords } from '$lib/sheets/edits.js';
  import { moveTo, isInside } from '$lib/sheets/layout.js';
  import { drawArea, hasBorder } from '$lib/sheets/sizes.js';
  import { fieldsIn } from '$lib/sheets/title-block.js';
  import { MAX_WORDS, isHand } from '$lib/sheets/words.js';
  import Segmented from '../ui/Segmented.svelte';
  import TextButton from '../ui/TextButton.svelte';
  import InchField from './InchField.svelte';
  import WordsHand from './WordsHand.svelte';

  /** One of stores/sheet-ink.js placedItems. */
  export let placed;

  $: ({ item, geo, box } = placed);
  $: words = item.source;
  $: off = !canEditItem($sheet, item);
  $: fields = fieldsIn(words.text);
  const edit = (fn) => editSheet((s) => editItem(s, item.id, fn));
  const set = (patch, merge) => editSheet((s) => setWords(s, item.id, patch), { merge });
</script>

<h3>Text</h3>
{#if item.locked && !$sheet.frozen}
  <p class="locked">Locked. <TextButton tone="link" on:click={() => editSheet((s) => setLocked(s, item.id, false))}>Unlock</TextButton></p>
{/if}
<label class="wide">Words
  <input type="text" value={words.text} disabled={off} maxlength={MAX_WORDS}
    on:input={(e) => set({ text: e.currentTarget.value }, `words:${item.id}`)} on:blur={endSheetMerge} />
</label>
{#if fields.length}
  <p class="hint name">{fields.length === 1 ? 'A field' : 'Fields'}: {fields.map((f) => f.label).join(', ')}. A sheet that uses this one as its title block asks for {fields.length === 1 ? 'it' : 'them'}.</p>
{:else}
  <p class="hint name">A name in double braces, such as {'{{project}}'}, is a field to fill in later.</p>
{/if}

<div class="pairs">
  <InchField label="X" value={box.x} disabled={off} onCommit={(x) => edit((i) => moveTo(i, geo, { x }))} />
  <InchField label="Y" value={box.y} disabled={off} onCommit={(y) => edit((i) => moveTo(i, geo, { y }))} />
</div>
<div class="set">
  <InchField label="Room across" value={box.w} positive disabled={off} onCommit={(width) => set({ width })} />
  <InchField label="Letter height" value={words.height * item.scale} positive disabled={off} onCommit={(height) => set({ height })} />
  <label>At most
    <select value={words.lines} disabled={off} on:change={(e) => set({ lines: Number(e.currentTarget.value) })}>
      {#each [...new Set([1, 2, 3, 4, 5, 6, 8, 10, 15, 20, words.lines])].sort((a, b) => a - b) as n (n)}<option value={n}>{n} {n === 1 ? 'line' : 'lines'}</option>{/each}
    </select>
  </label>
</div>
<p class="hint">Longer words are set smaller to fit.</p>
{#if !isInside(box, drawArea($sheet))}<p class="hint">It goes past the {hasBorder($sheet) ? 'dashed line' : 'margin'}.</p>{/if}

<h4>Look</h4>
<WordsHand {placed} {off} />
<Segmented label="Side" value={words.align} onChange={(align) => set({ align })}
  items={[{ id: 'left', label: 'Left', disabled: off }, { id: 'center', label: 'Centered', disabled: off }, { id: 'right', label: 'Right', disabled: off }]} />
{#if !isHand(words)}<Segmented label="Weight" value={words.bold ? 'bold' : 'plain'} onChange={(v) => set({ bold: v === 'bold' })}
  items={[{ id: 'plain', label: 'Plain', disabled: off }, { id: 'bold', label: 'Bold', disabled: off }]} />{/if}

<style>
  .locked { display: flex; align-items: center; margin: -4px 0 8px; color: var(--text-soft); }
  p.hint.name { margin: -4px 0 12px; }
  .set { display: grid; gap: 8px; margin-top: 10px; }
  .set :global(label) { display: grid; grid-template-columns: 96px 1fr; align-items: center; gap: 7px; color: var(--text-soft); }
</style>
