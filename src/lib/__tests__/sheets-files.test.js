/** A sheet as files: PDF documents, Letter pages, SVG, PNG. */
import { describe, it, expect } from 'vitest';
import { inflateSync } from 'node:zlib';
import { sheetHtml, sheetSvgFile, tiledHtml, pictureArea } from '../sheets/html.js';
import { planTiles, tilesOf, TILE_MARGIN } from '../sheets/tiles.js';
import { encodePng, pixelSize, rowsOf, DPI_CHOICES } from '../sheets/png.js';
import { prepareInk } from '../sheets/ink.js';
import { addItem } from '../sheets/edits.js';
import { newSheet } from '../sheets/normalize.js';
import { COMMON_SIZES } from '../sheets/sizes.js';

const ink = prepareInk([{ id: 'a', points: [[10, 10], [20, 14], [30, 10]] }, { id: 'b', points: [[10, 60], [30, 60]] }]);
const src = { kind: 'page', book: '1', page: '1' };
const one = addItem({ ...newSheet({ name: 'A & B', w: 18, h: 24 }), caption: 'title' }, src, ink).sheet;
const two = addItem(one, src, ink).sheet;
const inkOf = () => ink;

describe('PDF', () => {
  it('half size halves the page and the picture, not the drawing', () => {
    const [full, half] = [sheetHtml(one, inkOf), sheetHtml(one, inkOf, 0.5)];
    expect(full).toContain('@page{size:18in 24in');
    expect(half).toContain('@page{size:9in 12in');
    expect(half).toContain('viewBox="0 0 18000 24000" width="9in" height="12in"');
    expect(half.match(/<g .*<\/g>/s)[0]).toBe(full.match(/<g .*<\/g>/s)[0]);
  });
});

describe('Letter pages', () => {
  it('cover every size, cuts meeting', () => {
    for (const s of [...COMMON_SIZES, { short: 4, long: 100 }, { short: 7.3, long: 22.5 }]) for (const dims of [{ w: s.short, h: s.long }, { w: s.long, h: s.short }]) {
      const plan = planTiles(dims);
      const tiles = tilesOf(dims, plan);
      expect(tiles).toHaveLength(plan.across * plan.down);
      // On the sheet: where each piece begins and ends after cutting.
      const row = tiles.slice(0, plan.across).map((t) => t.cutsX.map((x) => x - TILE_MARGIN + t.x));
      const col = tiles.filter((t) => t.col === 0).map((t) => t.cutsY.map((y) => y - TILE_MARGIN + t.y));
      for (const [pieces, length] of [[row, dims.w], [col, dims.h]]) {
        expect(pieces[0][0]).toBeCloseTo(0, 9);
        expect(pieces.at(-1)[1]).toBeCloseTo(length, 9);
        pieces.slice(1).forEach((p, i) => expect(p[0]).toBeCloseTo(pieces[i][1], 9));
        pieces.forEach(([a, b]) => expect(b).toBeGreaterThan(a));
      }
    }
  });
  it('one page is enough for a small area', () => expect(planTiles({ w: 7, h: 9 })).toMatchObject({ across: 1, down: 1 }));
  it('each page holds only the strokes that reach it', () => {
    const html = tiledHtml(one, inkOf);
    const pages = html.split('<div>').slice(1);
    const { across, down } = planTiles({ w: 18, h: 24 });
    expect(pages).toHaveLength(across * down);
    expect(pages.some((p) => !p.includes('stroke-width="') || !/matrix/.test(p))).toBe(true);
    expect(pages.filter((p) => /matrix/.test(p)).length).toBeGreaterThan(1);
    expect(html).toContain('A &amp; B · across 1 of');
  });
});

describe('SVG', () => {
  it('is well formed and true to size, with or without paper', () => {
    const svg = sheetSvgFile(one, inkOf);
    expect(svg).toMatch(/^<\?xml/);
    expect(svg).toContain('viewBox="0 0 18000 24000" width="18in" height="24in"');
    expect(svg).toContain('fill="#fff"');
    expect(sheetSvgFile(one, inkOf, { paper: false })).not.toContain('<rect');
    expect(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });
  it('only the chosen items: their ink with its line width, no caption', () => {
    const only = new Set(['i2']);
    const a = pictureArea(two, inkOf, only);
    expect(a.w / a.h).toBeGreaterThan(20 / 50);
    expect(a.h).toBeGreaterThan(10); // half of the 20 inches inside the margins, and the line's width
    const svg = sheetSvgFile(two, inkOf, { only });
    expect(svg.match(/matrix/g)).toHaveLength(1);
    expect(svg).not.toContain('<text');
    expect(pictureArea(two, () => null, only)).toBeNull();
  });
});

describe('PNG', () => {
  const read = (png) => {
    const v = new DataView(png.buffer);
    const chunks = [];
    for (let o = 8; o < png.length;) {
      const n = v.getUint32(o);
      chunks.push({ type: String.fromCharCode(...png.slice(o + 4, o + 8)), data: png.slice(o + 8, o + 8 + n) });
      o += 12 + n;
    }
    return chunks;
  };
  const band = (w) => (y, rows) => {
    const px = new Uint8ClampedArray(w * rows * 4);
    for (let i = 0; i < w * rows; i++) px.set([i + y * w, 0, 0, 255 - (i + y * w)], i * 4);
    return px;
  };
  it('has the size, resolution and pixels, whatever the bands', async () => {
    for (const bandRows of [1, 2, 9]) {
      const done = [];
      const c = read(await encodePng({ w: 3, h: 5, dpi: 300, band: band(3), bandRows, onProgress: (p) => done.push(p) }));
      expect(c.map((x) => x.type).filter((t, i, a) => t !== a[i - 1])).toEqual(['IHDR', 'pHYs', 'IDAT', 'IEND']);
      expect([...c[0].data]).toEqual([0, 0, 0, 3, 0, 0, 0, 5, 8, 0, 0, 0, 0]);
      expect(new DataView(c[1].data.buffer).getUint32(0)).toBe(11811);
      const raw = inflateSync(Buffer.concat(c.filter((x) => x.type === 'IDAT').map((x) => x.data)));
      expect([...raw]).toEqual([0, 0, 1, 2, 0, 3, 4, 5, 0, 6, 7, 8, 0, 9, 10, 11, 0, 12, 13, 14]);
      expect(done.at(-1)).toBe(1);
    }
  });
  it('transparent: black with the ink’s alpha', () => expect([...rowsOf(Uint8ClampedArray.of(0, 0, 0, 40, 0, 0, 0, 0), 1, true)]).toEqual([0, 0, 40, 0, 0, 0]));
  it('a band that fails is a failure, not a file', async () => {
    await expect(encodePng({ w: 1, h: 2, dpi: 100, bandRows: 1, band: (y) => { if (y) throw new Error('no memory'); return new Uint8ClampedArray(4); } })).rejects.toThrow('no memory');
  });
  it('sizes are exact, and too large is said', () => {
    expect(pixelSize({ w: 18, h: 24 }, 300)).toEqual({ w: 5400, h: 7200, ok: true });
    expect(pixelSize({ w: 24, h: 36 }, 600).ok).toBe(true);
    expect(pixelSize({ w: 36, h: 48 }, 600).ok).toBe(false);
    expect(pixelSize({ w: 5.001, h: 0 }, 100)).toMatchObject({ w: 501, h: 1 });
    for (const s of COMMON_SIZES) expect(DPI_CHOICES.filter((d) => pixelSize({ w: s.short, h: s.long }, d).ok).length).toBeGreaterThan(4);
  });
});
