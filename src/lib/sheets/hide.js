/**
 * Hiding strokes on one sheet item (pure). Only the item changes: never the page, its transcript or the Editor.
 *
 * An item holds one of two rules, or neither (all its ink shows):
 *   hidden: [ids]   everything but these. Ink written on the page later shows.
 *   only:   [ids]   nothing but these (Keep only). Ink written on the page later stays hidden.
 * Hide and Bring back keep the rule the item has: under `only` they take ids out of the list or put them in. Once
 * Bring back has brought everything back there is nothing left to keep apart, so the rule goes and the item follows its
 * page again. Ids no longer on the page are left alone: an undo in the Editor may bring them back.
 *
 * Each change returns the very same item when nothing changes, which includes refusing to hide the last ink that shows.
 */
import { visibleStrokes } from './ink.js';
import { isTrustworthyTranscript } from '../viewer/ink-text.js';
import { isKindLine } from '../line-kinds.js';

const without = ({ hidden, only, ...item }) => item;

export const hiddenStrokes = (ink, item) => {
  const shown = new Set(visibleStrokes(ink, item));
  return shown.size === ink.strokes.length ? [] : ink.strokes.filter((s) => !shown.has(s));
};

export function hideStrokes(ink, item, ids) {
  const going = new Set(ids);
  const shown = visibleStrokes(ink, item);
  const left = shown.filter((s) => !going.has(s.id));
  if (!left.length || left.length === shown.length) return item;
  if (Array.isArray(item.only)) return { ...item, only: item.only.filter((id) => !going.has(id)) };
  return { ...without(item), hidden: [...new Set([...(item.hidden || []), ...shown.filter((s) => going.has(s.id)).map((s) => s.id)])] };
}

export function bringBack(ink, item, ids) {
  const back = new Set(ids);
  const now = hiddenStrokes(ink, item);
  const left = now.filter((s) => !back.has(s.id));
  if (left.length === now.length) return item;
  if (Array.isArray(item.only)) {
    return left.length ? { ...item, only: [...new Set([...item.only, ...now.filter((s) => back.has(s.id)).map((s) => s.id)])] } : without(item);
  }
  const hidden = item.hidden.filter((id) => !back.has(id));
  return hidden.length ? { ...item, hidden } : without(item);
}

/** Keep only these of the strokes that show: what was hidden inside the loop stays hidden. */
export function keepOnly(ink, item, ids) {
  const keep = new Set(ids);
  const only = [...new Set(visibleStrokes(ink, item).map((s) => s.id).filter((id) => keep.has(id)))];
  return only.length ? { ...without(item), only } : item;
}

/** Has the item a rule at all? With `only` it may have one while nothing on the page is hidden yet. */
export const hasRule = (item) => Array.isArray(item.only) || !!item.hidden?.length;

export const showAll = (ink, item) => (hasRule(item) ? without(item) : item);

/**
 * Ids of the ink linked to a page's written lines, for Hide written lines; none when its links can't be trusted. Ink of a
 * sketch line is a drawing, so it is never among them.
 */
export function writtenIds(doc) {
  if (!isTrustworthyTranscript(doc)) return [];
  const lines = new Set(doc.transcript.lines.filter((l) => l && !isKindLine(l) && String(l.text || '').trim()).map((l) => l.id));
  return (doc.strokes || []).filter((s) => lines.has(s.lineId)).map((s) => s.id);
}
