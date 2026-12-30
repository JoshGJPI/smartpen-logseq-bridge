/**
 * Every change to a sheet (pure): a sheet in, the changed sheet out, or the very same object when nothing may or need
 * change. The rules live here, so no key, button or later tool can get round them: a frozen sheet takes no edit, and a
 * locked item none but Unlock.
 */
import { isSide, sheetDims, drawArea, maxMargin, MAX_SPACING, MIN_GRID, MAX_GRID } from './sizes.js';
import { TEMPLATES } from './normalize.js';
import { profileForStyle, GROW } from './ink.js';
import { sourceKey } from './source.js';
import { nextNumber } from './titles.js';
import { isWords, isHand, isHandItem, wordsSource, wordsInk, wordsSize } from './words.js';
import { lettersFor } from './letters.js';
import { inkGeo, fitTo, moveTo, settle, itemBox, rescale, shiftBox, boxesOverlap } from './layout.js';

export const MIN_WEIGHT = 0.25;
export const MAX_WEIGHT = 2.5;

const without = (o, key) => { const { [key]: _, ...rest } = o; return rest; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const canEditItem = (sheet, item) => !!sheet && !!item && !sheet.frozen && !item.locked;

/** One item changed by `fn`; refused on a locked item unless `evenLocked`. */
export function editItem(sheet, id, fn, { evenLocked = false } = {}) {
  const at = sheet.items.findIndex((i) => i.id === id);
  if (at < 0 || sheet.frozen || (sheet.items[at].locked && !evenLocked)) return sheet;
  const next = fn(sheet.items[at]);
  if (!next || same(next, sheet.items[at])) return sheet;
  const items = [...sheet.items];
  items[at] = next;
  return { ...sheet, items };
}

export const setLocked = (sheet, id, locked) => editItem(sheet, id, (i) => ({ ...i, locked: !!locked }), { evenLocked: true });

/** Those of `ids` (a Set) that may be changed. */
export const editable = (sheet, ids) => sheet.items.filter((i) => ids.has(i.id) && canEditItem(sheet, i));

export function removeItems(sheet, ids) {
  const gone = new Set(editable(sheet, ids));
  return gone.size ? { ...sheet, items: sheet.items.filter((i) => !gone.has(i)) } : sheet;
}
export const removeItem = (sheet, id) => removeItems(sheet, new Set([id]));

/** Two places this near are the same one, so a drag that comes back is no change. */
const SAME_PLACE = 1e-6;

/**
 * Items moved and / or enlarged together, as layout.js shiftBox() says; locked ones stay. `geoOf`: item → inkGeo() or null.
 * Nothing is written when nothing moves: not even the place of an item whose page has changed.
 */
export function shiftItems(sheet, ids, geoOf, by) {
  const { dx = 0, dy = 0, k = 1 } = by;
  if (Math.abs(dx) < SAME_PLACE && Math.abs(dy) < SAME_PLACE && Math.abs(k - 1) < SAME_PLACE) return sheet;
  const mine = editable(sheet, ids);
  return mine.reduce((s, { id }) => editItem(s, id, (i) => {
    const geo = geoOf(i);
    const { x, y } = shiftBox(itemBox(i, geo), by);
    return moveTo(k === 1 ? i : rescale(i, geo, i.scale * k), geo, { x, y });
  }), sheet);
}

/** Items put at new corners (arrange.js). @param {Map<string, {x: number, y: number}>} places */
export function placeItems(sheet, geoOf, places) {
  return [...places].reduce((s, [id, at]) => editItem(s, id, (i) => {
    const b = itemBox(i, geoOf(i));
    return Math.abs(b.x - at.x) < SAME_PLACE && Math.abs(b.y - at.y) < SAME_PLACE ? i : moveTo(i, geoOf(i), at);
  }), sheet);
}

export const setAllLocked = (sheet, ids, locked) => [...ids].reduce((s, id) => setLocked(s, id, locked), sheet);

/**
 * Items brought up or sent down the stack together. 'forward' / 'back' go past the next item that overlaps, since passing
 * one that doesn't changes nothing to see, or one place when none does. @param {'forward'|'back'|'front'|'bottom'} how
 */
export function restack(sheet, ids, how, boxOf) {
  const mine = new Set(editable(sheet, ids));
  if (!mine.size) return sheet;
  const down = how === 'back' || how === 'bottom';
  const order = down ? [...sheet.items].reverse() : [...sheet.items];
  let limit = order.length; // below the last of them moved, so they keep their order
  for (let i = order.length - 1; i >= 0; i--) {
    const item = order[i];
    if (!mine.has(item)) continue;
    let to = limit - 1;
    if (how === 'forward' || how === 'back') {
      const next = order.findIndex((o, n) => n > i && n < limit && boxesOverlap(boxOf(o), boxOf(item)));
      to = next >= 0 ? next : Math.min(i + 1, limit - 1);
    }
    order.splice(i, 1);
    order.splice(to, 0, item);
    limit = to;
  }
  if (down) order.reverse();
  return order.every((item, i) => item === sheet.items[i]) ? sheet : { ...sheet, items: order };
}

/** How a new item's lines are drawn: as they are at 100 %, and not twice as heavy at 200 %, which fills hatching in. */
export const newLook = () => ({ pressure: 'marked', style: 'fine', profile: profileForStyle('fine'), weight: 1, grow: GROW.between });

/** An item's look: `{ pressure, style, weight, grow }`. A style brings a copy of its profile (`own`: the app's). */
export function setInk(sheet, id, patch, own = null) {
  return editItem(sheet, id, (i) => {
    const ink = { ...i.ink, ...patch };
    if (patch.style) ink.profile = profileForStyle(patch.style, own);
    if (patch.weight != null) ink.weight = Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, patch.weight));
    return { ...i, ink };
  });
}

