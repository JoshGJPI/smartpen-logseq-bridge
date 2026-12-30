/** Borders, titles, known lengths, drawing scales and Measure. */
import { describe, it, expect } from 'vitest';
import * as D from '../sheets/drawing-scale.js';
import * as E from '../sheets/edits.js';
import { squareTo, inkPointNear, distanceText, scaledItemAt } from '../sheets/measure.js';
import { titleSvg, scaleLine, nextNumber, titleBox } from '../sheets/titles.js';
import { fitText, textWidth } from '../sheets/text.js';
import { frameSvg } from '../sheets/frame.js';
import { sheetHtml, tiledHtml, sheetSvgFile, pictureArea } from '../sheets/html.js';
import { newSheet, readSheet, serializeSheet, TEMPLATES } from '../sheets/normalize.js';
import { COMMON_SIZES, commonDims, sheetDims, drawArea, borderOf } from '../sheets/sizes.js';
import { prepareInk } from '../sheets/ink.js';
import { inkGeo, itemBox, onSheet, toInk, rescale, moveTo, isInside, withUnder, unionBox, shiftBox } from '../sheets/layout.js';
import { prepareSnap, snapMove } from '../sheets/snap.js';
import { tidyPlaces, alignPlaces } from '../sheets/arrange.js';
import { NCODE_INCH } from '../print/print-layout.js';

const strokes = [{ id: 'dim', points: [[10, 10], [20, 10], [40, 10]] }, { id: 'wall', points: [[10, 20], [10, 60]] }];
const ink = prepareInk(strokes);
const src = { kind: 'page', book: '1', page: '1' };
const sheetWith = (over = {}, fn = (s) => s) => fn(E.addItem(E.setPaper(newSheet({ name: 'S', w: 36, h: 24 }), { template: 'strip', ...over }), src, ink).sheet);
const calibrated = () => sheetWith({}, (s) => E.setKnown(s, 'i1', D.knownFrom({ x: 10, y: 10 }, { x: 40, y: 10 }, 12.5)));
const it1 = (s) => s.items[0];
const atScale = (s, paper) => E.editItem(s, 'i1', (i) => rescale(i, inkGeo(ink, i), D.enlargementFor(i, paper)));

describe('feet and inches', () => {
  it.each([["12'-6\"", 12.5], ["12' 6 1/2\"", 12 + 6.5 / 12], ["12'6\"", 12.5], ["12.5'", 12.5], ['12 ft 6 in', 12.5], ['12 feet', 12], ['8"', 8 / 12], ['8 1/2 in', 8.5 / 12], ['12', 12], ['12’-6”', 12.5], [".5'", 0.5], ["0'-9\"", 0.75]])('%s', (t, v) => {
    expect(D.parseFeet(t)).toBeCloseTo(v, 9);
  });
  it.each(['', '12-6', '1/2', 'x', '0', '-5\'', '-5"', "12'-14\"", "12.5'-6\"", "0'", '1e3', '12 m'])('refuses %s', (t) => { expect(D.parseFeet(t)).toBeNull(); });
  it('writes them as jpi-tools does', () => {
    expect([12.5, 0.5, 0, 11.999, 5, 2 + 6.5 / 12, -1.5].map((v) => D.formatFeet(v))).toEqual(["12'-6\"", '6"', '0"', "12'-0\"", "5'-0\"", "2'-6 1/2\"", "-1'-6\""]);
  });
});

