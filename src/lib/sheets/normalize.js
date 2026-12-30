/**
 * A sheet file, read and written (pure). Format: docs/SHEETS-SPEC.md "Storage".
 *
 * Later versions add fields, so nothing here is dropped: a missing field gets its default, an unknown one is kept as it
 * is at every level, and a value this version can't act on (a paper past the limits, another template or crop) refuses the whole sheet
 * rather than show it wrong and save it back. An item from a kind of source this version doesn't know is kept, and drawn
 * as an empty box.
 */
import { isSide, defaultMargin, defaultSpacing, DEFAULT_PAPER, DEFAULT_GRID } from './sizes.js';
import { profileForStyle, GROW } from './ink.js';
import { SOURCE_FIELDS, isKnownSource } from './source.js';
import { recleanBlock } from './title-block.js';
import { ALIGNS, LETTERINGS, isHand, isHandItem } from './words.js';
import { areLetters } from './letters.js';

/**
 * 1, or 2 once an item has a title under it: version 1 apps would keep `under` and print the sheet without it, so they
 * must refuse the file. 3 once its title block has words of its own (`block.texts`), for the same reason; 4 once any of its words are
 * in handwriting, which they would print in Arial. A sheet with none of these is still written as 1; one with typed words among its
 * items too, as those show as an empty box. (electron/sheet-store.cjs has the same number.)
 */
export const SHEET_VERSION = 4;
function versionFor(sheet) {
  const items = [...sheet.items, ...(sheet.frozen?.items || [])];
  if (items.some(isHandItem) || sheet.block?.texts?.some(isHand)) return 4;
  return sheet.block?.texts ? 3 : items.some((i) => i.under) ? 2 : 1;
}

/** On paper, when enlarging keeps line widths. */
export const DEFAULT_LINE_MM = 0.5;

export const TEMPLATES = Object.freeze([
  { id: 'margin', label: 'Plain margin' },
  { id: 'caption', label: 'Margin and caption' },
  { id: 'border', label: 'Border' },
  { id: 'strip', label: 'Border and title strip' },
  { id: 'block', label: 'My title block' }
]);

const CROPS = ['ink', 'page'];
const PRESSURES = ['marked', 'all', 'off'];

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => o[k] !== undefined && o[k] !== null;

class Refused extends Error {
  constructor(reason, message) {
    super(message);
    this.reason = reason;
  }
}
const damaged = (what) => { throw new Refused('damaged', `This sheet’s file is damaged (${what}). It is left as it is.`); };
const newer = (what) => { throw new Refused('newer', `This sheet uses ${what} this version of the app doesn’t know. Update the app to open it.`); };

/** A field's value, its default when absent; a value of the wrong kind means the file is damaged. */
function field(o, k, dflt, ok) {
  if (!has(o, k)) return dflt;
  if (!ok(o[k])) damaged(k);
  return o[k];
}
const isText = (v) => typeof v === 'string';
const isBool = (v) => typeof v === 'boolean';
const isNumber = Number.isFinite;
const isPositive = (v) => Number.isFinite(v) && v > 0;
const isIds = (v) => Array.isArray(v) && v.every(isText);
const isPoint = (v) => isObject(v) && isNumber(v.x) && isNumber(v.y);
const isKnown = (v) => isObject(v) && isPoint(v.a) && isPoint(v.b) && isPositive(v.feet) && (v.a.x !== v.b.x || v.a.y !== v.b.y);
const isRoom = (v) => isObject(v) && ['left', 'top', 'right', 'bottom'].every((k) => isNumber(v[k]) && v[k] >= 0);
const isShown = (v) => isObject(v) && ['x0', 'y0', 'x1', 'y1'].every((k) => isNumber(v[k])) && v.x1 > v.x0 && v.y1 > v.y0;

function readInk(raw) {
  const pressure = field(raw, 'pressure', 'marked', isText);
  if (!PRESSURES.includes(pressure)) newer('a pressure setting');
  const style = field(raw, 'style', 'fine', isText);
  const grow = field(raw, 'grow', GROW.thickens, (v) => isBool(v) || isText(v));
  if (!Object.values(GROW).includes(grow)) newer('a way to enlarge lines');
  return {
    ...raw,
    pressure,
    style,
    profile: { ...field(raw, 'profile', profileForStyle(style), isObject) },
    weight: field(raw, 'weight', 1, isPositive),
    grow
  };
}