/** setInk() for several (`ids`: a Set); locked ones and typed words keep theirs. */
export const setInkAll = (sheet, ids, patch, own = null) =>
  editable(sheet, ids).filter((i) => !isWords(i)).reduce((s, i) => setInk(s, i.id, patch, own), sheet);

export const setTitle = (sheet, id, title) => editItem(sheet, id, (i) => ({ ...i, title: String(title || '').trim() }));

/**
 * The title printed under an item (titles.js): `{ number, scale }`, with only what changes, or null to take it off. A new
 * one takes the next number. A scale can be stated only with a length known.
 */
export const setUnder = (sheet, id, patch) => editItem(sheet, id, (i) => {
  if (!patch) return without(i, 'under');
  const under = { number: nextNumber(sheet), scale: false, ...i.under, ...patch };
  return { ...i, under: { ...under, number: String(under.number).trim().slice(0, 6), scale: !!under.scale && !!i.known } };
});

/** The length known in an item (drawing-scale.js knownFrom), or null for none: it is then not to scale. */
export const setKnown = (sheet, id, known) => editItem(sheet, id, (i) => {
  if (known) return { ...i, known };
  const next = without(i, 'known');
  return next.under ? { ...next, under: { ...next.under, scale: false } } : next;
});

/** 'ink' or 'page'. The drawing keeps its place: only the box round it changes. */
export const setCrop = (sheet, id, crop) => editItem(sheet, id, (i) => ({ ...i, crop: crop === 'page' ? 'page' : 'ink' }));

/**
 * What an item shows, changed by `fn` (hide.js). The ink that still shows stays exactly where it is: the place is written
 * down for what showed before, then for what shows now, so the item is right even if its page is gone or turned later.
 */
export const setShown = (sheet, id, ink, fn) => editItem(sheet, id, (i) => {
  const was = settle(i, inkGeo(ink, i));
  const next = fn(was);
  return next === was ? i : settle(next, inkGeo(ink, next));
});

const nextItemId = (sheet) => {
  const used = new Set(sheet.items.map((i) => i.id));
  let n = sheet.items.length + 1;
  while (used.has(`i${n}`)) n++;
  return `i${n}`;
};

/**
 * Something brought in (source.js), on top. The first item fills the margins; later ones come at half that, each a little
 * further down, so none lands exactly on another. `ink`: the source's own (inkOfSource). `at`: its corner instead, for one dropped on the sheet.
 * @returns {{ sheet: object, id: string|null }}
 */
export function addItem(sheet, source, ink, { at = null, title = '' } = {}) {
  if (sheet.frozen) return { sheet, id: null };
  const id = nextItemId(sheet);
  const item = {
    id, source, title: title.trim(), x: 0, y: 0, scale: 1, crop: 'ink', locked: false, shown: null,
    ink: newLook()
  };
  const geo = inkGeo(ink, item);
  const n = sheet.items.length;
  let placed = fitTo(item, geo, drawArea(sheet), n ? 0.5 : 1);
  if (at) placed = moveTo(placed, geo, at);
  else if (n) placed = moveTo(placed, geo, { x: placed.x + ((n - 1) % 6) * 0.5, y: placed.y + ((n - 1) % 6) * 0.5 });
  return { sheet: { ...sheet, items: [...sheet.items, placed] }, id };
}

/** Arial has none of it; a file says what it always did. */
const wordsLook = (source) => (isHand(source) ? newLook() : { ...newLook(), grow: GROW.thickens });