describe('drawing scale', () => {
  it('comes from the marked length and survives moving, resizing, hiding and turning the page', () => {
    const s = calibrated();
    const paper = D.scaleOf(it1(s));
    expect(paper).toBeCloseTo((30 * NCODE_INCH * it1(s).scale) / 12.5, 9);
    const half = E.editItem(s, 'i1', (i) => moveTo(rescale(i, inkGeo(ink, i), i.scale / 2), inkGeo(ink, i), { x: 3 }));
    expect(D.scaleOf(it1(half))).toBeCloseTo(paper / 2, 9);
    const hidden = E.setShown(s, 'i1', ink, (i) => ({ ...i, hidden: ['dim'] }));
    expect(D.scaleOf(it1(hidden))).toBe(paper);
    for (const rotation of [0, 90, 180, 270]) {
      const turned = prepareInk(strokes, { rotation });
      const [a, , b] = [0, 2, 4].map((k) => ({ x: turned.strokes[0].xy[k] / 100, y: turned.strokes[0].xy[k + 1] / 100 }));
      const known = D.knownFrom(a, b, 12.5, rotation);
      expect(known).toEqual(it1(s).known); // the same points of the page, whichever way it lay
      expect(D.knownPoints(known, rotation)[1].x).toBeCloseTo(b.x, 3);
    }
  });
  it('goes to every standard scale exactly', () => {
    for (const d of D.DRAWING_SCALES) {
      const s = atScale(calibrated(), d.paper);
      if (it1(s).scale < 40 && it1(s).scale > 0.05) expect(D.standardScale(D.scaleOf(it1(s)))).toBe(d);
    }
    const s = atScale(calibrated(), 0.5);
    expect(30 * NCODE_INCH * it1(s).scale).toBeCloseTo(6.25, 9); // 12'-6" at 1/2" = 1'-0"
  });
  it('has jpi-tools’ scales by its names', () => {
    const names = D.DRAWING_SCALES.map((d) => d.label);
    for (const n of ['1/64', '1/32', '1/16', '1/8', '1/4', '1/2', '3/4', '1', '1-1/2', '3', '12']) expect(names).toContain(`${n}" = 1'-0"`);
  });
  it('says what it is, or about', () => {
    expect([0.5, 0.1875, 1.5, 0.05, 3 / 64, 0.23, 1 / 128, 0.025].map(D.scaleText)).toEqual(['1/2" = 1\'-0"', '3/16" = 1\'-0"', '1-1/2" = 1\'-0"', '1" = 20\'', '3/64" = 1\'-0"', '0.23" = 1\'-0"', '1/128" = 1\'-0"', '1" = 40\'']);
    expect(D.aboutScale(0.19)).toBe('about 0.19" = 1\'-0", near 3/16" = 1\'-0"');
  });
  it('resizing snaps to scales with a known length, to percentages without', () => {
    const s = calibrated();
    const steps = D.resizeSteps(it1(s)).map((k) => k * D.scaleOf(it1(s)));
    expect(steps.some((p) => Math.abs(p - 0.5) < 1e-9)).toBe(true);
    expect(D.resizeSteps({ scale: 2 })).toContain(0.5);
  });
  it('two points that say nothing are refused, and so is an edit of a locked or frozen item', () => {
    expect(D.knownFrom({ x: 1, y: 1 }, { x: 1.1, y: 1 }, 5)).toBeNull();
    expect(D.knownFrom({ x: 1, y: 1 }, { x: 9, y: 1 }, 0)).toBeNull();
    const locked = E.setLocked(sheetWith(), 'i1', true);
    const known = D.knownFrom({ x: 1, y: 1 }, { x: 9, y: 1 }, 5);
    expect(E.setKnown(locked, 'i1', known)).toBe(locked);
    expect(E.setUnder(locked, 'i1', {})).toBe(locked);
    const frozen = E.freezeSheet(sheetWith(), {}, 'now');
    expect(E.setKnown(frozen, 'i1', known)).toBe(frozen);
    expect(E.setUnder(frozen, 'i1', {})).toBe(frozen);
    expect(E.setPaper(frozen, { fields: { title: 'x' } })).toBe(frozen);
  });
});

