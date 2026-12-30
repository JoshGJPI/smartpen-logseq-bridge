// Handwritten lettering: a page of letters taken apart, which copy is drawn, words laid out, files, freezing and title blocks.
// Every stroke here is invented.
import { describe, it, expect } from 'vitest';
import { readLetterPage, STANDARD_LAYOUT } from '../sheets/letter-page.js';
import * as L from '../sheets/letters.js';
import { wordsSource, wordsInk, wordsSvg, wordsSize, itemWordsReach } from '../sheets/words.js';
import { newSheet, readSheet, serializeSheet, SHEET_VERSION } from '../sheets/normalize.js';
import * as E from '../sheets/edits.js';
import { blockFromSheet } from '../sheets/block-from-sheet.js';
import { blockSvg, missingInBlock } from '../sheets/title-block.js';
import { sheetHtml, sheetSvgFile, tiledHtml, pictureArea } from '../sheets/html.js';
import { cardSvg } from '../sheets/card.js';
import { inkGeo, itemBox } from '../sheets/layout.js';

/** A page after the layout: each letter a slanted line and, for some, a bar; `at(x, y)` moves every point. */
function letterPage({ at = (x, y) => [x, y], skip = () => false, extra = [] } = {}) {
  const strokes = [];
  let t = 1000;
  const put = (pts, soon) => {
    t += soon ? 100 : 1500;
    strokes.push({ id: `s${t}`, startTime: t, endTime: t + 50, points: pts.map(([x, y], i) => [...at(x, y), t + i, 200 + 100 * i]) });
    t += 50;
  };
  const { first, pitch, groups, extras } = STANDARD_LAYOUT;
  for (const g of groups) {
    [...g.rows].forEach((ch, row) => g.at.forEach((x, copy) => {
      if (ch === ' ' || skip(ch, copy)) return;
      const y = first + row * pitch;
      const w = 0.7 + copy * 0.05;
      if (/[A-Z0-9]/.test(ch)) {
        put([[x - w, y - 2.7], [x, y - 1.2], [x + w, y]]);
        if ('ETH5'.includes(ch)) put([[x - w, y - 2.7], [x, y - 2.65], [x + w, y - 2.7]], true);
      } else if ('gjpqy'.includes(ch)) put([[x - w, y - 1.2], [x, y], [x + w, y + 1]]);
      else if ('bdfhklt'.includes(ch)) put([[x - w, y - 2.5], [x, y - 1], [x + w, y]]);
      else if (/[a-z]/.test(ch)) put([[x - w, y - 1.3], [x, y - 0.6], [x + w, y]]);
      else if ('.,'.includes(ch)) put([[x, y - 0.25], [x, y - 0.1], [x + 0.05, y]]);
      else if (ch === ':') { put([[x, y - 1.6], [x, y - 1.5], [x + 0.05, y - 1.5]]); put([[x, y - 0.2], [x, y - 0.1], [x + 0.05, y]], true); }
      else if ('\'"'.includes(ch)) put([[x, y - 2.6], [x, y - 2.3], [x + 0.05, y - 2]]);
      else if (ch === '_') put([[x - w, y + 0.2], [x, y + 0.25], [x + w, y + 0.2]]);
      else put([[x - w, y - 2.6], [x, y - 1.35], [x + w, y - 0.1]]);
    }));
  }
  for (const { ch, up, spots } of extras) spots.forEach(([x, row], copy) => {
    if (skip(ch, copy)) return;
    const y = first + row * pitch - up;
    put([[x - 0.6, y - 0.3], [x, y - 0.2], [x + 0.6, y - 0.3]]);
    put([[x - 0.6, y + 0.3], [x, y + 0.35], [x + 0.6, y + 0.3]], true);
  });
  extra.forEach((pts) => put(pts));
  return strokes;
}
const read = readLetterPage(letterPage());
const set = { version: 1, made: 'x', from: { book: '1', page: '1' }, cap: read.cap, letters: read.letters };
const partsOf = (r) => Object.fromEntries(Object.entries(r.letters).map(([ch, l]) => [ch, l.map((v) => v.id)]));

