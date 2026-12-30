/** The sheet on the screen: ink no finer than shows (ink.js), the pictures it is made of (picture.js), and the list's cards. */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { prepareInk, inkPaths, pathsKey, screenDetail, profileForStyle, INK_UNITS } from '../sheets/ink.js';
import { drawInk } from '../sheets/ink-draw.js';
import { partSeen, pictureOf, pictureAt, stillGood } from '../sheets/picture.js';
import { inkGeo, itemBox } from '../sheets/layout.js';
import { cardSvg, cardSize } from '../sheets/card.js';
import { sheetSvgFile } from '../sheets/html.js';
import { newSheet } from '../sheets/normalize.js';

const wave = (id, x0 = 0, extra = {}) => ({ id, sketch: true, points: Array.from({ length: 60 }, (_, i) => [x0 + i * 0.4, 20 + Math.sin(i / 3), 1000 + i, 80 + 400 * Math.abs(Math.sin(i / 4))]), ...extra });
const look = (over = {}) => ({ pressure: 'all', style: 'fine', profile: profileForStyle('fine'), weight: 1, grow: true, ...over });
const ink = prepareInk([wave('a'), wave('b', 30), { id: 'dot', points: [[5, 5]] }]);
const item = { id: 'i1', source: { kind: 'page', book: '1211', page: '17' }, x: 2, y: 3, scale: 2, crop: 'ink', ink: look() };
const runs = (paths) => paths.reduce((n, p) => n + p.d.split('M').length - 1, 0);

describe('ink for the screen', () => {
  it('is coarser the smaller it shows, and as printed from about 1.7 times print size on', () => {
    expect([10, 25.4, 40, 96, 150, 600].map(screenDetail)).toEqual([0.5, 1, 2, 4, 8, 8]);
    const at = [1, 2, 4, 8].map((d) => runs(inkPaths(ink, item, 0.4, d)));
    expect(at[0]).toBeLessThan(at[3] / 2);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(at[3]).toBe(runs(inkPaths(ink, item, 0.4)));
  });
  it('leaves what is printed alone, whatever was looked at before', () => {
    const print = inkPaths(ink, item, 0.4);
    for (const d of [0.5, 1, 2, 4, 8]) inkPaths(ink, item, 0.4, d);
    expect(inkPaths(ink, item, 0.4)).toEqual(print);
    expect(pathsKey(item, 0.4)).not.toBe(pathsKey(item, 0.4, 8));
  });
  it('keeps every stroke, its ends, and a plain line’s width', () => {
    const plain = { ...item, ink: look({ pressure: 'off' }) };
    const [rough, print] = [inkPaths(ink, plain, 0.4, 1), inkPaths(ink, plain, 0.4)];
    expect(runs(rough)).toBe(3);
    expect(rough[0].width).toBeCloseTo(print[0].width, 2);
    const starts = (paths) => paths.flatMap((p) => p.d.match(/M[^lc]*/g)).sort();
    expect(starts(rough)).toEqual(starts(print));
  });
  it('comes in pieces that say where they are, so what is out of sight can be passed over', () => {
    const far = prepareInk([wave('a'), wave('z', 400)]);
    const paths = inkPaths(far, { ...item, scale: 4 }, 0.4, 8);
    expect(new Set(paths.map((p) => p.reach)).size).toBeGreaterThan(1);
    for (const p of paths) expect(p.reach.x1 - p.reach.x0).toBeLessThan(30);
  });
});

describe('drawing it', () => {
  afterEach(() => vi.unstubAllGlobals());
  /** The line widths drawn at `perUnit`, px. */
  const px = (weight, perUnit) => {
    vi.stubGlobal('Path2D', class {});
    const out = [];
    const ctx = { setTransform: (k) => { ctx.k = k; }, stroke: () => out.push(ctx.lineWidth * ctx.k) };
    drawInk(ctx, { ink, item: { ...item, scale: 0.4, ink: look({ weight }) }, lineWidthMm: 0.5, detail: 1, color: '#000', box: { x0: 0, y0: 0, x1: 99, y1: 99 }, perUnit });
    return out;
  };
  it('lets no line fade away, and leaves those that show as they are', () => {
    const small = px(0.25, 0.9);
    expect(Math.min(...small)).toBeCloseTo(0.12, 6);
    expect(Math.max(...px(1, 0.9))).toBeGreaterThan(1.5 * Math.max(...small)); // the weights can still be told apart
    expect(Math.min(...px(0.25, 60))).toBeGreaterThan(0.12);
  });
});

