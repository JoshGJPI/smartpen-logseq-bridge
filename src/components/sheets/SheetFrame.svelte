<!--
  SheetFrame.svelte: what goes round the drawing: a margin, a caption, a border, the title strip or a title block of one's
  own, and the words in it. "My title block" asks for the SVG file, which is copied into the sheet (lib/sheets/title-block.js).
-->
<script>
  import { sheet, editSheet, endSheetMerge } from '$stores/sheets.js';
  import { setPaper } from '$lib/sheets/edits.js';
  import { TEMPLATES } from '$lib/sheets/normalize.js';
  import { borderRule, hasBorder } from '$lib/sheets/sizes.js';
  import { STRIP_FIELDS, blockFields, blockSize, blockTooLarge, readBlock } from '$lib/sheets/title-block.js';
  import { formatInches } from '$lib/sheets/inches.js';
  import TextButton from '../ui/TextButton.svelte';
  import InchField from './InchField.svelte';

  $: off = !!$sheet.frozen;
  $: template = $sheet.template;
  $: rule = borderRule($sheet);
  $: block = $sheet.block;
  $: fields = template === 'caption' ? [{ id: 'caption', label: 'Caption' }] : template === 'strip' ? STRIP_FIELDS
    : template === 'block' ? blockFields(block) : [];
  const set = (patch, merge) => editSheet((s) => setPaper(s, patch), { merge });

  let input;
  let said = null; // { bad, text } about the last file

  function choose(e) {
    const to = e.currentTarget.value;
    said = null;
    if (to !== 'block' || block) set({ template: to });
    else {
      e.currentTarget.value = template; // until there is a file
      input.click();
    }
  }
  async function take() {
    const [file] = input.files;
    input.value = ''; // the same file can be chosen again
    if (!file) return;
    const on = $sheet;
    let res;
    try {
      res = readBlock(await file.text(), file.name, on);
    } catch (err) {
      res = { ok: false, message: `It can’t be read: ${err?.message || err}` };
    }
    if ($sheet !== on) return; // another sheet, or changed under the reading
    if (!res.ok) {
      said = { bad: true, text: `${file.name} can’t be used. ${res.message}` };
      return;
    }
    set({ block: res.block, template: 'block' });
    said = res.leftOut.length ? { bad: true, text: `Left out: ${res.leftOut.join(', ')}.` } : null;
  }
  const setRoom = (side, v) => set({ block: { ...block, room: { ...block.room, [side]: Math.max(0, v) } } });
</script>

<h4>Around the drawing</h4>
<label class="wide">Template
  <select value={template} disabled={off} on:change={choose}>
    {#each TEMPLATES as t (t.id)}<option value={t.id}>{t.label}{t.id === 'block' && !block ? '…' : ''}</option>{/each}
  </select>
</label>
<input type="file" accept=".svg,image/svg+xml" class="file" tabindex="-1" aria-hidden="true" bind:this={input} on:change={take} />

{#if template === 'block'}
  <p class="hint name">{block.name}, {blockSize(block)}, true to size. The sheet has its own copy.</p>
  {#if !off}<div class="acts"><TextButton tone="link" on:click={() => input.click()}>Choose another file…</TextButton></div>{/if}
  {#if blockTooLarge($sheet)}<p class="bad">It is larger than this paper.</p>{/if}
{:else if hasBorder($sheet)}
  <p class="hint name">{formatInches(rule.left)} at the left for binding, {formatInches(rule.edge)} on the other sides.</p>
{/if}
{#if said}<p class="bad" role="alert">{said.text}</p>{/if}

{#each fields as f (`${template}:${f.id}`)}
  <label class="wide">{f.label}
    <input type="text" value={$sheet.fields[f.id] ?? ''} disabled={off} maxlength="200"
      on:input={(e) => set({ fields: { [f.id]: e.currentTarget.value } }, `field:${f.id}`)} on:blur={endSheetMerge} />
  </label>
{/each}

{#if template === 'block'}
  {#if !fields.length}<p class="hint name">Text such as {'{{title}}'} in the file would be filled in here.</p>{/if}
  <span class="lab">Room it needs (dashed line)</span>
  <div class="pairs">
    {#each [['left', 'Left'], ['right', 'Right'], ['top', 'Top'], ['bottom', 'Bottom']] as [side, label] (side)}
      <InchField {label} value={block.room[side]} disabled={off} onCommit={(v) => setRoom(side, v)} />
    {/each}
  </div>
{/if}

<style>
  .file { display: none; }
  p.hint.name { margin: -4px 0 12px; overflow-wrap: anywhere; }
  .bad { margin: 0 0 12px; color: var(--error); line-height: 1.45; overflow-wrap: anywhere; }
  .acts { margin: -8px 0 12px -6px; }
  .lab { display: block; margin-bottom: 6px; color: var(--text-soft); }
</style>