/** Typed words (words.js), at their own size: below the last ones on the sheet, as a title block is built up; the first in the middle. */
export function addWords(sheet, words) {
  if (sheet.frozen) return { sheet, id: null };
  const id = nextItemId(sheet);
  const source = wordsSource(words);
  const area = drawArea(sheet);
  const { w, h } = wordsSize(source);
  const last = sheet.items.filter(isWords).at(-1);
  const box = last && itemBox(last, inkGeo(wordsInk(last.source), last));
  let at = box && { x: box.x, y: box.y + box.h + source.height };
  if (!at || at.y + h > sheetDims(sheet).h || at.x + w > sheetDims(sheet).w) at = { x: (area.x0 + area.x1 - w) / 2, y: (area.y0 + area.y1 - h) / 2 };
  const item = {
    id, source, title: '', ...at, scale: 1, crop: 'page', locked: false, shown: null,
    ink: wordsLook(source)
  };
  return { sheet: { ...sheet, items: [...sheet.items, settle(item, inkGeo(wordsInk(source), item))] }, id };
}

/** The words themselves and how they are set: `{ text, width, height, lines, bold, align, lettering, seed }`, lengths as printed. The corner stays. */
export const setWords = (sheet, id, patch) => editItem(sheet, id, (i) => {
  if (!isWords(i)) return i;
  const { lettering: _, seed: __, ...was } = i.source;
  const source = wordsSource({ ...i.source, width: was.width * i.scale, height: was.height * i.scale, ...patch });
  const next = settle({ ...i, source: { ...was, ...source }, scale: 1, shown: null, ink: isHand(source) === isHandItem(i) ? i.ink : wordsLook(source) }, inkGeo(wordsInk(source), i));
  return same(source, wordsSource(i.source)) && i.scale === 1 ? i : next;
});

const LONGEST_FIELD = 500;

/**
 * The paper: `{ w, h, template, marginIn, spacing, grid }`, `fields` (the caption's words, the title strip's), and
 * `block` (title-block.js). Items keep their inches.
 */
export function setPaper(sheet, patch) {
  if (sheet.frozen) return sheet;
  const next = { ...sheet };
  if (isSide(patch.w)) next.w = patch.w;
  if (isSide(patch.h)) next.h = patch.h;
  if (patch.block) next.block = patch.block;
  if (TEMPLATES.some((t) => t.id === patch.template) && (patch.template !== 'block' || next.block)) next.template = patch.template;
  if (Number.isFinite(patch.marginIn)) next.marginIn = Math.max(0, patch.marginIn);
  next.marginIn = Math.min(next.marginIn, maxMargin(next));
  if (Number.isFinite(patch.spacing)) next.spacing = Math.min(MAX_SPACING, Math.max(0, patch.spacing));
  if (Number.isFinite(patch.grid)) next.grid = Math.min(MAX_GRID, Math.max(MIN_GRID, patch.grid));
  if (patch.fields) next.fields = { ...sheet.fields, ...Object.fromEntries(Object.entries(patch.fields).map(([k, v]) => [k, String(v).slice(0, LONGEST_FIELD)])) };
  // Field by field: a title block is too long to be written out for every letter typed.
  return Object.keys(next).every((k) => next[k] === sheet[k] || (k !== 'block' && same(next[k], sheet[k]))) ? sheet : next;
}

export function renameSheet(sheet, name) {
  const n = String(name || '').trim();
  return sheet.frozen || !n || n === sheet.name ? sheet : { ...sheet, name: n };
}

/**
 * A finished print: the sheet keeps a copy of its pages' ink. `sources`: `{ "<book>/<page>": { strokes, rotation, paper }
 * | null }`, null for a page that is gone (its box stays empty). `letters`: the letter set its handwriting is written with now.
 */
export function freezeSheet(sheet, sources, at, letters = null) {
  if (sheet.frozen) return sheet;
  const pages = {};
  const lines = new Set(sheet.items.map((i) => i.source.kind === 'sketch' && i.source.line));
  for (const item of sheet.items) {
    const key = sourceKey(item);
    if (!key || key in pages) continue;
    const s = sources[key];
    pages[key] = s ? {
      rotation: s.rotation || 0,
      paper: s.paper || null,
      strokes: s.strokes.map(({ id, points, sketch, lineId }) => ({
        id, ...(lines.has(lineId) ? { lineId } : {}), ...(sketch ? { sketch: true } : {}), points
      }))
    } : null;
  }
  const byHand = sheet.items.filter(isHandItem).map((i) => i.source.text);
  return { ...sheet, frozen: { at, pages, ...(byHand.length && letters ? { letters: lettersFor(letters, byHand) } : {}) } };
}

/** `frozen.items`: what its items became while it was frozen (follow.js), as their pages were changed. */
export const unfreezeSheet = (sheet) => (sheet.frozen ? { ...sheet, items: sheet.frozen.items || sheet.items, frozen: null } : sheet);
