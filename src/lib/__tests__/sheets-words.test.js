// Typed words on a sheet, and a sheet used as another's title block.
import { describe, it, expect } from 'vitest';
import { newSheet, readSheet, serializeSheet } from '../sheets/normalize.js';
import * as E from '../sheets/edits.js';
import { wordsSource, wordsInk, wordsSvg, wordsSize, WORDS_CHOICES } from '../sheets/words.js';
import { blockFromSheet } from '../sheets/block-from-sheet.js';
import { blockFields, blockSvg, blockPlace } from '../sheets/title-block.js';
import { sheetHtml, sheetSvgFile, tiledHtml, pictureArea } from '../sheets/html.js';
import { inkGeo, itemBox } from '../sheets/layout.js';
import { prepareInk } from '../sheets/ink.js';
import { textWidth } from '../sheets/text.js';

const geoOf = (i) => inkGeo(wordsInk(i.source), i);
const ink = prepareInk([{ id: 's1', points: [[10, 10], [30, 40], [50, 20]] }]);
const page = { kind: 'page', book: '1', page: '1' };
const inkOf = (i) => (i.source.kind === 'text' ? wordsInk(i.source) : ink);
const sheetOf = (o = {}) => newSheet({ name: 'Maker', size: 'archD', landscape: true, ...o });
const withWords = (o, s = sheetOf()) => E.addWords(s, o).sheet;
const sizes = (svg) => [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
const said = (svg) => [...svg.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]);

describe('words on a sheet', () => {
  it('come in at their own size, the first in the middle, the next each below the last', () => {
    let s = sheetOf();
    for (const c of WORDS_CHOICES) s = E.addWords(s, c).sheet;
    const boxes = s.items.map((i) => itemBox(i, geoOf(i)));
    boxes.slice(1).forEach((b, n) => {
      expect(b.x).toBe(boxes[n].x);
      expect(b.y).toBeGreaterThan(boxes[n].y + boxes[n].h);
    });
    const low = E.placeItems(s, geoOf, new Map([[s.items.at(-1).id, { x: 30, y: 23.5 }]]));
    expect(E.addWords(low, {}).sheet.items.at(-1).y).toBeCloseTo(11.88, 1); // no room there: the middle again
    const [first] = s.items;
    const b = itemBox(first, geoOf(first));
    expect(b.x + b.w / 2).toBeCloseTo(18, 5);
    expect(b.w).toBeCloseTo(3, 9);
    expect(b.h).toBeCloseTo(wordsSize(first.source).h, 9);
    expect(first.source).not.toHaveProperty('label');
  });

  it('are moved and enlarged like any item, and set at the size they print', () => {
    let s = withWords({ text: 'A', width: 2, height: 0.25 });
    s = E.shiftItems(s, new Set(['i1']), geoOf, { dx: 1, dy: 0, k: 2, ax: 0, ay: 0 });
    const x = s.items[0].x;
    expect(itemBox(s.items[0], geoOf(s.items[0])).w).toBeCloseTo(4, 9);
    s = E.setWords(s, 'i1', { height: 0.5 });
    expect(s.items[0]).toMatchObject({ x, scale: 1, source: { width: 4, height: 0.5 } });
    expect(sizes(wordsSvg(s.items[0].source, { x: 0, y: 0 }))[0]).toBeCloseTo((0.5 / 0.716) * 1000, 1);
  });

  it('take no change while locked or frozen, and none that is none', () => {
    const s = withWords({ text: 'A' });
    expect(E.setWords(s, 'i1', { text: 'A' })).toBe(s);
    const locked = E.setLocked(s, 'i1', true);
    expect(E.setWords(locked, 'i1', { text: 'B' })).toBe(locked);
    const frozen = E.freezeSheet(s, {}, 'now');
    expect(E.setWords(frozen, 'i1', { text: 'B' })).toBe(frozen);
    expect(E.addWords(frozen, { text: 'B' }).sheet).toBe(frozen);
  });

  it('keep within their limits', () => {
    expect(wordsSource({ width: 0, height: 99, lines: 2.4, align: 'up', text: 'x'.repeat(900) }))
      .toMatchObject({ width: 0.1, height: 12, lines: 2, align: 'left' });
    expect(wordsSource({ text: 'x'.repeat(900) }).text).toHaveLength(500);
    expect(wordsSource({ width: NaN }).width).toBe(3);
  });

  it('are broken over lines, then set smaller; a single line keeps its baseline', () => {
    const src = wordsSource({ text: 'Remodel of the Longview Public Library Annex', width: 2, height: 0.2, lines: 2 });
    const svg = wordsSvg(src, { x: 1, y: 1 });
    expect(said(svg)).toHaveLength(2);
    for (const t of said(svg)) expect(textWidth(t, sizes(svg)[0])).toBeLessThanOrEqual(2000.5);
    const yOf = (text) => wordsSvg({ ...src, lines: 1, text }, { x: 1, y: 1 }).match(/ y="([\d.]+)"/)[1];
    expect(yOf('A')).toBe(yOf(src.text));
  });

  it('are placed by their side, and escaped', () => {
    const at = (align) => wordsSvg(wordsSource({ text: 'a<b', width: 2, align }), { x: 1, y: 0 });
    expect(at('left')).toContain('x="1000"');
    expect(at('center')).toMatch(/x="2000".*text-anchor="middle"/);
    expect(at('right')).toMatch(/x="3000".*text-anchor="end"/);
    expect(at('left')).toContain('a&lt;b');
    expect(wordsSvg(wordsSource({ text: '  ' }), { x: 0, y: 0 })).toBe('');
  });

  it('are in every kind of file, and count in a picture of only them', () => {
    const s = withWords({ text: 'HELLO' }, E.addItem(sheetOf(), page, ink).sheet);
    for (const f of [sheetHtml(s, inkOf), sheetHtml(s, inkOf, 0.5), sheetSvgFile(s, inkOf)]) expect(said(f)).toContain('HELLO');
    expect(tiledHtml(s, inkOf).split('HELLO')).toHaveLength(2); // held once
    const only = new Set(['i2']);
    expect(pictureArea(s, inkOf, only).w).toBeCloseTo(3, 6);
    expect(said(sheetSvgFile(s, inkOf, { only }))).toEqual(['HELLO']);
  });

  it('stay as they are through the file, which stays version 1', () => {
    const s = withWords({ text: '{{title}}', align: 'right' });
    const text = serializeSheet(s);
    expect(JSON.parse(text).version).toBe(1);
    expect(readSheet(text).sheet.items).toEqual(s.items);
  });

  it.each([[{ text: 5 }, 'damaged'], [{ width: 0 }, 'damaged'], [{ lines: 0 }, 'damaged'], [{ align: 'justified' }, 'newer']])('refuses %o', (bad, reason) => {
    const source = { ...wordsSource({ text: 'a' }), ...bad };
    expect(readSheet({ version: 1, items: [{ id: 'a', source }] })).toMatchObject({ ok: false, reason });
  });
});