describe('a page of letters', () => {
  it('gives every character with its copies, standing on its line', () => {
    expect(read).toMatchObject({ ok: true, absent: [], few: [], astray: 0, specks: 0, cap: 270 });
    expect(Object.keys(read.letters)).toHaveLength(97);
    expect(Object.values(read.letters).every((l) => l.length === 3)).toBe(true);
    const ys = (ch) => read.letters[ch][0].strokes.flatMap((s) => s.xy.filter((_, i) => i % 2));
    expect(Math.max(...ys('A'))).toBe(0);
    expect(Math.max(...ys('g'))).toBeCloseTo(100, -1); // hangs below the line
    expect(Math.max(...ys("'"))).toBeCloseTo(-200, -1); // floats above it
    expect(read.letters.E[0].strokes).toHaveLength(2);
    expect(Math.min(...read.letters.E[2].strokes.flatMap((s) => s.xy.filter((_, i) => i % 2 === 0)))).toBe(0);
    expect(read.letters.A[0].strokes[0].f).toEqual([200, 300, 400]);
  });

  it.each([[1, 1, 3, 6], [1, 1, -4, -7], [1, 1, 0, 2.985], [0.85, 0.85, 5, 5], [1.25, 1.25, -12, -9], [1, 0.8, 2, 8]])('is found at another size and place: × %d, %d, moved %d, %d', (kx, ky, dx, dy) => {
    const r = readLetterPage(letterPage({ at: (x, y) => [x * kx + dx, y * ky + dy] }));
    expect(partsOf(r)).toEqual(partsOf(read));
  });

  it('reads the signs beside the columns, and the letters the same without them', () => {
    const signs = [...'=≈~+;*$%'];
    for (const ch of signs) expect(read.letters[ch].map((v) => v.strokes.length)).toEqual([2, 2, 2]);
    const ys = (ch) => read.letters[ch][0].strokes.flatMap((s) => s.xy.filter((_, i) => i % 2));
    expect(Math.max(...ys('='))).toBeCloseTo(-85, -1); // floats
    expect(Math.max(...ys('$'))).toBe(0); // stands on its line
    const bare = readLetterPage(letterPage({ skip: (ch) => signs.includes(ch) }));
    expect(bare).toMatchObject({ ok: true, absent: signs, astray: 0 });
    expect(bare.letters).toEqual(Object.fromEntries(Object.entries(read.letters).filter(([ch]) => !signs.includes(ch))));
  });

  it('leaves a heading and scribbles aside, and specks beside a letter', () => {
    const r = readLetterPage(letterPage({ extra: [[[14, 9], [18, 11], [20, 9]], [[22, 9], [30, 11]], [[13, 21], [14, 22]], [[20.5, 50], [20.5, 50.1]]] }));
    expect(r).toMatchObject({ ok: true, astray: 3, specks: 1 });
    expect(partsOf(r)).toEqual(partsOf(read));
  });

  it('says which characters are absent, short of copies, or unlike the others', () => {
    const r = readLetterPage(letterPage({ skip: (ch, copy) => ch === '@' || (ch === 'Q' && copy === 1) }));
    expect(r).toMatchObject({ absent: ['@'], few: ['Q'] });
    expect(r.letters).not.toHaveProperty('@');
    const strokes = letterPage();
    const bar = strokes.findIndex((s) => s.id === read.letters.E[1].id) + 1;
    const lone = readLetterPage(strokes.filter((_, i) => i !== bar));
    expect(lone.letters.E.map((v) => v.doubt)).toEqual([undefined, 'parts', undefined]);
  });

  it('refuses a page that is something else', () => {
    expect(readLetterPage([])).toMatchObject({ ok: false });
    let n = 7;
    const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const notes = Array.from({ length: 1200 }, (_, i) => {
      const [x, y, w, h] = [14 + rnd() * 70, 10 + rnd() * 105, rnd() * 3, rnd() * 3];
      return { id: `s${i}`, startTime: i * 300, endTime: i * 300 + 100, points: [[x, y, 0, 5], [x + w, y + h, 1, 9], [x, y + h, 2, 3]] };
    });
    expect(readLetterPage(notes)).toMatchObject({ ok: false });
  });
});

