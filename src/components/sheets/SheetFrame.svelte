<!--
  SheetFrame.svelte: what goes round the drawing: a margin, a caption, a border, the title strip or a title block of one's
  own, and the words in it. "My title block" asks where it comes from (BlockDialog): another sheet or an SVG file.
-->
<script>
  import { sheet, sheetList, editSheet, endSheetMerge } from '$stores/sheets.js';
  import { takeBlockSheet } from '$stores/sheet-block.js';
  import { setPaper } from '$lib/sheets/edits.js';
  import { TEMPLATES } from '$lib/sheets/normalize.js';
  import { borderRule, hasBorder } from '$lib/sheets/sizes.js';
  import { STRIP_FIELDS, blockFields, blockSize, blockTooLarge, missingInBlock } from '$lib/sheets/title-block.js';
  import { formatInches } from '$lib/sheets/inches.js';
  import TextButton from '../ui/TextButton.svelte';
  import BlockDialog from './BlockDialog.svelte';
  import InchField from './InchField.svelte';

  $: off = !!$sheet.frozen;
  $: template = $sheet.template;
  $: rule = borderRule($sheet);
  $: block = $sheet.block;
  $: fields = template === 'caption' ? [{ id: 'caption', label: 'Caption' }] : template === 'strip' ? STRIP_FIELDS
    : template === 'block' ? blockFields(block) : [];
  $: missing = template === 'block' ? missingInBlock($sheet) : [];
  const set = (patch, merge) => editSheet((s) => setPaper(s, patch), { merge });

  let asking = false; // where the title block is to come from
  let said = null; // { bad, text } about the last one taken
  let busy = false;

  $: maker = block?.from ? { id: block.from, name: $sheetList?.find((s) => s.id === block.from)?.name || block.name } : null;

  function choose(e) {
    const to = e.currentTarget.value;
    said = null;
    if (to !== 'block' || block) set({ template: to });
    else {
      e.currentTarget.value = template; // until there is one
      asking = true;
    }
  }
  function taken(message) {
    asking = false;
    said = message ? { bad: true, text: message } : null;
  }
  /** What was changed on the sheet it was made from since. */
  async function again() {
    if (busy) return;
    busy = true;
    const { ok, message } = await takeBlockSheet(maker.id, maker.name, { keepRoom: true });
    busy = false;
    said = message ? { bad: true, text: message } : ok ? { bad: false, text: 'It is as that sheet is now.' } : null;
  }
  const setRoom = (side, v) => set({ block: { ...block, room: { ...block.room, [side]: Math.max(0, v) } } });
</script>

<h4>Around the drawing</h4>
<label class="wide">Template
  <select value={template} disabled={off} on:change={choose}>
    {#each TEMPLATES as t (t.id)}<option value={t.id}>{t.label}{t.id === 'block' && !block ? '…' : ''}</option>{/each}
  </select>
</label>

{#if template === 'block'}
  <p class="hint name">{maker ? `From the sheet “${maker.name}”` : block.name}, {blockSize(block)}, true to size. This sheet has its own copy.</p>
  {#if !off}
    <div class="acts">
      {#if maker}<TextButton tone="link" disabled={busy} title="Copy that sheet again as it is now. What you typed here stays" on:click={again}>Update it</TextButton>{/if}
      <TextButton tone="link" on:click={() => { asking = true; }}>Choose another…</TextButton>
    </div>
  {/if}
  {#if blockTooLarge($sheet)}<p class="bad">It is larger than this paper.</p>{/if}
{:else if hasBorder($sheet)}
  <p class="hint name">{formatInches(rule.left)} at the left for binding, {formatInches(rule.edge)} on the other sides.</p>
{/if}
{#if said}<p class={said.bad ? 'bad' : 'hint name'} role={said.bad ? 'alert' : 'status'}>{said.text}</p>{/if}

{#each fields as f (`${template}:${f.id}`)}
  <label class="wide">{f.label}
    <input type="text" value={$sheet.fields[f.id] ?? ''} disabled={off} maxlength="200"
      on:input={(e) => set({ fields: { [f.id]: e.currentTarget.value } }, `field:${f.id}`)} on:blur={endSheetMerge} />
  </label>
{/each}
{#if missing.length}<p class="hint name">Not among its handwritten letters, so written in Arial: {missing.join(' ')}</p>{/if}

{#if template === 'block'}
  {#if !fields.length}<p class="hint name">{maker ? 'Fields added to that sheet (Add → Text) would be filled in here.' : `Text such as {{title}} in the file would be filled in here.`}</p>{/if}
  <span class="lab">Room it needs (dashed line)</span>
  <div class="pairs">
    {#each [['left', 'Left'], ['right', 'Right'], ['top', 'Top'], ['bottom', 'Bottom']] as [side, label] (side)}
      <InchField {label} value={block.room[side]} disabled={off} onCommit={(v) => setRoom(side, v)} />
    {/each}
  </div>
{/if}

{#if asking}<BlockDialog onTaken={taken} onClose={() => { asking = false; }} />{/if}

<style>
  p.hint.name { margin: -4px 0 12px; overflow-wrap: anywhere; }
  .bad { margin: 0 0 12px; color: var(--error); line-height: 1.45; overflow-wrap: anywhere; }
  .acts { margin: -8px 0 12px -6px; }
  .lab { display: block; margin-bottom: 6px; color: var(--text-soft); }
</style>
