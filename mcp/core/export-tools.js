/**
 * export_sketch (v4.12.0): sketches (or any line's ink, or a whole page) as report-ready
 * SVG, real size or resized, built by export-svg.js.
 *
 * Where it goes:
 *   - With SMARTPEN_EXPORT_DIR set, each SVG (and, with png_dpi, a PNG beside it) is
 *     written there, optionally in a sub-folder. The only files this server ever writes,
 *     and never inside the data folder: the export folder may not be in it, and every
 *     file path is checked again. New names never replace a file unless `overwrite`.
 *   - `inline` (the default when no export folder is set) returns the SVG markup in the
 *     reply, for an HTML report or artifact, capped at INLINE_MAX_CHARS per call.
 * The PageDocs are only read.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Store, bookName } from './store.js';
import { readOrientations, readAliases } from './sidecars.js';
import { requireBookKey, requirePageId } from './paths.js';
import { reportSvg, checkColor } from './export-svg.js';
import { svgToPng } from './render.js';
import { rotationFor } from '../../src/lib/page-orientation.js';
import { isKindLine, lineScanText } from '../../src/lib/line-kinds.js';
import { isTrustworthyTranscript } from '../../src/lib/viewer/ink-text.js';

export const EXPORT_LIMITS = Object.freeze({
  items: 20,                 // sketches per call
  inlineChars: 40000,        // SVG markup per reply (~10-13k tokens)
  minDpi: 72, maxDpi: 600,
  maxPngEdge: 8000           // px
});

const text = (t) => ({ type: 'text', text: t });
const fail = (msg) => ({ content: [text(`Error: ${msg}`)], isError: true });

function inside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * The export folder from SMARTPEN_EXPORT_DIR, or null when unset.
 * Throws when it is the data folder or inside it.
 */
export function resolveExportDir(root, env = process.env) {
  const raw = env.SMARTPEN_EXPORT_DIR;
  if (!raw || !String(raw).trim()) return null;
  const dir = path.resolve(String(raw).trim());
  if (inside(path.resolve(root), dir)) throw new Error(`SMARTPEN_EXPORT_DIR (${dir}) is inside the data folder; choose a folder outside it`);
  return dir;
}

/** A file-name-safe slug: letters, digits, . _ - and spaces made dashes; at most 80 chars. */
export function slug(s) {
  const out = String(s || '').normalize('NFKD').replace(/[^\w.\- ]+/g, '').trim()
    .replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^[.-]+|[.-]+$/g, '').slice(0, 80);
  return out || 'sketch';
}

/** `folder`: one or more plain segments ("Report 12/figures"), never `..` or absolute. */
function subFolder(base, folder) {
  if (folder == null || folder === '') return base;
  const parts = String(folder).split(/[\\/]+/).filter(Boolean);
  if (!parts.length || parts.some((p) => p === '.' || p === '..' || !/^[\w .\-]+$/.test(p))) {
    throw new Error(`Invalid folder "${folder}": plain names only (letters, digits, space, . _ -), no ..`);
  }
  return path.join(base, ...parts);
}

