<!--
  EditorToolbar.svelte: the tools on the row above the Editor's canvas (v4.0.0, V4-18; Field Book).

  In a fixed order, what acts on the selected strokes: Delete, Set time, Volume, Make sketch, Edit points, Decorative,
  More (the full list, also the canvas's right-click: SelectionMenu); then what acts on the pages: Tags and rotate
  (EditorPageTools); then the copies group while there are copies. Every control is always drawn and only enables /
  disables, so the row never reflows under the pointer. Drawn inside StrokeCanvas's row, which folds to fit
  (lib/fold-to-fit.js): Volume, Set time, Edit points and Make sketch carry `data-fold` and fold away on a narrow
  Editor (all are in More). On a very narrow row (the panel open beside copies, or the find box open) Decorative
  (in Select), Delete (in More) and the rotate choice go last, so Transcribe and Save always fit. More and Tags never fold.

  ⤓ marks an action that writes the data folder at once; the rest wait for Save
  and go on the undo stack. Labels, tooltips and enablement come from
  lib/selection-actions.js, the same list as the menu. Actions are carried out
  by StrokeCanvas (`onAction(id, arg)`).
-->
<script>
  import { strokes } from '$stores/strokes.js';
  import { selectedIndices, hasSelection, selectionCount } from '$stores/selection.js';
  import { pastedCount, pastedSelection } from '$stores';
  import { pointEditMode } from '$stores/point-edit.js';
  import { knownBookIds } from '$stores/book-aliases.js';
  import { volumesForBook } from '$stores/volumes.js';
  import { ncodeBookOf, volumeOf } from '$lib/volumes.js';
  import {
    buildSelectionActions, actionById, actionLabel, countFlag, volumeItems, SAVED_NOW_TIP
  } from '$lib/selection-actions.js';
  import SelectionMenu from './SelectionMenu.svelte';
  import EditorPageTools from './EditorPageTools.svelte';

  /** (id, arg) => void, StrokeCanvas's handleAction */
  export let onAction = () => {};
  export let isDetecting = false;
  export let hidden = false;
  /** The pages the page tools act on (EditorPageTools). */
  export let pageTools = {};

  let menu;

  /** The canvas's right-click opens the same menu at the pointer. */
  export function openMenuAt(e) {
    menu?.openAt(e);
  }

  // Volumes for the selection, which must all belong to one NCode book:
  // "move to volume N" is meaningless across two different books.
  $: bookKeys = $hasSelection
    ? [...new Set(Array.from($selectedIndices).map((i) => $strokes[i]?.pageInfo?.book).filter((b) => b !== undefined))]
    : [];
  $: ncodeBooks = [...new Set(bookKeys.map(ncodeBookOf).filter((b) => b != null))];
  $: canReassignVolume = $hasSelection && ncodeBooks.length === 1;
  $: volumeChoices = canReassignVolume ? volumesForBook(ncodeBooks[0], [...$knownBookIds]) : [];
  $: volState = {
    canReassignVolume,
    volumeChoices,
    selectionVolume: bookKeys.length === 1 ? volumeOf(bookKeys[0]) : null,
    maxVolume: volumeChoices.length ? Math.max(...volumeChoices) : 1
  };
  $: vols = volumeItems(volState);

  $: actions = buildSelectionActions({
    count: $selectionCount,
    textless: countFlag($strokes, $selectedIndices, 'textless'),
    pressure: countFlag($strokes, $selectedIndices, 'sketch'),
    ...volState
  });
  $: del = actionById(actions, 'delete');
  $: setTime = actionById(actions, 'set-time');
  $: volume = actionById(actions, 'volume');
  $: sketch = actionById(actions, 'make-sketch');
</script>

<div class="ed-tb" class:hidden role="toolbar" aria-label="Selection tools">
  <div class="tb-group" role="group" aria-label="Selected strokes">
    <button class="eb-btn danger" data-fold="-2" disabled={del.disabled} title={del.title} on:click={() => onAction('delete')}>
      Delete
    </button>
    <button class="eb-btn" data-fold="7" disabled={setTime.disabled} title={setTime.title} on:click={() => onAction('set-time')}>
      {setTime.label}
    </button>
    <!-- Select every stroke on a page and this moves the whole page. -->
    <select
      class="eb-btn volume-select"
      data-fold="8"
      value=""
      on:change={(e) => { const v = Number(e.currentTarget.value); e.currentTarget.value = ''; if (v) onAction('volume', v); }}
      disabled={volume.disabled}
      title={volume.title}
      aria-label="Move to volume"
    >
      <option value="">{volState.selectionVolume ? `Vol ${volState.selectionVolume}` : 'Volume'} ▾</option>
      {#each vols as v (v.volume)}
        <option value={v.volume} disabled={v.current}>{v.current ? `${v.label} (current)` : `Move to ${v.label}`}</option>
      {/each}
    </select>
    <button class="eb-btn" data-fold="5" disabled={sketch.disabled} title={sketch.title} on:click={() => onAction('make-sketch')}>
      {actionLabel(sketch)}
    </button>
    <button
      class="eb-btn"
      data-fold="6"
      class:on={$pointEditMode}
      aria-pressed={$pointEditMode}
      on:click={() => onAction('point-edit')}
      disabled={!$hasSelection && !$pointEditMode}
      title={$pointEditMode
        ? 'Leave point editing (Esc)'
        : $hasSelection
          ? `Show the points of the ${$selectionCount} selected stroke(s) so single stray points can be deleted or snapped`
          : 'Select the stroke(s) you want to edit first'}
    >Edit points</button>
    <button
      class="eb-btn"
      data-fold="-1"
      on:click={() => onAction('decorative')}
      disabled={isDetecting || $strokes.length === 0}
      title={$strokes.length > 0
        ? 'Deselect boxes, underlines and circles (selects every visible stroke first when nothing is selected)'
        : 'No strokes on the canvas'}
    >{isDetecting ? 'Detecting…' : 'Decorative'}</button>
    <SelectionMenu bind:this={menu} {actions} count={$selectionCount} {onAction} />
  </div>

  <span class="tb-sep" data-fold="1" aria-hidden="true"></span>
  <EditorPageTools {...pageTools} />

  {#if $pastedCount > 0}
    <span class="tb-sep" aria-hidden="true"></span>
    <div class="tb-group" role="group" aria-label="Copies">
      <button class="eb-btn copies" on:click={() => onAction('save-copies')}
        title={$pastedSelection.size > 0 ? `Save the ${$pastedSelection.size} selected copies to a page; ${SAVED_NOW_TIP}` : `Save all ${$pastedCount} copies to a page; ${SAVED_NOW_TIP}`}>
        Save copies<span data-fold="9">as page…</span> ⤓
      </button>
      <button class="eb-btn danger" on:click={() => onAction('delete-copies')} disabled={$pastedSelection.size === 0}
        title={$pastedSelection.size > 0 ? 'Delete the selected copies (Delete key)' : 'Select copies to delete them'}>
        Delete<span data-fold="4">copies</span><span class="eb-n">{$pastedSelection.size}</span>
      </button>
      <button class="eb-btn" on:click={() => onAction('discard-copies')} title="Discard all copies">Discard<span data-fold="4">copies</span></button>
    </div>
  {/if}
</div>

<style>
  .ed-tb, .tb-group { display: flex; align-items: center; gap: 2px; flex-shrink: 0; }
  .ed-tb.hidden { display: none; }
  .tb-sep { width: 1px; height: 20px; margin: 0 6px; background: var(--rule); flex-shrink: 0; }
  .copies { color: var(--link); font-weight: 600; }
  /* Fixed width so the label swapping doesn't resize the row. */
  .volume-select { width: 92px; appearance: none; }
</style>
