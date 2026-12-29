/**
 * selection-actions — every action on the Editor's selected strokes, in one
 * list (v4.0.0, V4-18). The More ▾ menu and the canvas's right-click show
 * `buildSelectionActions()` in full; the toolbar shows some of the same items
 * (`TOOLBAR_ACTIONS`), so a label, tooltip or enablement is decided once.
 *
 * Save-later actions wait for Save and go on the undo stack; `savedNow`
 * actions write the data folder at once and carry the ⤓ mark (SAVED_NOW_MARK).
 */
import { plural } from './plural.js';

export const SAVED_NOW_MARK = '⤓';
export const SAVED_NOW_TIP = 'saved to the data folder now';

/** The toolbar's fixed order (selection actions first, then the two tools). */
export const TOOLBAR_ACTIONS = ['delete', 'set-time', 'volume', 'make-sketch'];

/** How many of `indices` carry a flag (textless: only an explicit true counts). */
export function countFlag(all, indices, flag) {
  let on = 0;
  let off = 0;
  for (const i of indices || []) {
    const s = all?.[i];
    if (!s) continue;
    if (flag === 'textless' ? s.textless === true : !!s[flag]) on++;
    else off++;
  }
  return { on, off };
}

/**
 * Volume choices for the Move to volume submenu.
 * @returns {Array<{ volume:number, label:string, current:boolean }>}
 */
export function volumeItems({ canReassignVolume, volumeChoices = [], selectionVolume = null, maxVolume = 1 }) {
  if (!canReassignVolume) return [];
  const items = volumeChoices.map((v) => ({ volume: v, label: `Vol ${v}`, current: v === selectionVolume }));
  if (!volumeChoices.includes(maxVolume + 1)) {
    items.push({ volume: maxVolume + 1, label: `New Vol ${maxVolume + 1}`, current: false });
  }
  return items;
}

/**
 * The full list for the selection menu.
 *
 * @param {{ count:number, textless?:{on:number,off:number}, pressure?:{on:number,off:number},
 *           canReassignVolume?:boolean, volumeChoices?:number[], selectionVolume?:number|null,
 *           maxVolume?:number }} state
 * @returns {Array<object>} items: { type:'item'|'check'|'submenu'|'sep', id, label, hint, title,
 *   disabled, savedNow, checked, mixed, children }
 */
export function buildSelectionActions(state) {
  const count = state?.count || 0;
  const none = count === 0;
  const tl = state?.textless || { on: 0, off: 0 };
  const pr = state?.pressure || { on: 0, off: 0 };
  const strokes = `${count} selected ${plural(count, 'stroke')}`;
  const vols = volumeItems(state || {});
  const pick = 'Select strokes first';

  return [
    { type: 'item', id: 'delete', label: 'Delete', hint: 'Del', disabled: none,
      title: none ? pick : `Mark the ${strokes} for deletion (Delete or Backspace; Ctrl Z undoes until you save)` },
    { type: 'item', id: 'duplicate', label: 'Duplicate', hint: 'Ctrl+D', disabled: none,
      title: none ? pick : 'Make copies of the selected strokes beside them, to move or save as a page' },
    { type: 'item', id: 'set-time', label: 'Set time…', disabled: none,
      title: none ? pick : `Change the date and time of the ${strokes}, keeping their spacing` },
    { type: 'submenu', id: 'volume', label: 'Move to volume', disabled: vols.length === 0,
      title: vols.length === 0
        ? 'Select strokes from a single notebook to move them between volumes'
        : "Which physical notebook these strokes belong to. NCode can't tell two identical notebooks apart, so volumes do.",
      children: vols.map((v) => ({ type: 'item', id: 'volume', arg: v.volume,
        label: v.current ? `${v.label} (current)` : v.label, disabled: v.current })) },
    { type: 'sep', id: 'sep-1' },
    { type: 'item', id: 'make-sketch', label: 'Make sketch…', savedNow: true, disabled: none,
      title: none ? 'Select the strokes of a drawing to make it a sketch'
        : `Make the ${strokes} a sketch line in the transcript (one per page); ${SAVED_NOW_TIP}. Save the strokes first.` },
    { type: 'item', id: 'add-to-sheet', label: 'Add to sheet…', savedNow: true, disabled: none,
      title: none ? 'Select the strokes to put on a print sheet'
        : `Put the ${strokes} on a print sheet (Sheets), one item per page; ${SAVED_NOW_TIP}. Save the strokes first.` },
    { type: 'item', id: 'relink', label: 'Relink selection…', savedNow: true, disabled: tl.off === 0,
      title: tl.off === 0 ? 'Select strokes that are not Not text'
        : `Send only these strokes (one page) to MyScript and link them to the stored lines they belong to; ${SAVED_NOW_TIP}. Save the page first.` },
    // In the menu too since v4.11.0: the toolbar's Edit points button folds away on a narrow Editor.
    { type: 'item', id: 'point-edit', label: 'Edit points', disabled: none,
      title: none ? 'Select the stroke(s) you want to edit first'
        : `Show the points of the ${strokes} so single stray points can be deleted or snapped` },
    { type: 'sep', id: 'sep-2' },
    { type: 'item', id: 'not-text-on', label: 'Mark as Not text', hint: tl.off ? String(tl.off) : '', disabled: tl.off === 0,
      title: 'Not text (never sent to MyScript): take these strokes out of their transcript line' },
    { type: 'item', id: 'not-text-off', label: 'Clear Not text', hint: tl.on ? String(tl.on) : '', disabled: tl.on === 0,
      title: 'Send these strokes to MyScript again on the next Transcribe' },
    { type: 'check', id: 'pressure', label: 'Pressure ink', disabled: none,
      checked: !none && pr.on > 0 && pr.off === 0, mixed: pr.on > 0 && pr.off > 0,
      hint: pr.on > 0 && pr.off > 0 ? `${pr.on} of ${count}` : '',
      title: none ? pick
        : pr.off === 0 ? `Untick to draw the ${strokes} at a uniform width`
        : 'Tick to draw the selected strokes with pressure-varying thickness' }
  ];
}

/** One item of the list by id (the toolbar's buttons). */
export function actionById(actions, id) {
  return (actions || []).find((a) => a.id === id) || null;
}

/** The label with the saved-now mark, for buttons and menu rows. */
export function actionLabel(a) {
  return a?.savedNow ? `${a.label} ${SAVED_NOW_MARK}` : a?.label || '';
}