/** Typed words, on the sheet or in its title block. */
function checkWords(raw, what) {
  if (!isObject(raw) || !isText(raw.text) || !isPositive(raw.width) || !isPositive(raw.height)) damaged(what);
  if (!Number.isInteger(raw.lines) || raw.lines < 1 || !isBool(raw.bold) || !isText(raw.align)) damaged(what);
  if (!ALIGNS.includes(raw.align) || (has(raw, 'lettering') && !LETTERINGS.includes(raw.lettering))) newer('a way to set text');
  if (isHand(raw) && !Number.isInteger(raw.seed)) damaged(what);
  return raw;
}
function readBlockText(raw) {
  checkWords(raw, 'its title block');
  if (!isPoint(raw) || !isPositive(raw.scale)) damaged('its title block');
  return isHand(raw) ? { ...raw, ink: readInk(field(raw, 'ink', {}, isObject)), lineWidthMm: field(raw, 'lineWidthMm', DEFAULT_LINE_MM, isPositive) } : raw;
}

/** A known kind has all it needs; another is kept as it is. */
function readSource(raw) {
  if (!isObject(raw) || !isText(raw.kind)) damaged('an item’s source');
  if (raw.kind === 'text') return checkWords(raw, 'an item’s words');
  if (!isKnownSource(raw)) return raw;
  if (!has(raw, 'book') || !has(raw, 'page')) damaged('an item’s page');
  for (const k of SOURCE_FIELDS[raw.kind]) if (!(k === 'ids' ? isIds : isText)(raw[k])) damaged(`an item’s ${k}`);
  return { ...raw, book: String(raw.book), page: String(raw.page) };
}

function readItem(raw, seen) {
  if (!isObject(raw) || !isText(raw.id) || !raw.id || seen.has(raw.id)) damaged('an item');
  seen.add(raw.id);
  const source = readSource(raw.source);
  const crop = field(raw, 'crop', 'ink', isText);
  if (!CROPS.includes(crop)) newer('a crop');
  const item = {
    ...raw,
    source,
    x: field(raw, 'x', 0, isNumber),
    y: field(raw, 'y', 0, isNumber),
    scale: field(raw, 'scale', 1, isPositive),
    crop,
    locked: field(raw, 'locked', false, isBool),
    title: field(raw, 'title', '', isText),
    shown: field(raw, 'shown', null, isShown),
    ink: readInk(field(raw, 'ink', {}, isObject))
  };
  field(raw, 'known', null, isKnown);
  if (has(raw, 'under')) {
    const under = field(raw, 'under', null, isObject);
    item.under = { ...under, number: field(under, 'number', '', isText), scale: field(under, 'scale', false, isBool) };
  }
  field(raw, 'hidden', null, isIds);
  field(raw, 'only', null, isIds);
  return item;
}

function readItems(list) {
  const seen = new Set();
  return list.map((i) => readItem(i, seen));
}

/** A title block, its drawing cleaned as when it was brought in. */
function readBlock(raw) {
  const what = 'its title block';
  if (!isObject(raw) || !isText(raw.svg) || !isRoom(raw.room) || !isPositive(raw.w) || !isPositive(raw.h)) damaged(what);
  if (!Array.isArray(raw.viewBox) || raw.viewBox.length !== 4 || !raw.viewBox.every(isNumber)) damaged(what);
  field(raw, 'from', null, isText);
  const texts = field(raw, 'texts', [], Array.isArray).map(readBlockText);
  if (texts.some(isHand) && !areLetters(raw.letters)) damaged(what);
  return { ...raw, ...(has(raw, 'texts') ? { texts } : {}), name: field(raw, 'name', '', isText), svg: recleanBlock(raw) ?? damaged(what) };
}

function readFrozen(raw) {
  if (!isObject(raw) || !isObject(raw.pages)) damaged('its frozen ink');
  for (const p of Object.values(raw.pages)) if (p !== null && (!isObject(p) || !Array.isArray(p.strokes))) damaged('its frozen ink');
  field(raw, 'letters', null, areLetters);
  return has(raw, 'items') ? { ...raw, items: readItems(field(raw, 'items', [], Array.isArray)) } : raw;
}

