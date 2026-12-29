<!--
  BlockDialog.svelte: where the open sheet's title block comes from: one of the other sheets, or an SVG file. It is copied into the
  sheet (stores/sheet-block.js). One that can't be used says why here, and the dialog stays.
-->
<script>
  import { onMount } from 'svelte';
  import { sheet, sheetList, openSheetId, loadSheetList } from '$stores/sheets.js';
  import { takeBlockFile, takeBlockSheet } from '$stores/sheet-block.js';
  import { sheetDims, sizeLabel, isSheetSize } from '$lib/sheets/sizes.js';
  import Dialog from '../dialog/Dialog.svelte';
  import SolidButton from '../ui/SolidButton.svelte';

  /** (message) => void: taken; `message`: what was left out, or '' */
  export let onTaken;
  export let onClose;

  let input;
  let busy = false;
  let problem = '';

  onMount(loadSheetList);

  $: paper = sheetDims($sheet);
  $: rows = ($sheetList || []).filter((s) => s.id !== $openSheetId && s.state === 'ok' && isSheetSize(s.size)).map((s) => {
    const { w, h } = sheetDims(s);
    const name = s.name || 'Untitled sheet';
    const no = !s.items ? 'Nothing on it yet' : w > paper.w || h > paper.h ? 'Larger than this paper, or turned the other way' : '';
    return { id: s.id, name, facts: `${sizeLabel(s.size)}${s.landscape ? ', landscape' : ''}`, no };
  });

  async function run(taking) {
    if (busy) return;
    busy = true;
    problem = '';
    const { ok, message } = await taking();
    busy = false;
    if (ok) onTaken(message);
    else problem = message;
  }
  function onFile() {
    const [file] = input.files;
    input.value = ''; // the same file can be chosen again
    if (file) run(() => takeBlockFile(file));
  }
</script>

<Dialog title="My title block" width="440px" {busy} on:close={onClose}>
  <h4 class="head">One of your sheets</h4>
  {#if rows.length}
    <ul>
      {#each rows as r (r.id)}
        <li><button type="button" disabled={busy || !!r.no} on:click={() => run(() => takeBlockSheet(r.id, r.name))}>
          <b>{r.name}</b><small>{r.facts}</small>{#if r.no}<small>{r.no}</small>{/if}
        </button></li>
      {/each}
    </ul>
  {:else if $sheetList}
    <p>There is no other sheet yet.</p>
  {/if}
  <p>To make one, start a sheet of the same size, put your drawing on it, and add fields under Add → Text.</p>
  <h4 class="head">Or a file</h4>
  <SolidButton kind="outline" disabled={busy} on:click={() => input.click()}>Choose an SVG file…</SolidButton>
  <input type="file" accept=".svg,image/svg+xml" tabindex="-1" aria-hidden="true" bind:this={input} on:change={onFile} />
  {#if problem}<p class="bad" role="alert">{problem}</p>{/if}
  <svelte:fragment slot="footer">
    <SolidButton kind="outline" disabled={busy} on:click={onClose}>Cancel</SolidButton>
  </svelte:fragment>
</Dialog>

<style>
  h4.head { margin: 0 0 8px; padding: 0; border: none; font-size: 14px; } /* over the properties column's own */
  ul { max-height: 260px; margin: 0; padding: 0; overflow-y: auto; border: 1px solid var(--rule); border-radius: var(--radius); list-style: none; }
  li + li { border-top: 1px solid var(--rule-soft); }
  button { display: block; width: 100%; padding: 8px 12px; border: none; background: none; color: var(--text); font-size: 14px; text-align: left; cursor: pointer; }
  button:hover:not(:disabled) { background: var(--hover); }
  button:disabled { cursor: default; }
  button:disabled b { font-weight: 400; color: var(--text-soft); }
  b { display: block; font-weight: 600; overflow-wrap: anywhere; }
  small { display: block; font-size: 13px; line-height: 1.45; color: var(--text-soft); }
  p { margin: 8px 0 18px; font-size: 13.5px; line-height: 1.5; color: var(--text-soft); }
  p.bad { margin: 14px 0 0; color: var(--error); overflow-wrap: anywhere; }
  input { display: none; }
</style>