function writeAtomic(file, data) {
  const tmp = `${file}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, data);
  try { fs.renameSync(tmp, file); } catch (e) { try { fs.unlinkSync(tmp); } catch { /* gone */ } throw e; }
}

/** `base.svg`, or with overwrite off and the name taken, `base-2.svg`, `base-3.svg`, … (checked across both extensions). */
function freeName(dir, base, exts, overwrite) {
  const taken = (b) => exts.some((x) => fs.existsSync(path.join(dir, `${b}${x}`)));
  if (overwrite || !taken(base)) return base;
  for (let i = 2; i < 1000; i++) if (!taken(`${base}-${i}`)) return `${base}-${i}`;
  throw new Error(`Too many files named ${base} in ${dir}`);
}

/**
 * @param {string} root  data folder (read-only)
 * @param {{ exportDir?: string|null }} [opts]
 */
export function createExportTools(root, { exportDir = null } = {}) {
  const store = new Store(root);

  /** One requested item → its strokes, label and default file name, or { error }. */
  function resolveItem(it, aliases, orientations) {
    const book = requireBookKey(it.book);
    const page = requirePageId(it.page);
    const doc = store.getPage(book, page);
    if (!doc) return { error: `No page ${book}/${page}` };
    const nb = bookName(aliases, book);
    const where = `${nb} p.${page}`;
    const rotation = rotationFor(orientations, book, page);
    const ink = (doc.strokes || []).filter((s) => s && !s.textless);
    if (it.line == null || it.line === '') {
      return { book, page, rotation, strokes: ink, label: where, title: where, base: `${slug(nb)}-p${page}`, warn: '' };
    }
    const lines = (doc.transcript && doc.transcript.lines) || [];
    const n = Number(String(it.line).replace(/^#/, ''));
    if (!Number.isInteger(n) || n < 1 || n > lines.length) return { error: `No line #${it.line} on ${book}/${page} (it has ${lines.length})` };
    const line = lines[n - 1];
    const kind = isKindLine(line);
    const name = kind ? (line.text || 'Sketch') : line.text;
    const warn = !kind && !isTrustworthyTranscript(doc)
      ? 'stroke-to-line links on this page are unreliable, so this may not be all of the line\'s ink' : '';
    return {
      book, page, rotation, strokes: ink.filter((s) => s.lineId === line.id),
      label: `${where} #${n} ${kind ? lineScanText(line) : `"${line.text}"`}`, title: name,
      base: `${slug(nb)}-p${page}-${slug(name)}`, warn
    };
  }

  function export_sketch(args) {
    const items = Array.isArray(args.sketches) ? args.sketches : [];
    if (!items.length) throw new Error('sketches: give at least one { book, page, line }');
    if (items.length > EXPORT_LIMITS.items) throw new Error(`At most ${EXPORT_LIMITS.items} sketches per call`);
    checkColor(args.color);
    const wantPng = args.png_dpi != null;
    const dpi = wantPng ? Number(args.png_dpi) : null;
    if (wantPng && (!Number.isFinite(dpi) || dpi < EXPORT_LIMITS.minDpi || dpi > EXPORT_LIMITS.maxDpi)) {
      throw new Error(`png_dpi must be ${EXPORT_LIMITS.minDpi} to ${EXPORT_LIMITS.maxDpi}`);
    }
    if (wantPng && !exportDir) throw new Error('png_dpi writes a PNG file, which needs an export folder: set SMARTPEN_EXPORT_DIR in the MCP registration');
    const inline = args.inline != null ? !!args.inline : !exportDir;
    if (args.folder && !exportDir) throw new Error('folder needs an export folder: set SMARTPEN_EXPORT_DIR in the MCP registration');

    let dir = null;
    if (exportDir) {
      dir = subFolder(exportDir, args.folder);
      if (inside(path.resolve(root), dir)) throw new Error('That folder is inside the data folder');
      fs.mkdirSync(dir, { recursive: true });
    }

    const aliases = readAliases(root);
    const orientations = readOrientations(root);
    const rows = [];
    const inlineBlocks = [];
    let inlineUsed = 0;
    const style = {
      widthMm: args.width_mm, heightMm: args.height_mm, scale: args.scale, lineMm: args.line_mm,
      padMm: args.padding_mm, color: args.color, background: args.background
    };

    for (const it of items) {
      const r = resolveItem(it || {}, aliases, orientations);
      if (r.error) { rows.push({ error: r.error }); continue; }
      const out = reportSvg(r.strokes, { ...style, rotation: r.rotation, title: r.title });
      if (!out) { rows.push({ sketch: r.label, error: 'no ink linked to it' }); continue; }
      const row = {
        sketch: r.label, size_mm: `${out.widthMm} x ${out.heightMm}`, drawn_mm: `${out.naturalMm.w} x ${out.naturalMm.h}`,
        scale: out.scale, line_mm: out.lineMm, strokes: out.strokes,
        ...(out.pressureStrokes ? { pressure_strokes: out.pressureStrokes } : {}),
        ...(r.rotation ? { rotation: r.rotation } : {}),
        svg_chars: out.svg.length
      };
      if (dir) {
        const base = freeName(dir, it.name ? slug(it.name) : r.base, wantPng ? ['.svg', '.png'] : ['.svg'], !!args.overwrite);
        const svgFile = path.join(dir, `${base}.svg`);
        if (inside(path.resolve(root), svgFile)) throw new Error('Refusing to write inside the data folder');
        writeAtomic(svgFile, out.svg);
        row.file = svgFile;
        if (wantPng) {
          const px = Math.round((out.widthMm / 25.4) * dpi);
          const pxH = Math.round((out.heightMm / 25.4) * dpi);
          if (Math.max(px, pxH) > EXPORT_LIMITS.maxPngEdge) {
            row.png_skipped = `${px} x ${pxH} px is over ${EXPORT_LIMITS.maxPngEdge} px; lower png_dpi or the size`;
          } else {
            // A transparent SVG still gets a white PNG: Word and most viewers expect one.
            const p = svgToPng(out.svg, px);
            const pngFile = path.join(dir, `${base}.png`);
            writeAtomic(pngFile, p.png);
            row.png = pngFile;
            row.png_px = `${p.width} x ${p.height}`;
          }
        }
      }
      if (inline) {
        if (inlineUsed + out.svg.length <= EXPORT_LIMITS.inlineChars) {
          inlineUsed += out.svg.length;
          inlineBlocks.push(text(`<!-- ${r.label} -->\n${out.svg}`));
          row.inline = true;
        } else {
          row.inline = false;
          row.inline_skipped = `${out.svg.length} chars would pass this reply's ${EXPORT_LIMITS.inlineChars}-char cap`
            + (dir ? '; use the file' : '; export fewer at once, or set SMARTPEN_EXPORT_DIR to get files');
        }
      }
      if (r.warn) row.note = r.warn;
      rows.push(row);
    }

    const ok = rows.filter((r) => !r.error).length;
    const head = `${ok} of ${items.length} exported`
      + (dir ? ` to ${dir}` : '')
      + (inline ? `${dir ? ';' : ''} SVG markup below` : '')
      + '. SVG units are mm on the paper; width/height are the output size, so it scales cleanly in Word, Inkscape or a browser '
      + '(an inline <svg> in HTML can be sized with CSS width and height:auto).';
    return { content: [text(`${head}\n${JSON.stringify(rows, null, 1)}`), ...inlineBlocks], ...(ok ? {} : { isError: true }) };
  }

  const tools = { export_sketch };
  return Object.fromEntries(Object.entries(tools).map(([name, fn]) => [name, (args = {}) => {
    try { return fn(args || {}); } catch (e) { return fail(e.message); }
  }]));
}