describe('a sheet as a title block', () => {
  const maker = () => E.shiftItems(withWords({ text: 'NO. {{sheet number}}', width: 3, height: 0.5 }, withWords({ text: '{{project}}', width: 3, lines: 2 }, E.addItem(sheetOf(), page, ink).sheet)),
    new Set(['i2']), geoOf, { dx: 10, dy: 0 });
  const used = (m = maker(), on = sheetOf({ name: 'User' })) => {
    const res = blockFromSheet(m, inkOf, on, 'smaker00');
    expect(res).toMatchObject({ ok: true, leftOut: [] });
    return E.setPaper(on, { block: res.block, template: 'block' });
  };

  it('lies exactly where it lay, asks for its fields and fills them in', () => {
    const m = maker();
    let s = used(m);
    expect(s.block).toMatchObject({ name: 'Maker', from: 'smaker00', w: 36, h: 24 });
    expect(blockPlace(s)).toEqual({ x: 0, y: 0, w: 36, h: 24 });
    expect(blockFields(s.block).map((f) => f.id)).toEqual(['project', 'number']);
    s = E.setPaper(s, { fields: { project: 'Library & Annex', number: 'S1.1' } });
    const svg = blockSvg(s);
    expect(said(svg)).toEqual(['Library &amp; Annex', 'NO. S1.1']);
    const own = said(sheetSvgFile(m, inkOf));
    expect(own).toEqual(['{{project}}', 'NO. {{sheet number}}']); // the maker itself prints them as typed
    // The ink: the same path, in the same units.
    const d = (t) => t.match(/ d="(M[^"]+)"/)[1];
    expect(d(svg)).toBe(d(sheetSvgFile(m, inkOf)));
    expect(sheetHtml(s, inkOf)).toContain('NO. S1.1');
  });

  it('fits a long name into its box, and prints nothing for an empty field', () => {
    const s = E.setPaper(used(), { fields: { project: 'A very long name for a project that needs several lines of a title block' } });
    const lines = said(blockSvg(s));
    expect(lines).toHaveLength(3); // two of them, and "NO."
    expect(said(blockSvg(used()))).toEqual(['NO.']);
  });

  it('is a copy, kept whole in a file older apps refuse', () => {
    const s = used();
    const text = serializeSheet(s);
    expect(JSON.parse(text).version).toBe(3);
    const back = readSheet(text).sheet;
    expect(back.block).toEqual(s.block);
    expect(blockSvg(back)).toBe(blockSvg(s));
    const doc = JSON.parse(text);
    doc.block.texts[0].align = 'later';
    expect(readSheet(doc)).toMatchObject({ ok: false, reason: 'newer' });
    doc.block.texts = [{ text: 'x' }];
    expect(readSheet(doc)).toMatchObject({ ok: false, reason: 'damaged' });
  });

  it('may be words alone, or ink alone (then any app can show it)', () => {
    const words = used(withWords({ text: '{{title}}' }));
    expect(readSheet(serializeSheet(words)).sheet.block.texts).toHaveLength(1);
    const drawn = used(E.addItem(sheetOf(), page, ink).sheet);
    expect(drawn.block).not.toHaveProperty('texts');
    expect(JSON.parse(serializeSheet(drawn)).version).toBe(1);
  });

  it('is refused with a reason', () => {
    const why = (m, of = inkOf, on = sheetOf()) => blockFromSheet(m, of, on, 'smaker00').message;
    expect(why(sheetOf())).toMatch(/nothing on it/);
    expect(why(maker(), (i) => (i.id === 'i1' ? null : inkOf(i)))).toMatch(/1 of its items can’t be drawn/);
    expect(why(maker(), inkOf, sheetOf({ size: 'p1824' }))).toMatch(/larger than this sheet/);
    expect(why(used())).toMatch(/title block of its own/);
  });
});
