/**
 * Sheets following their ink when an Editor save gives it other ids or another page (pure).
 *
 * Set time changes a stroke's id, and moving strokes to another volume their page. A sheet names both (`source`, `hidden`,
 * `only`), so after such a save every sheet is taken through followInk(). The ink itself is where it was on the paper, so
 * an item's place needs no change.
 *
 * What a move does to an item that shows some of the moved strokes:
 *   - picked strokes, a sketch, or a page under Keep only: it goes with them. When only some of its strokes moved, those
 *     become a second item in the same place, so the sheet looks as it did.
 *   - a whole page: it goes along when the page was emptied, and what the other page already held is hidden on it. When only
 *     some strokes left the page, the item shows the page without them, as the page itself does.
 *   - a sketch always becomes picked strokes, as a move takes ink out of its transcript line.
 *
 * A frozen sheet stays as it is, ink, ids and all; what it will be after Unfreeze is kept beside it (`frozen.items`).
 */
import { pageKey, sourceKey } from './source.js';
import { strokeDiskId } from '../retime.js';

/**
 * What saving one page changes, read from the canvas before the save spends its markers.
 * @param {Array} strokes  canvas strokes
 * @param {Set<number>} deleted  positions marked for deletion
 * @returns {Array<{ from: string, to: string, ids: Map<string, string> }>} page keys, ids before → after; `from` = `to`: retimed
 */
export function inkChanges(strokes, deleted, book, page) {
  const from = pageKey(book, page);
  const out = new Map();
  strokes.forEach((s, i) => {
    if (!s || !s.pageInfo || deleted.has(i) || !(s.movedFrom || s.retimedFrom)) return;
    const now = pageKey(s.pageInfo.book, s.pageInfo.page);
    if ((s.movedFrom ? pageKey(s.movedFrom.book, s.movedFrom.page) : now) !== from) return;
    if (!out.has(now)) out.set(now, { from, to: now, ids: new Map() });
    out.get(now).ids.set(strokeDiskId(s), `s${s.startTime}`);
  });
  return [...out.values()];
}

const mapIds = (list, ids) => (list.some((id) => ids.has(id)) ? list.map((id) => ids.get(id) || id) : list);

/** An item with its own lists' ids changed. */
function withIds(item, ids) {
  const next = { ...item };
  for (const k of ['hidden', 'only']) if (Array.isArray(item[k])) next[k] = mapIds(item[k], ids);
  if (item.source.kind === 'strokes') next.source = { ...item.source, ids: mapIds(item.source.ids, ids) };
  return ['hidden', 'only'].every((k) => next[k] === item[k]) && (next.source === item.source || next.source.ids === item.source.ids) ? item : next;
}

/** The strokes an item is made of, or null for a page and whatever is on it. */
function ownIds({ source, only }, lines) {
  if (source.kind === 'page') return Array.isArray(only) ? only : null;
  return source.kind === 'strokes' ? source.ids : lines[source.line] || [];
}

/** One move: the items this one becomes, `[stayed]`, `[gone along]` or both. */
function moveItem(item, move) {
  const { to, ids, left = new Set(), had = [], lines = {} } = move;
  const at = to.indexOf('/');
  const place = { book: to.slice(0, at), page: to.slice(at + 1) };
  const own = ownIds(item, lines);
  if (!own) {
    if (left.size) return { stay: item };
    const hidden = [...new Set([...mapIds(item.hidden || [], ids), ...had])];
    return { away: { ...item, source: { ...item.source, ...place }, ...(hidden.length ? { hidden } : {}) } };
  }
  const shows = (id) => (Array.isArray(item.only) ? item.only.includes(id) : !item.hidden?.includes(id));
  const moved = own.filter((id) => ids.has(id));
  if (!moved.some(shows)) return { stay: item };
  const stays = own.filter((id) => !ids.has(id) && left.has(id));
  const all = !stays.some(shows);

  const away = withIds(item, ids);
  const next = item.source.kind === 'page'
    ? { ...away, source: { ...away.source, ...place }, only: moved.map((id) => ids.get(id)) }
    : { ...away, source: { kind: 'strokes', ...place, ids: moved.map((id) => ids.get(id)) } };
  if (all) return { away: next };
  const gone = new Set(moved);
  const rest = item.source.kind === 'page' ? { ...item, only: item.only.filter((id) => !gone.has(id)) }
    : item.source.kind === 'strokes' ? { ...item, source: { ...item.source, ids: own.filter((id) => !gone.has(id)) } } : item;
  return { stay: rest, away: next };
}

function followItem(item, changes) {
  let stay = item;
  const away = [];
  // By the page it was on, once: ids that arrive on another page are never taken for ids that left it.
  for (const c of changes) {
    if (!stay || c.from === c.to) continue;
    const res = moveItem(stay, c);
    stay = res.stay;
    if (res.away) away.push(res.away);
  }
  for (const c of changes) if (stay && c.from === c.to) stay = withIds(stay, c.ids);
  return stay ? [stay, ...away] : away;
}

function followItems(items, byPage) {
  const used = new Set(items.map((i) => i.id));
  let n = items.length;
  const newId = () => {
    do n++; while (used.has(`i${n}`));
    used.add(`i${n}`);
    return `i${n}`;
  };
  let changed = false;
  const next = items.flatMap((item) => {
    const changes = byPage.get(sourceKey(item));
    if (!changes) return [item];
    const out = followItem(item, changes);
    if (out.length === 1 && out[0] === item) return out;
    changed = true;
    return out.map((i, k) => (k ? { ...i, id: newId() } : i));
  });
  return changed ? next : items;
}

/**
 * @param {object} sheet
 * @param {Array<object>} changes  of inkChanges(); a move also has `left` (Set: ids still on the old page, or moved to a
 *   third one), `had` (ids the new page held already) and `lines` ({ lineId: [ids] } on the old page before the save)
 * @returns {object} the very same sheet when nothing on it is meant
 */
export function followInk(sheet, changes) {
  const byPage = new Map();
  for (const c of changes) byPage.set(c.from, [...(byPage.get(c.from) || []), c]);
  const was = sheet.frozen?.items || sheet.items;
  const items = followItems(was, byPage);
  if (items === was) return sheet;
  return sheet.frozen ? { ...sheet, frozen: { ...sheet.frozen, items } } : { ...sheet, items };
}