describe('titles', () => {
  const titled = (scale) => E.setUnder(E.setTitle(atScale(calibrated(), 0.75), 'i1', 'Bag <detail>'), 'i1', { scale });
  it('NTS until switched on; the half-size print states its own scale', () => {
    expect(scaleLine(it1(titled(false)))).toBe('SCALE: NTS');
    expect(scaleLine(it1(titled(true)))).toBe('SCALE: 3/4" = 1\'-0" (APPROX.)');
    expect(sheetHtml(titled(true), () => ink)).toContain('SCALE: 3/4&quot; = 1\'-0&quot; (APPROX.)');
    expect(sheetHtml(titled(true), () => ink, 0.5)).toContain('SCALE: 3/8&quot; = 1\'-0&quot; (APPROX.)');
    expect(tiledHtml(titled(true), () => ink)).toContain('SCALE: 3/4&quot;');
    expect(sheetSvgFile(titled(true), () => ink)).toContain('BAG &lt;DETAIL&gt;');
  });
  it('a scale needs a known length, and goes with it', () => {
    expect(it1(E.setUnder(sheetWith(), 'i1', { scale: true })).under).toEqual({ number: '1', scale: false });
    const s = E.setKnown(titled(true), 'i1', null);
    expect(it1(s)).not.toHaveProperty('known');
    expect(it1(s).under.scale).toBe(false);
  });
  it('numbers go on from the largest', () => {
    const s = E.setUnder(E.setUnder(E.addItem(sheetWith(), src, ink).sheet, 'i1', { number: '7' }), 'i2', {});
    expect(s.items[1].under.number).toBe('8');
    expect(nextNumber(s)).toBe('9');
    expect(it1(E.setUnder(s, 'i1', null))).not.toHaveProperty('under');
  });
  it('a file with one is refused by apps that would leave it out, and only that one', () => {
    expect(JSON.parse(serializeSheet(calibrated())).version).toBe(1);
    const text = serializeSheet(titled(true));
    expect(JSON.parse(text).version).toBe(2);
    expect(it1(readSheet(text).sheet)).toEqual(it1(titled(true)));
    expect(JSON.parse(serializeSheet(E.freezeSheet(titled(true), {}, 'now'))).version).toBe(2);
    for (const bad of [{ under: 1 }, { under: { number: 1 } }, { known: { a: { x: 1, y: 1 }, b: { x: 1, y: 1 }, feet: 2 } }, { known: { a: { x: 1, y: 1 }, b: { x: 2, y: 1 }, feet: 0 } }]) {
      expect(readSheet({ version: 1, w: 18, h: 24, items: [{ id: 'a', source: src, ...bad }] })).toMatchObject({ ok: false, reason: 'damaged' });
    }
  });
  it('is in a picture of the item, and its room counts in gaps, Tidy up and the margins but not in lining up', () => {
    const s = titled(true);
    const area = pictureArea(s, () => ink, new Set(['i1']));
    expect(area.y + area.h).toBeCloseTo(titleBox(it1(s), itemBox(it1(s), inkGeo(ink, it1(s)))).y + 0.55, 9);
    const b = withUnder({ x: 2, y: 2, w: 3, h: 3 }, 0.55);
    const ctx = prepareSnap({ others: [b], dims: { w: 36, h: 24 }, area: { x0: 1, y0: 1, x1: 35, y1: 23 }, spacing: 1, grid: 0.5 });
    const o = { reach: 0.2, on: { objects: false, spacing: true, sheet: false, grid: false } };
    expect(snapMove(ctx, { x: 2, y: 6.6, w: 3, h: 3 }, o).dy).toBeCloseTo(-0.05, 9); // 5 + 0.55 + 1
    const box = { x: 2, y: 9, w: 3, h: 3 };
    const above = prepareSnap({ others: [box], dims: { w: 36, h: 24 }, area: { x0: 1, y0: 1, x1: 35, y1: 23 }, spacing: 1, grid: 0.5 });
    expect(snapMove(above, { ...b, y: 4.5 }, o).dy).toBeCloseTo(-0.05, 9); // its title, then the gap: 9 − 1 − 0.55 − 3
    const places = tidyPlaces([{ id: 'a', box: b }, { id: 'b', box: { x: 2, y: 9, w: 3, h: 3 } }], { x0: 1, y0: 1, x1: 5, y1: 23 }, 1);
    expect(places.get('b').y).toBeCloseTo(1 + 3.55 + 1, 9);
    expect(isInside({ ...b, y: 0.5 }, { x0: 0, y0: 0, x1: 9, y1: 4 })).toBe(false);
    expect(alignPlaces([{ id: 'a', box: b }], 'bottom', { x0: 0, y0: 0, x1: 9, y1: 9 }).get('a').y).toBeCloseTo(9 - 3.55, 9);
    expect(alignPlaces([{ id: 'a', box: b }, { id: 'b', box }], 'bottom', null).get('a').y).toBeCloseTo(9, 9);
    expect(unionBox([b, { x: 0, y: 0, w: 1, h: 1 }])).toEqual({ x: 0, y: 0, w: 5, h: 5, under: expect.closeTo(0.55, 9) });
    expect(shiftBox(b, { k: 2, ax: 2, ay: 2 }).under).toBe(0.55);
  });
});

