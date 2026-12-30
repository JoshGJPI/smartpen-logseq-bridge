<!-- PaperSize.svelte: a sheet's width and height, typed, with a button to swap them and the common sizes to fill them in. -->
<script>
  import { COMMON_SIZES, MIN_SIDE, MAX_SIDE, commonFor, commonDims } from '$lib/sheets/sizes.js';
  import TextButton from '../ui/TextButton.svelte';
  import InchField from './InchField.svelte';

  export let w;
  export let h;
  export let disabled = false;
  /** ({ w?, h? }) => void */
  export let onChange;
  /** True while a box holds something that isn't a size. */
  export let bad = false;

  const range = [MIN_SIDE, MAX_SIDE];
  let wrong = { w: false, h: false };
  let round = 0; // the boxes start afresh when a common size fills them in
  const note = (side) => (is) => { if (wrong[side] !== is) wrong = { ...wrong, [side]: is }; };
  const [noteW, noteH] = [note('w'), note('h')];
  $: bad = wrong.w || wrong.h;
  $: common = commonFor({ w, h });
</script>

<div class="size">
  <div class="sides">
    {#key round}
    <InchField label="Width" value={w} {range} {disabled} onCommit={(v) => onChange({ w: v })} onBad={noteW} />
    <InchField label="Height" value={h} {range} {disabled} onCommit={(v) => onChange({ h: v })} onBad={noteH} />
    {/key}
    <TextButton tone="link" disabled={disabled || w === h || bad} title="Turn the paper: width becomes height" on:click={() => onChange({ w: h, h: w })}>Swap</TextButton>
  </div>
  <p class:bad role="status">{bad ? `Type a length from ${MIN_SIDE} to ${MAX_SIDE} inches, such as 22 or 22 1/2.` : `Inches, ${MIN_SIDE} to ${MAX_SIDE} a side.`}</p>
  <label>Common sizes
    <select value={common} {disabled} on:change={(e) => { round += 1; onChange(commonDims(COMMON_SIZES[e.currentTarget.value], w > h)); }}>
      <option value={-1} disabled>Custom</option>
      {#each COMMON_SIZES as s, i}<option value={i}>{s.short} × {s.long}{s.as ? ` (${s.as})` : ''}</option>{/each}
    </select>
  </label>
</div>

<style>
  .size { display: flex; flex-direction: column; gap: 6px; width: 100%; margin-bottom: 6px; }
  .sides { display: grid; grid-template-columns: 1fr 1fr auto; align-items: end; gap: 8px 10px; }
  .sides :global(label) { flex-direction: column; align-items: stretch; gap: 3px; font-size: 13.5px; }
  p { margin: 0; font-size: 13px; line-height: 1.4; color: var(--text-soft); }
  p.bad { color: var(--error); }
  label { display: flex; flex-direction: column; gap: 3px; margin-top: 4px; font-size: 13.5px; color: var(--text-soft); }
  select, .sides :global(input) {
    width: 100%; min-width: 0; padding: 6px 8px; border: 1px solid var(--rule); border-radius: var(--radius); background: var(--paper);
    color: var(--text); font: inherit; font-size: 14px;
  }
</style>