describe('a letter set', () => {
  it('goes through its file, and is refused when damaged or newer', () => {
    const text = L.serializeLetterSet(set);
    expect(L.readLetterSet(text)).toEqual({ ok: true, set });
    expect(text.split('\n').length).toBeLessThan(110);
    expect(L.readLetterSet('{')).toMatchObject({ ok: false });
    expect(L.readLetterSet(JSON.stringify({ ...set, version: 2 })).message).toMatch(/newer/);
    const bad = structuredClone(set);
    bad.letters.A[0].strokes[0].xy[1] = '"/><script>';
    expect(L.readLetterSet(JSON.stringify(bad)).message).toMatch(/damaged/);
  });

  it('leaves copies out, also after the page is read again', () => {
    const less = L.withVariant(set, 'A', 1, false);
    expect(L.variantsOf(less, 'A')).toHaveLength(2);
    expect(L.keepLeftOut(set, less)).toEqual(less);
    expect(L.withVariant(less, 'A', 1, true)).toEqual(set);
    const none = [0, 1, 2].reduce((s, i) => L.withVariant(s, 'A', i, false), set);
    expect(L.missingLetters('ABBA', none)).toEqual(['A']);
  });

  it('has thick and thin lines over the force the letters were written with', () => {
    const p = L.letterProfile(set);
    expect(p).toMatchObject({ pressureFloor: 200, pressureCeil: 400 });
    expect(L.letterProfile({ letters: {} }).pressureCeil).toBeGreaterThan(0);
  });

  it('writes like signs as one, and names what it lacks', () => {
    expect(L.plainLetters('Øø∅ Φφ ‘a’ “b” – —').join('')).toBe('øøø φφ \'a\' "b" - -');
    expect(L.missingLetters('5% of $5 = é`', set)).toEqual(['é', '`']);
    expect(L.notInSet(set).join('')).toBe('`');
    expect(L.missingLetters('constructor', { cap: 1, letters: {} })).toContain('c');
  });

  it('never uses a copy twice in a row, uses all of them, and is the same every time', () => {
    const run = (seed, text) => { const pick = L.chooser(set, seed); return [...text].map((c) => set.letters[c].indexOf(pick(c))); };
    for (let seed = 1; seed < 60; seed++) {
      const e = run(seed, 'e'.repeat(60));
      expect(e.every((v, i) => !i || v !== e[i - 1])).toBe(true);
      for (let i = 0; i < 60; i += 3) expect([...e.slice(i, i + 3)].sort()).toEqual([0, 1, 2]);
      expect(run(seed, 'e'.repeat(60))).toEqual(e);
    }
    expect(new Set(Array.from({ length: 40 }, (_, s) => run(s + 1, 'bookkeeper').join(''))).size).toBeGreaterThan(30);
    expect(run(5, 'bookkeeperandmore').slice(0, 10)).toEqual(run(5, 'bookkeeper'));
  }, 20000);
  it.each([[1, [0, 0, 0]], [2, [0, 1]]])('makes do with %d copies', (n) => {
    const some = { cap: 1, letters: { e: set.letters.e.slice(0, n) } };
    const pick = L.chooser(some, 3);
    const got = [1, 2, 3, 4].map(() => some.letters.e.indexOf(pick('e')));
    expect(got[0] === got[1]).toBe(n === 1);
    expect(got[0]).toBe(got[2]);
  });
});

