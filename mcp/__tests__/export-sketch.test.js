// @vitest-environment node
/**
 * export_sketch (v4.12.0): report SVGs in mm, resized, rotated by the stored turn, with a
 * printable line weight; files only in the export folder, never the data folder.
 * Synthetic data only.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writePage } from '../__fixtures__/app-side.js';
import { createExportTools, resolveExportDir, slug, EXPORT_LIMITS } from '../core/export-tools.js';
import { reportSvg, outputScale, lineWeight, checkColor, simplify, MIN_LINE_MM, MAX_LINE_MM } from '../core/export-svg.js';
import { NCODE_SCALE } from '../../src/lib/viewer/page-svg.js';

const T = new Date(2026, 7, 4, 9, 30).getTime();
const stroke = (n, pts, extra = {}) => ({ id: `s${T + n}`, startTime: T + n, endTime: T + n + 100, lineId: null, points: pts, ...extra });
const sk = (id, text) => ({ id, kind: 'sketch', text, indentLevel: 1, parentId: null, checked: null, yBounds: null, bounds: null });
const line = (id, text) => ({ id, text, indentLevel: 0, parentId: null, checked: null, yBounds: null });

let root, out, tools;
beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-export-'));
  out = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-export-out-'));
  // A 20 x 10 Ncode-unit drawing linked to the sketch line, plus a text line and a Not text scribble.
  writePage(root, '3017', '124', [
    stroke(1, [[10, 10, T, 300], [30, 10, T + 10, 300]], { lineId: 'FP' }),
    stroke(2, [[10, 20, T, 300], [30, 20, T + 10, 600]], { lineId: 'FP', sketch: true }),
    stroke(3, [[10, 40], [15, 41]], { lineId: 'A' }),
    stroke(4, [[50, 50], [60, 60]], { textless: true }),
  ], [line('A', 'Site visit'), sk('FP', 'Floor plan <east>')]);
  fs.writeFileSync(path.join(root, 'pages', '_orientation.json'), JSON.stringify({ version: 1, pages: { '3017/131': 90 } }));
  writePage(root, '3017', '131', [stroke(10, [[2, 2, T, 300], [22, 2, T, 300], [22, 12, T, 300]], { lineId: 'W' })], [sk('W', 'Weld')]);
  writePage(root, '3017', '140', [stroke(20, [[5, 5], [9, 6]])], [sk('E', 'Empty')]);
  tools = createExportTools(root, { exportDir: out });
});
afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(out, { recursive: true, force: true });
});

const rowsOf = (r) => JSON.parse(r.content[0].text.split('\n').slice(1).join('\n'));
const svgAttr = (svg, a) => Number((svg.match(new RegExp(`<svg[^>]* ${a}="([\\d.]+)mm"`)) || [])[1]);

describe('reportSvg', () => {
  const ink = [stroke(1, [[10, 10], [30, 10]]), stroke(2, [[10, 20], [30, 20]])];

  it('is real size in mm by default: the ink box plus padding', () => {
    const r = reportSvg(ink, { padMm: 0 });
    expect(r.naturalMm.w).toBeCloseTo(20 * NCODE_SCALE, 1);
    expect(r.naturalMm.h).toBeCloseTo(10 * NCODE_SCALE, 1);
    expect(svgAttr(r.svg, 'width')).toBeCloseTo(r.naturalMm.w, 1);
    expect(r.svg).toMatch(/viewBox="0 0 47.4 23.7"/);
    expect(r.svg).not.toMatch(/transform|clip-path|<rect/);   // just the ink
  });

  it('resizes to width_mm, to fit both, or by scale', () => {
    expect(reportSvg(ink, { padMm: 0, widthMm: 100 }).widthMm).toBe(100);
    const both = reportSvg(ink, { padMm: 0, widthMm: 100, heightMm: 20 });
    expect(both.heightMm).toBe(20);
    expect(both.widthMm).toBeCloseTo(40, 0);
    expect(reportSvg(ink, { padMm: 0, scale: 2 }).widthMm).toBeCloseTo(2 * 20 * NCODE_SCALE, 0);
  });

  it('refuses scale with a width, a non-positive size and an oversized sheet', () => {
    const natural = { w: 50, h: 25 };
    expect(() => outputScale(natural, { scale: 2, widthMm: 10 })).toThrow(/not both/);
    expect(() => outputScale(natural, { widthMm: 0 })).toThrow(/positive/);
    expect(() => outputScale(natural, { widthMm: 5000 })).toThrow(/most is/);
  });

  it('keeps a printable line when shrunk, and line_mm sets it exactly', () => {
    expect(lineWeight(1)).toBe(1);                          // 0.5 mm as drawn
    const shrunk = reportSvg(ink, { widthMm: 10 });          // scale ~0.19: 0.1 mm as drawn
    expect(shrunk.lineMm).toBeCloseTo(MIN_LINE_MM, 2);
    expect(reportSvg(ink, { widthMm: 10, lineMm: 0.35 }).lineMm).toBeCloseTo(0.35, 2);
    expect(() => lineWeight(1, -1)).toThrow(/line_mm/);
    expect(reportSvg(ink, { scale: 3 }).lineMm).toBeCloseTo(MAX_LINE_MM, 2);   // blown up: no marker lines
  });

  it('simplifies plain strokes within tolerance and keeps the ends', () => {
    const pts = Array.from({ length: 50 }, (_, i) => [i, (i % 2) * 0.01]);   // a wobble far under tolerance
    expect(simplify(pts, 0.05)).toEqual([pts[0], pts[49]]);
    const corner = [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10]];
    expect(simplify(corner, 0.05)).toEqual([[0, 0], [10, 0], [10, 10]]);
    const r = reportSvg([stroke(1, Array.from({ length: 40 }, (_, i) => [10 + i * 0.5, 10]))], { padMm: 0 });
    expect(r.svg).toMatch(/<path d="M0 0l46\.2 0"\/>/);   // 40 collinear points → one move
  });

  it('writes pressure strokes as width runs and drops bogus origin dots', () => {
    const r = reportSvg([stroke(1, [[0, 0], [10, 10, T, 200], [20, 10, T, 800], [30, 12, T, 800]], { sketch: true })]);
    expect(r.pressureStrokes).toBe(1);
    expect(r.svg).toMatch(/stroke-width="[\d.]+"\/>/);
    expect(r.naturalMm.w).toBeLessThan(25 * NCODE_SCALE);   // the origin dot did not widen the box
  });

  it('turns the points for a stored rotation (width and height swap)', () => {
    const r = reportSvg(ink, { padMm: 0, rotation: 90 });
    expect(r.naturalMm.w).toBeCloseTo(10 * NCODE_SCALE, 1);
    expect(r.naturalMm.h).toBeCloseTo(20 * NCODE_SCALE, 1);
    for (const m of r.svg.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)) {   // every stroke starts inside the box
      expect(Number(m[1])).toBeGreaterThanOrEqual(0);
      expect(Number(m[2])).toBeGreaterThanOrEqual(0);
    }
  });

  it('escapes the title, checks colours and returns null with no ink', () => {
    expect(reportSvg(ink, { title: 'A <b> & "c"' }).svg).toContain('<title>A &lt;b&gt; &amp; &quot;c&quot;</title>');
    expect(checkColor('#c00')).toBe('#c00');
    expect(checkColor('navy')).toBe('navy');
    expect(() => checkColor('red" onload="x')).toThrow(/Invalid color/);
    expect(reportSvg([])).toBeNull();
    expect(reportSvg([stroke(1, [[1, 1]])])).toBeNull();
  });
});

describe('export_sketch', () => {
  it('writes one SVG per sketch, named from the notebook, page and label', () => {
    const r = tools.export_sketch({ sketches: [{ book: '3017', page: '124', line: '#2' }], width_mm: 80 });
    expect(r.isError).toBeFalsy();
    const [row] = rowsOf(r);
    expect(row).toMatchObject({ size_mm: expect.stringMatching(/^80 x /), strokes: 2, pressure_strokes: 1 });
    expect(path.dirname(row.file)).toBe(out);
    expect(path.basename(row.file)).toBe('B3017-p124-Floor-plan-east.svg');
    const svg = fs.readFileSync(row.file, 'utf8');
    expect(svg).toMatch(/^<svg xmlns=/);
    expect(svg).toContain('<title>Floor plan &lt;east&gt;</title>');
    expect(r.content).toHaveLength(1);   // a file, no inline markup unless asked
  });

  it('never replaces a file unless overwrite, and uses a given name', () => {
    const a = rowsOf(tools.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2, name: 'fig 1' }] }))[0];
    const b = rowsOf(tools.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2, name: 'fig 1' }] }))[0];
    const c = rowsOf(tools.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2, name: 'fig 1' }], overwrite: true }))[0];
    expect(path.basename(a.file)).toBe('fig-1.svg');
    expect(path.basename(b.file)).toBe('fig-1-2.svg');
    expect(c.file).toBe(a.file);
  });

  it('writes into a sub-folder and adds a PNG at the dpi asked', () => {
    const [row] = rowsOf(tools.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2 }], folder: 'P2026-141 report/figs', width_mm: 50.8, png_dpi: 100 }));
    expect(row.file.startsWith(path.join(out, 'P2026-141 report', 'figs'))).toBe(true);
    expect(fs.readFileSync(row.png).subarray(1, 4).toString()).toBe('PNG');
    expect(row.png_px).toMatch(/^200 x /);
  });

  it('refuses a folder that climbs out, and bad dpi', () => {
    expect(tools.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2 }], folder: '../x' }).content[0].text).toMatch(/Invalid folder/);
    expect(tools.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2 }], png_dpi: 5 }).isError).toBe(true);
  });

  it('uses the page\'s stored rotation', () => {
    const [row] = rowsOf(tools.export_sketch({ sketches: [{ book: '3017', page: '131', line: 1 }], padding_mm: 0, inline: true }));
    expect(row.rotation).toBe(90);
    const [w, h] = row.drawn_mm.split(' x ').map(Number);
    expect(h).toBeGreaterThan(w);
  });

  it('exports a whole page without its Not text ink, and reports lines with no ink', () => {
    const rows = rowsOf(tools.export_sketch({ sketches: [{ book: '3017', page: '124' }, { book: '3017', page: '140', line: 1 }, { book: '3017', page: '999', line: 1 }] }));
    expect(rows[0]).toMatchObject({ strokes: 3 });
    expect(rows[1]).toMatchObject({ error: 'no ink linked to it' });
    expect(rows[2].error).toMatch(/No page/);
  });

  it('returns the markup inline, up to the per-call cap', () => {
    const r = tools.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2 }], inline: true });
    expect(r.content[1].text).toMatch(/<svg xmlns=/);
    expect(EXPORT_LIMITS.inlineChars).toBeGreaterThan(1000);
  });

  it('with no export folder: inline by default, and refuses files', () => {
    const t = createExportTools(root, { exportDir: null });
    const r = t.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2 }] });
    expect(r.content[1].text).toMatch(/<svg/);
    expect(rowsOf(r)[0].file).toBeUndefined();
    expect(t.export_sketch({ sketches: [{ book: '3017', page: '124', line: 2 }], png_dpi: 300 }).content[0].text).toMatch(/SMARTPEN_EXPORT_DIR/);
  });

  it('never takes the data folder, or a folder inside it, as the export folder', () => {
    expect(resolveExportDir(root, {})).toBeNull();
    expect(() => resolveExportDir(root, { SMARTPEN_EXPORT_DIR: root })).toThrow(/inside the data folder/);
    expect(() => resolveExportDir(root, { SMARTPEN_EXPORT_DIR: path.join(root, 'pages', 'x') })).toThrow(/inside the data folder/);
    expect(resolveExportDir(root, { SMARTPEN_EXPORT_DIR: out })).toBe(path.resolve(out));
  });

  it('slugs file names', () => {
    expect(slug('Floor plan: <east>/west')).toBe('Floor-plan-eastwest');
    expect(slug('...')).toBe('sketch');
  });
});