describe('the pictures of the ink', () => {
  const geo = inkGeo(ink, item);
  const what = { item, geo, lineWidthMm: 0.4 };
  const pane = { w: 800, h: 600 };
  const box = itemBox(item, geo);

  it('takes in the whole item with its lines when it fits, and nothing when it is out of sight', () => {
    const part = partSeen(what, { z: 30, x: 10, y: 10 }, pane);
    expect(part.x0).toBeLessThan(geo.x0);
    expect(part.x1).toBeGreaterThan(geo.x1);
    expect(partSeen(what, { z: 30, x: -5000, y: 0 }, pane)).toBeNull();
  });
  it('holds no more than the pane and its margin however far in', () => {
    const view = { z: 600, x: -box.x * 600 - 200, y: -box.y * 600 };
    const pic = pictureOf(item, geo, partSeen(what, view, pane, 0.4), view.z, 1);
    expect(pic.w).toBeLessThanOrEqual(800 * 1.8 + 2);
    expect(pic.h).toBeLessThanOrEqual(600 * 1.8 + 2);
  });
  it('lies on whole screen px at its own size, also at 150%', () => {
    const view = { z: 31.7, x: 0, y: 0 };
    const pic = pictureOf(item, geo, partSeen(what, view, pane), view.z, 1.5);
    const at = pictureAt(pic, item, geo, view.z);
    expect(at.k).toBeCloseTo(1, 9);
    for (const v of [at.x * 1.5, at.y * 1.5]) expect(v).toBeCloseTo(Math.round(v), 6);
    expect(stillGood(pic, item, geo, partSeen(what, view, pane), view.z, 1.5)).toBe(true);
    expect(stillGood(pic, item, geo, partSeen(what, view, pane), view.z, 1)).toBe(false);
  });
  it('follows a move and a resize before the next one is there', () => {
    const pic = pictureOf(item, geo, partSeen(what, { z: 40, x: 0, y: 0 }, pane), 40, 1);
    const was = pictureAt(pic, item, geo, 40);
    const moved = pictureAt(pic, { ...item, x: 3 }, geo, 40);
    expect([moved.x - was.x, moved.y - was.y, moved.k]).toEqual([expect.closeTo(40, 6), 0, 1]);
    const larger = { ...item, scale: 4 };
    expect(pictureAt(pic, larger, geo, 40).k).toBeCloseTo(2, 9);
    expect(stillGood(pic, larger, geo, null, 40, 1)).toBe(true); // out of sight: nothing to draw
    expect(stillGood(pic, larger, geo, partSeen({ ...what, item: larger }, { z: 40, x: 0, y: 0 }, pane), 40, 1)).toBe(false);
  });
  it('is asked for again once a pan shows what it lacks', () => {
    const view = { z: 600, x: -box.x * 600, y: -box.y * 600 };
    const pic = pictureOf(item, geo, partSeen(what, view, pane, 0.4), 600, 1);
    const good = (dx) => stillGood(pic, item, geo, partSeen(what, { ...view, x: view.x + dx }, pane), 600, 1);
    expect([good(0), good(-300), good(-400)]).toEqual([true, true, false]);
  });
  it('puts a line’s ink where the path has it', () => {
    const pic = pictureOf(item, geo, partSeen(what, { z: 40, x: 0, y: 0 }, pane), 40, 1);
    const at = pictureAt(pic, item, geo, 40);
    const s = ink.strokes[0];
    const x = at.x + (s.xy[0] / INK_UNITS - pic.box.x0) * pic.perUnit;
    expect(x).toBeCloseTo((box.x + (s.xy[0] / INK_UNITS - geo.x0) * (box.w / (geo.x1 - geo.x0))) * 40, 6);
  });
});

describe('a card in the list', () => {
  const sheet = { ...newSheet({ name: 'Two', w: 17, h: 11 }), items: [item, { ...item, id: 'i2', x: 9 }] };
  it('shows every item of the sheet, far lighter than the file', () => {
    const svg = cardSvg(sheet, () => ink);
    expect(svg.match(/<g transform="matrix/g)).toHaveLength(2);
    expect(svg).toContain('width="150" height="97"');
    expect(svg.length).toBeLessThan(sheetSvgFile(sheet, () => ink).length / 2);
  });
  it('leaves out what cannot be drawn', () => {
    expect(cardSvg(sheet, (i) => (i.id === 'i1' ? ink : null)).match(/<g transform="matrix/g)).toHaveLength(1);
    expect(cardSize({ w: 22, h: 24 })).toEqual({ w: 138, h: 150 });
  });
});