const hand = (o = {}) => wordsSource({ text: 'Hello', width: 4, height: 0.25, lettering: 'hand', seed: 3, ...o });
const look = E.newLook();
const draw = (source, o = {}) => wordsSvg(source, { x: 1, y: 2 }, { letters: set, ink: look, ...o });
const letterD = (svg) => [...svg.matchAll(/M[^M"]+/g)].map((m) => m[0]);
const reach = (source, scale = 1) => itemWordsReach({ source, scale, ink: look }, { letters: set }, { x: 0, y: 0 }, { lineWidthMm: 0.5 });

describe('words in handwriting', () => {
  it('are strokes, as high as asked for, with nothing in Arial', () => {
    const svg = draw(hand());
    expect(svg).toContain('stroke-linecap="round"');
    expect(svg).not.toContain('<text');
    const b = reach(hand({ text: 'HI' }));
    expect(b.y).toBeCloseTo(0, 1);
    expect(b.h).toBeCloseTo(0.25, 1);
  });

  it('are not drawn without letters, rather than in Arial', () => {
    expect(wordsSvg(hand(), { x: 0, y: 0 })).toBe('');
  });

  it('keep the copies and places of what was there when more is typed', () => {
    const short = letterD(draw(hand({ text: 'Mississippi' })));
    const long = letterD(draw(hand({ text: 'Mississippi pepper' })));
    expect(long.slice(0, short.length)).toEqual(short);
    expect(draw(hand({ text: 'pepper', seed: 1 }))).not.toBe(draw(hand({ text: 'pepper', seed: 2 })));
    expect(draw(hand())).toBe(draw(hand()));
  });

  it('are broken over lines, set smaller, and lie to their side', () => {
    const long = { text: 'Remodel of the Longview Public Library Annex and Garage', width: 2, height: 0.2 };
    for (const lines of [1, 2, 4]) {
      const b = reach(hand({ ...long, lines }));
      expect(b.w).toBeLessThanOrEqual(2.05);
      expect(b.h).toBeLessThan(wordsSize(hand({ ...long, lines })).h + 0.1);
    }
    expect(reach(hand({ ...long, lines: 4 })).h).toBeGreaterThan(reach(hand({ ...long, lines: 1 })).h * 2);
    const at = (align) => { const b = reach(hand({ align })); return [b.x, b.x + b.w]; };
    expect(at('left')[0]).toBeCloseTo(0, 1);
    expect(at('right')[1]).toBeCloseTo(4, 1);
    expect((at('center')[0] + at('center')[1]) / 2).toBeCloseTo(2, 1);
  });

  it('have lines by widthFactor(): between, by weight, and by pressure', () => {
    const width = (svg) => Number(svg.match(/stroke-width="([\d.]+)"/)[1]) * Number(svg.match(/matrix\(([\d.]+)/)[1]);
    const w = (o, ink = look) => width(draw(hand(o), { ink }));
    expect(w({ height: 1, width: 40 }) / w({ height: 0.25, width: 40 })).toBeCloseTo(2, 1);
    expect(w({}, { ...look, weight: 2 }) / w({})).toBeCloseTo(2, 2);
    expect(draw(hand(), { ink: { ...look, pressure: 'all' } }).match(/<path/g).length).toBeGreaterThan(1);
    expect(draw(hand()).match(/<path/g)).toHaveLength(1);
  });

  it('take what the set lacks from Arial, at a matching size and in its place', () => {
    const svg = draw(hand({ text: 'A`B' }));
    const [, x, size] = svg.match(/<text x="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*>`</);
    expect(Number(size)).toBeCloseTo((0.25 / 0.716) * 1000, 0);
    expect(Number(x)).toBeGreaterThan(1100);
    expect(draw(hand({ text: '<' }), { letters: { cap: 270, letters: {} } })).toContain('&lt;');
  });
});

const geoOf = (i) => inkGeo(wordsInk(i.source), i);
const inkOf = (i) => wordsInk(i.source, set);
const sheetOf = (o = {}, name = 'Maker') => E.addWords(newSheet({ name, w: 18, h: 12 }), { text: 'HELLO', lettering: 'hand', seed: 3, ...o }).sheet;

describe('on a sheet', () => {
  it('is the same drawing on the screen, in every file and in the small picture', () => {
    const s = sheetOf();
    const [item] = s.items;
    const svg = wordsSvg(item.source, itemBox(item, geoOf(item)), { letters: set, ink: item.ink });
    for (const f of [sheetHtml(s, inkOf), sheetHtml(s, inkOf, 0.5), sheetSvgFile(s, inkOf), tiledHtml(s, inkOf)]) expect(f).toContain(svg);
    expect(cardSvg(s, inkOf)).toContain('<path stroke-width');
    const area = pictureArea(s, inkOf, new Set(['i1']));
    expect(area.y).toBeLessThan(itemBox(item, geoOf(item)).y); // half a line above a capital
  });

  it('changes to and from Arial, with its own look and no trace left', () => {
    const arial = sheetOf({ lettering: 'arial' });
    expect(arial.items[0].source).not.toHaveProperty('lettering');
    const s = E.setWords(arial, 'i1', { lettering: 'hand', seed: 9 });
    expect(s.items[0]).toMatchObject({ source: { lettering: 'hand', seed: 9 }, ink: { grow: 'between' }, x: arial.items[0].x });
    const heavy = E.setInk(s, 'i1', { weight: 1.5 });
    expect(E.setWords(heavy, 'i1', { text: 'BYE' }).items[0]).toMatchObject({ source: { seed: 9 }, ink: { weight: 1.5 } });
    expect(E.setWords(s, 'i1', { seed: 10 })).not.toBe(s);
    expect(E.setWords(s, 'i1', { lettering: 'arial' }).items).toEqual(arial.items);
  });

  it('is written as version 4, which only it is, and read back the same', () => {
    expect(SHEET_VERSION).toBe(4);
    expect(JSON.parse(serializeSheet(sheetOf({ lettering: 'arial' }))).version).toBe(1);
    const s = sheetOf();
    const doc = JSON.parse(serializeSheet(s));
    expect(doc.version).toBe(4);
    expect(readSheet(doc).sheet.items).toEqual(s.items);
    doc.items[0].source.lettering = 'brush';
    expect(readSheet(doc)).toMatchObject({ ok: false, reason: 'newer' });
    doc.items[0].source = { ...s.items[0].source, seed: 'x' };
    expect(readSheet(doc)).toMatchObject({ ok: false, reason: 'damaged' });
  });

  it('keeps its letters when frozen: only those it needs, drawn the same', () => {
    const s = E.freezeSheet(sheetOf(), {}, 'now', L.withVariant(set, 'L', 0, false));
    expect(Object.keys(s.frozen.letters.letters)).toEqual(['H', 'E', 'L', 'O']);
    expect(s.frozen.letters.letters.L).toHaveLength(2);
    const text = serializeSheet(s);
    expect(text.split('\n').length).toBeLessThan(120);
    const back = readSheet(text).sheet;
    const from = (letters) => sheetSvgFile(s, (i) => wordsInk(i.source, letters));
    expect(from(back.frozen.letters)).toBe(from(L.withVariant(set, 'L', 0, false)));
    expect(E.unfreezeSheet(back).frozen).toBeNull();
    const doc = JSON.parse(text);
    doc.frozen.letters.letters.H[0].strokes = [];
    expect(readSheet(doc)).toMatchObject({ ok: false, reason: 'damaged' });
  });
});

describe('in a title block', () => {
  const used = (o) => {
    const maker = sheetOf(o);
    const res = blockFromSheet(maker, inkOf, newSheet({ name: 'User', w: 18, h: 12 }), 'smaker00');
    expect(res.ok).toBe(true);
    return { maker, s: E.setPaper(newSheet({ name: 'User', w: 18, h: 12 }), { block: res.block, template: 'block' }) };
  };

  it('lies as it lay on the sheet it was made from', () => {
    const { maker, s } = used();
    expect(Object.keys(s.block.letters.letters)).toEqual(['H', 'E', 'L', 'O']);
    const drawn = sheetSvgFile(maker, inkOf).match(/<g fill="none" stroke="#000"[^>]*matrix.*?<\/g>/)[0];
    expect(blockSvg(s)).toContain(drawn);
  });

  it('writes any field by hand from the letters it holds, whatever the set is later', () => {
    const { s: empty } = used({ text: '{{project}}', width: 3, lines: 2 });
    expect(Object.keys(empty.block.letters.letters)).toHaveLength(97);
    const s = E.setPaper(empty, { fields: { project: 'Quiet Library, 24`36' } });
    const svg = blockSvg(s);
    expect(letterD(svg).length).toBeGreaterThan(15);
    expect(missingInBlock(s)).toEqual(['`']);
    expect(svg).toContain('>`</text>');
    const text = serializeSheet(s);
    expect(JSON.parse(text).version).toBe(4);
    expect(blockSvg(readSheet(text).sheet)).toBe(svg);
    expect(sheetHtml(s, () => null)).toContain(svg);
    expect(letterD(blockSvg(empty))).toHaveLength(0);
    const doc = JSON.parse(text);
    delete doc.block.letters;
    expect(readSheet(doc)).toMatchObject({ ok: false, reason: 'damaged' });
  });

  it('is refused while the letters are not there', () => {
    expect(blockFromSheet(sheetOf(), () => null, sheetOf(), 'smaker00')).toMatchObject({ ok: false });
  });
});