describe('border and title strip', () => {
  it('leaves room to draw on every size, both ways up', () => {
    const odd = [[4, 4], [4, 100], [5, 7], [7.3, 22.5], [100, 100]].map(([short, long]) => ({ short, long }));
    for (const size of [...COMMON_SIZES, ...odd]) for (const wide of [true, false]) for (const { id: template } of TEMPLATES.filter((t) => t.id !== 'block')) {
      const s = E.setPaper(newSheet({ name: 'S', ...commonDims(size, wide) }), { template });
      const a = drawArea(s);
      const { w, h } = sheetDims(s);
      expect(Math.min(a.x1 - a.x0, a.y1 - a.y0)).toBeGreaterThan(Math.min(w, h) * 0.3);
      if (template === 'strip') expect(borderOf(s).y1 - borderOf(s).y0).toBeGreaterThan(8 * (borderOf(s).x1 - borderOf(s).strip) / 3); // the boxes fit
    }
  });
  it('is where it should be, binding at the left, with the words escaped', () => {
    const s = E.setPaper(sheetWith(), { fields: { project: '1234-005 A & B', title: 'x'.repeat(80), number: 'S-501' } });
    expect(borderOf(s)).toEqual({ x0: 1.5, y0: 0.75, x1: 35.25, y1: 23.25, strip: 32.25 });
    expect(drawArea(s)).toEqual({ x0: 2, y0: 1.25, x1: 31.75, y1: 22.75 });
    const f = frameSvg(s);
    expect(f).toContain('<rect x="1500" y="750" width="33750" height="22500"/>');
    expect(f).toContain('1234-005 A &amp; B');
    expect(E.setPaper(s, { template: 'margin' }).marginIn).toBe(s.marginIn);
    expect(frameSvg(E.setPaper(s, { template: 'margin' }))).toBe('');
  });
  it('sets long words smaller, never past the edge', () => {
    for (const t of ['x'.repeat(200), 'A long project name that takes several lines, and then some more of them', 'S-501.10B', '漢字'.repeat(9)]) {
      const f = fitText(t, { width: 2.7, size: 0.26, bold: true, lines: 3 });
      expect(f.lines.length).toBeLessThanOrEqual(3);
      for (const l of f.lines) expect(textWidth(l, f.size, true)).toBeLessThanOrEqual(2.7 + 1e-9);
      expect(f.lines.join(' ')).toBe(t);
    }
    expect(fitText('  ', { width: 1, size: 1 }).lines).toEqual([]);
  });
  it('on Letter pages the frame is there once', () => {
    const html = tiledHtml(sheetWith({ fields: { number: 'S-501' } }), () => ink);
    expect(html.match(/S-501/g)).toHaveLength(1);
    expect(html.match(/<use href="#words"/g).length).toBe(html.match(/<div>/g).length);
  });
});

describe('measure', () => {
  const s = atScale(calibrated(), 0.5);
  const item = it1(s);
  const geo = inkGeo(ink, item);
  const placed = [{ item, ink, geo, box: itemBox(item, geo) }];
  const on = (x, y) => onSheet(item, geo, { x, y });
  it('takes the nearest ink, ends first', () => {
    const end = on(40, 10);
    expect(inkPointNear(placed, { x: end.x + 0.05, y: end.y - 0.05 }, 0.1)).toEqual({ x: expect.closeTo(end.x, 9), y: expect.closeTo(end.y, 9) });
    expect(inkPointNear(placed, { x: end.x + 0.2, y: end.y }, 0.1)).toBeNull();
    expect(toInk(item, geo, end.x, end.y).x).toBeCloseTo(40, 9);
  });
  it('says sheet inches, and about how long that is', () => {
    const [a, b] = [on(10, 10), on(40, 10)];
    expect(distanceText(a, b, scaledItemAt(placed, a, b))).toEqual({ length: '6 1/4" · about 12\'-6"', across: '6 1/4" · about 12\'-6"', down: '0" · about 0"' });
    expect(distanceText(a, b).length).toBe('6 1/4"');
    expect(scaledItemAt(placed, a, { x: 35, y: 23 })).toBeNull();
  });
  it('Shift goes straight across or down', () => {
    expect(squareTo({ x: 0, y: 0 }, { x: 5, y: 1 })).toEqual({ x: 5, y: 0 });
    expect(squareTo({ x: 0, y: 0 }, { x: 1, y: -5 })).toEqual({ x: 0, y: -5 });
  });
});
