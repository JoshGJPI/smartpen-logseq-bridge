<!--
  EditorToolbar.svelte — the Editor's selection tools (v4.0.0, V4-18; one row with
  the header since v4.11.0).

  In a fixed order, what acts on the selected strokes: Delete, Set time…,
  Volume, Make sketch… ⤓, Edit points, Decorative, More ▾ (the full list, also
  the canvas's right-click: SelectionMenu). Every control is always drawn and
  only enables / disables, so the row never reflows under the pointer. Then the
  copies group while there are copies. Drawn inside StrokeCanvas's title row,
  which folds to fit (lib/fold-to-fit.js): Volume, Set time…, Edit points and
  Make sketch… carry `data-fold` and fold away on a narrow Editor (all are in
  More ▾); Delete, Decorative and More ▾ never fold. The page tools (Tags,
  rotate, Export) are on the bar below the canvas (EditorPageTools).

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

  /** (id, arg) => void, StrokeCanvas's handleAction */
  export let onAction = () => {};
  export let isDetecting = false;
  export let hidden = false;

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
    <button class="tb-btn tone-danger" disabled={del.disabled} title={del.title} on:click={() => onAction('delete')}>
      Delete
    </button>
    <button class="tb-btn" data-fold="7" disabled={setTime.disabled} title={setTime.title} on:click={() => onAction('set-time')}>
      {setTime.label}
    </button>
    <!-- Select every stroke on a page and this moves the whole page. -->
    <select
      class="tb-select volume-select"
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
    <button class="tb-btn" data-fold="4" disabled={sketch.disabled} title={sketch.title} on:click={() => onAction('make-sketch')}>
      {actionLabel(sketch)}
    </button>
    <button
      class="tb-btn tone-point"
      data-fold="5"
      class:active={$pointEditMode}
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
      class="tb-btn"
      on:click={() => onAction('decorative')}
      disabled={isDetecting || $strokes.length === 0}
      title={$strokes.length > 0
        ? 'Deselect boxes, underlines and circles (selects every visible stroke first when nothing is selected)'
        : 'No strokes on the canvas'}
    >{isDetecting ? 'Detecting…' : 'Decorative'}</button>
    <SelectionMenu bind:this={menu} {actions} count={$selectionCount} {onAction} />
  </div>

  {#if $pastedCount > 0}
    <span class="tb-sep" aria-hidden="true"></span>
    <div class="tb-group" role="group" aria-label="Copies">
      <button class="tb-btn tone-success" on:click={() => onAction('save-copies')}
        title={$pastedSelection.size > 0 ? `Save the ${$pastedSelection.size} selected copies to a page; ${SAVED_NOW_TIP}` : `Save all ${$pastedCount} copies to a page; ${SAVED_NOW_TIP}`}>
        Save copies as page… ⤓
      </button>
      <button class="tb-btn tone-danger" on:click={() => onAction('delete-copies')} disabled={$pastedSelection.size === 0}
        title={$pastedSelection.size > 0 ? 'Delete the selected copies (Delete key)' : 'Select copies to delete them'}>
        Delete copies <span class="tb-count">{$pastedSelection.size}</span>
      </button>
      <button class="tb-btn" on:click={() => onAction('discard-copies')} title="Discard all copies">Discard copies</button>
    </div>
  {/if}
</div>

<style>
  .ed-tb {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  .ed-tb.hidden { display: none; }
  .tb-group { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
  .tb-sep { width: 1px; align-self: stretch; margin: 2px; background: var(--border); flex-shrink: 0; }
  .tb-btn, .tb-select {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    font-size: 0.75rem;
    font-family: inherit;
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    color: var(--text-primary);
    font-weight: 500;
    border-radius: var(--radius);
    cursor: pointer;
    white-space: nowrap;
  }
  .tb-btn:hover:not(:disabled), .tb-select:hover:not(:disabled) {
    border-color: var(--text-secondary);
    background: var(--bg-secondary);
  }
  /* Disabled is the resting state for most: "not now", still legible. */
  .tb-btn:disabled, .tb-select:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    background: transparent;
    color: var(--text-secondary);
  }
  .tb-count {
    min-width: 2.1em;
    padding: 0 4px;
    text-align: center;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    border-radius: var(--radius);
    background: var(--hover);
  }
  .tone-danger:hover:not(:disabled) { background: var(--destructive-hover); color: var(--paper); border-color: var(--destructive-hover); }
  .tone-success { background: var(--link); color: var(--paper); font-weight: 600; border-color: var(--link); }
  .tone-success:hover:not(:disabled) { background: var(--link-hover); border-color: var(--link-hover); color: var(--paper); }
  .tone-point:hover:not(:disabled) { background: var(--attention); color: var(--paper); border-color: var(--attention); }
  .tone-point.active { background: var(--attention); color: var(--paper); border-color: var(--attention); font-weight: 600; }
  /* Fixed width so the label swapping doesn't resize the row. */
  .volume-select { width: 118px; color: var(--sketch); border-color: color-mix(in srgb, var(--sketch) 40%, transparent); }
</style>