/**
 * @param {string|object} input  the file's text, or its parsed JSON
 * @returns {{ ok: true, sheet: object } | { ok: false, reason: 'damaged'|'newer', message: string }}
 */
export function readSheet(input) {
  try {
    let raw = input;
    if (typeof input === 'string') {
      try { raw = JSON.parse(input); } catch { damaged('it isn’t JSON'); }
    }
    if (!isObject(raw) || !Number.isInteger(raw.version) || raw.version < 1) damaged('no version');
    if (raw.version > SHEET_VERSION) newer('a format');
    if (!isPositive(raw.w) || !isPositive(raw.h)) damaged('its paper size');
    if (!isSide(raw.w) || !isSide(raw.h)) newer('a paper size');
    const template = field(raw, 'template', 'margin', isText);
    if (!TEMPLATES.some((t) => t.id === template)) newer('a template');
    if (template === 'block' && !has(raw, 'block')) damaged('its title block');
    return {
      ok: true,
      sheet: {
        ...raw,
        name: field(raw, 'name', 'Untitled sheet', isText),
        template,
        fields: { ...field(raw, 'fields', {}, isObject) },
        marginIn: field(raw, 'marginIn', defaultMargin(raw), (v) => isNumber(v) && v >= 0),
        spacing: field(raw, 'spacing', defaultSpacing(raw), (v) => isNumber(v) && v >= 0),
        grid: field(raw, 'grid', DEFAULT_GRID, isPositive),
        lineWidthMm: field(raw, 'lineWidthMm', DEFAULT_LINE_MM, isPositive),
        ...(has(raw, 'block') ? { block: readBlock(raw.block) } : {}),
        frozen: has(raw, 'frozen') ? readFrozen(raw.frozen) : null,
        items: readItems(field(raw, 'items', [], Array.isArray))
      }
    };
  } catch (err) {
    if (err instanceof Refused) return { ok: false, reason: err.reason, message: err.message };
    throw err;
  }
}

export function newSheet({ name, w = DEFAULT_PAPER.w, h = DEFAULT_PAPER.h }) {
  return readSheet({ version: 1, name: String(name || '').trim() || 'Untitled sheet', w, h, template: 'caption' }).sheet;
}

/** The caption's words ('' = none). */
export const captionOf = (sheet) => (sheet.template === 'caption' && typeof sheet.fields.caption === 'string' ? sheet.fields.caption.trim() : '');

/** A file id: "s", the time, and some chance (electron/sheet-store.cjs SHEET_ID_RE). */
export function newSheetId(now = Date.now(), random = Math.random) {
  return `s${now.toString(36)}${Math.floor(random() * 36 ** 4).toString(36).padStart(4, '0')}`;
}

/** The sheet as its file's text: easy to read, with an item's stroke ids, each frozen stroke as in a PageDoc, and each letter it keeps, on one line. */
export function serializeSheet(sheet) {
  // These are written as marks, then swapped in. A mark holds a control character JSON always escapes in real text.
  const lines = [];
  const oneLine = (v) => { lines.push(JSON.stringify(v)); return `\u0001${lines.length - 1}`; };
  const short = (o, keys) => ({ ...o, ...Object.fromEntries(keys.filter((k) => Array.isArray(o[k])).map((k) => [k, oneLine(o[k])])) });
  const write = (list) => list.map((item) => ({ ...short(item, ['hidden', 'only']), source: short(item.source, ['ids']) }));
  const items = write(sheet.items);
  const kept = (o) => (o.letters ? { letters: { ...o.letters, letters: Object.fromEntries(Object.entries(o.letters.letters).map(([ch, list]) => [ch, oneLine(list)])) } } : {});
  const frozen = sheet.frozen && { ...sheet.frozen, ...kept(sheet.frozen), ...(sheet.frozen.items ? { items: write(sheet.frozen.items) } : {}), pages: Object.fromEntries(Object.entries(sheet.frozen.pages)
    .map(([key, p]) => [key, p && { ...p, strokes: p.strokes.map(oneLine) }])) };
  const block = sheet.block ? { block: { ...sheet.block, ...kept(sheet.block) } } : {};
  const text = JSON.stringify({ ...sheet, ...block, version: versionFor(sheet), items, frozen }, null, 2);
  return `${text.replace(/"\\u0001(\d+)"/g, (_, i) => lines[i])}\n`;
}
