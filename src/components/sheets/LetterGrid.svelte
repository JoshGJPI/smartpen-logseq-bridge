<!--
  LetterGrid.svelte: every character of a letter set (lib/sheets/letters.js) with its copies. A click leaves a copy out, or takes it back.
  One unlike the others has a dashed frame. All stand on their line, at one size, as they will be written.
-->
<script>
  import { outlinePath } from '$lib/sheets/ink.js';

  export let set;
  /** (ch, at, on) => void */
  export let onToggle;

  const WHY = { parts: 'Written in another number of strokes than the others', size: 'Not the size of the others' };
  // Room above and below the line for the tallest and the lowest letters, in parts of a capital.
  $: [up, down] = [set.cap * 1.35, set.cap * 0.65];
  $: rows = Object.entries(set.letters).map(([ch, list]) => ({
    ch, none: list.every((v) => v.off),
    copies: list.map((v) => ({ v, d: outlinePath(v.strokes), wide: Math.max(v.w, set.cap * 0.4) }))
  }));
</script>

<ul>
  {#each rows as { ch, copies, none } (ch)}
    <li class:none>
      <b>{ch}</b>
      {#each copies as { v, d, wide }, i (v.id)}
        <button type="button" class:off={v.off} class:doubt={v.doubt && !v.off} aria-pressed={!v.off} aria-label="{ch}, copy {i + 1}"
          title="{v.doubt ? `${WHY[v.doubt] || 'Unlike the others'}. ` : ''}{v.off ? 'Left out. Click to use it' : 'Click to leave it out'}" on:click={() => onToggle(ch, i, !!v.off)}>
          <svg viewBox="{(v.w - wide) / 2 - 20} {-up} {wide + 40} {up + down}" height="34" aria-hidden="true"><path {d} stroke-width={set.cap * 0.07} /></svg>
        </button>
      {/each}
    </li>
  {/each}
</ul>

<style>
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 5px 14px; margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; gap: 3px; min-width: 0; }
  b { flex: none; width: 18px; font-size: 13px; font-weight: 400; text-align: center; color: var(--text-soft); }
  .none b { color: var(--error); font-weight: 700; }
  button { flex: 1; display: flex; justify-content: center; min-width: 0; padding: 0; border: 1px solid var(--rule-soft); border-radius: var(--radius); background: var(--paper); color: var(--ink); cursor: pointer; }
  button:hover { border-color: var(--link); }
  .doubt { border: 1px dashed var(--attention); }
  .off { background: var(--desk); }
  .off svg { opacity: 0.25; }
  svg { max-width: 100%; }
  path { fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; }
</style>
