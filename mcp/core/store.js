/**
 * Node-side page scan and page reads. Read-only: only readdir / stat / readFile.
 *
 * The scan holds summary records and a per-page capture-day histogram (the same
 * shape as `_timeline.json`, built here in memory so the cache file is never
 * needed or touched). PageDocs are parsed once per (mtime, size) and the strokes
 * are dropped again; strokes are loaded lazily by getPage().
 *
 * Records carry the field names of the app's scan records (scan.js
 * metaToRecord: `book`, `page`, `pageId`, `suffix`, `strokeCount`,
 * `transcriptionText`, `tasks`), so lib/ code such as global search and the
 * Tasks view's buildTaskRows() runs on them as-is. `tasks` is built the way the
 * app builds it: main's scan summary (buildTaskSummary, which
 * electron/task-summary.cjs mirrors), normalized as scan.js metaToRecord() does.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pagesDir, pagePath, requireBookKey, requirePageId } from './paths.js';
import { readAliases, readVolumes, readOrientations, readTags, readPaper } from './sidecars.js';
import { parseBookKey, compareBookKeys, BOOK_DIR_RE } from '../../src/lib/volumes.js';
import { dayKey } from '../../src/lib/timeline.js';
import { formatBookName } from '../../src/utils/formatting.js';
import { pageNumberOfId, manifestCoversPage } from '../../src/lib/neo-backgrounds.js';
import { buildTaskSummary, normalizeTaskSummary } from '../../src/lib/tasks.js';
import { mightHaveTaskBoxes } from '../../src/lib/storage/convert-task-boxes.js';
import { isTrustworthyTranscript } from '../../src/lib/viewer/ink-text.js';
import { linkedStrokeCount, textlessStrokeCount } from './transcript-check.js';
import { scopeLinesOf, buildTranscriptionText } from '../../src/lib/tag-scope.js';
import { buildSketchSummary } from '../../src/lib/line-kinds.js';

const PAGE_FILE_RE = /^P(\d+)([a-zA-Z]?)\.json$/;

/** main.cjs buildTranscriptionText(): the text the app's records carry for search. */
function transcriptText(lines) {
  return buildTranscriptionText(lines);
}

/**
 * buildSketchSummary() (main's `sketches`), each with `strokes`: how many strokes are linked to it, and `days`:
 * the sorted local days its own linked strokes were written on (by startTime, as the page's `days`), so a sketch
 * on a page written over several days reports its own day, not the page's span.
 */
function sketchSummaryWithCounts(lines, strokes) {
  const list = buildSketchSummary(lines);
  if (!list.length) return list;
  const n = new Map(list.map((s) => [s.id, { count: 0, days: new Set() }]));
  for (const s of strokes) {
    const e = s && n.get(s.lineId);
    if (!e) continue;
    e.count++;
    const t = Number(s.startTime);
    if (Number.isFinite(t) && t > 0) e.days.add(dayKey(t));
  }
  return list.map((s) => ({ ...s, strokes: n.get(s.id).count, days: [...n.get(s.id).days].sort() }));
}

function summarize(doc, f, st) {
  const strokes = Array.isArray(doc.strokes) ? doc.strokes : [];
  const days = {};
  let first = null, last = null;
  // main.cjs extractCaptureDays(): a positive startTime, filed under its local day.
  for (const s of strokes) {
    const t = Number(s && s.startTime);
    if (!Number.isFinite(t) || t <= 0) continue;
    const k = dayKey(t);
    days[k] = (days[k] || 0) + 1;
    if (first === null || t < first) first = t;
    if (last === null || t > last) last = t;
  }
  const lines = (doc.transcript && doc.transcript.lines) || [];
  const text = transcriptText(lines);
  return {
    book: f.book, page: f.page, pageId: f.pageId, suffix: f.suffix,
    mtimeMs: st.mtimeMs, size: st.size,
    strokes: strokes.length,
    strokeCount: strokes.length,
    days, firstStroke: first, lastStroke: last,
    lastUpdated: (doc.metadata && doc.metadata.lastUpdated) || null,
    lastTranscribed: (doc.transcript && doc.transcript.lastTranscribed) || null,
    lineCount: lines.length,
    transcribed: lines.length > 0,
    transcriptionText: text,
    tasks: normalizeTaskSummary(buildTaskSummary(lines)),
    // Sketch lines (v3.24.0): the app's scan summary, plus each one's stroke count (the MCP has the doc in hand).
    sketches: sketchSummaryWithCounts(lines, strokes),
    taskBoxesInText: mightHaveTaskBoxes(text),  // not converted to tasks yet (the app's Convert task boxes… step)
    // Strokes linked to a transcript line, where the links can be trusted (else null): a page with most of its ink
    // in no line is only partly transcribed (list_pages' `partly`).
    linkedStrokes: lines.length && isTrustworthyTranscript(doc) ? linkedStrokeCount(doc) : null,
    // Strokes left out as Not text (v3.20.0): not counted as ink in no line.
    textlessStrokes: textlessStrokeCount(doc)
  };
}

export class Store {
  constructor(root) {
    this.root = root;
    this.cache = new Map();   // "<book>/<pageId>" -> summary
    this.papers = new Map();  // ncodeBook -> readPaper(), cleared per scan
    this.lines = new Map();   // "<book>/<pageId>" -> { mtimeMs, size, lines }: pages with block corrections only
  }

  /**
   * Lines with ids (`{ id, text, indentLevel }`) for the pages that have block-scope
   * corrections in _tags.json `blocks` (v3.23.0): the scan text has no line ids, so
   * those pages are read, as the app's stores/tag-scope.js does. Cached per (mtime, size).
   */
  scopeLinesFor(blocks) {
    const out = new Map();
    for (const key of Object.keys(blocks || {})) {
      const rec = this.cache.get(key);
      if (!rec) continue;
      const have = this.lines.get(key);
      if (have && have.mtimeMs === rec.mtimeMs && have.size === rec.size) {
        out.set(key, have.lines);
        continue;
      }
      try {
        const doc = this.getPage(rec.book, rec.pageId);
        const lines = scopeLinesOf(doc && doc.transcript && doc.transcript.lines);
        this.lines.set(key, { mtimeMs: rec.mtimeMs, size: rec.size, lines });
        out.set(key, lines);
      } catch {
        // unreadable: its scope comes from the scan text
      }
    }
    for (const k of [...this.lines.keys()]) if (!out.has(k)) this.lines.delete(k);
    return out;
  }

  /** Every page file on disk, sorted book (compareBookKeys), page, suffix. */
  walk() {
    const dir = pagesDir(this.root);
    const files = [];
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return files; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const m = e.name.match(BOOK_DIR_RE);
      if (!m || !parseBookKey(m[1])) continue;
      let pf = [];
      try { pf = fs.readdirSync(path.join(dir, e.name), { withFileTypes: true }); } catch { continue; }
      for (const f of pf) {
        const pm = f.isFile() && f.name.match(PAGE_FILE_RE);
        if (!pm) continue;
        const page = parseInt(pm[1], 10);
        const suffix = pm[2] || '';
        files.push({ book: m[1], page, suffix, pageId: `${page}${suffix}`, path: path.join(dir, e.name, f.name) });
      }
    }
    files.sort((a, b) => compareBookKeys(a.book, b.book) || a.page - b.page || a.suffix.localeCompare(b.suffix));
    return files;
  }

  /** Refresh the summaries (one stat per page; reparse only what changed). */
  scan() {
    this.papers.clear();
    const files = this.walk();
    const seen = new Set();
    for (const f of files) {
      const key = `${f.book}/${f.pageId}`;
      seen.add(key);
      let st;
      try { st = fs.statSync(f.path); } catch { continue; }
      const c = this.cache.get(key);
      if (c && c.mtimeMs === st.mtimeMs && c.size === st.size) continue;
      try {
        const doc = JSON.parse(fs.readFileSync(f.path, 'utf8'));
        this.cache.set(key, summarize(doc, f, st));
      } catch {
        this.cache.delete(key);   // unreadable / half-written: skip, retry next call
      }
    }
    for (const k of [...this.cache.keys()]) if (!seen.has(k)) this.cache.delete(k);
    const pages = [...this.cache.values()].sort(
      (a, b) => compareBookKeys(a.book, b.book) || a.page - b.page || a.suffix.localeCompare(b.suffix)
    );
    const tagsFile = readTags(this.root);
    return {
      pages,
      // The `_timeline.json` shape that lib/timeline.js consumes.
      index: { version: 1, pages: Object.fromEntries(pages.map((p) => [`${p.book}/${p.pageId}`, p])) },
      aliases: readAliases(this.root),
      volumes: readVolumes(this.root),
      orientations: readOrientations(this.root),
      tags: tagsFile.pages,
      // Tag types and details (v3.22.0): the `info` section of _tags.json.
      tagInfo: tagsFile.info,
      // Block-scope corrections (v3.23.0) and the lines they need (pages with corrections only).
      tagBlocks: tagsFile.blocks,
      scopeLines: this.scopeLinesFor(tagsFile.blocks)
    };
  }

  /** Neo's paper frame for a page, or null (book never fetched, or page outside the manifest). */
  paperFrame(book, pageId) {
    const parsed = parseBookKey(String(book));
    const n = pageNumberOfId(String(pageId));
    if (!parsed || n === null) return null;
    const key = String(parsed.ncodeBook);
    if (!this.papers.has(key)) this.papers.set(key, readPaper(this.root, key));
    const paper = this.papers.get(key);
    return paper && manifestCoversPage(paper, n) ? paper.frame : null;
  }

  /** One full PageDoc (with strokes) or null. Path-guarded. */
  getPage(book, page) {
    const p = pagePath(this.root, requireBookKey(book), requirePageId(page));
    try {
      const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
      return doc && typeof doc === 'object' ? doc : null;
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  }
}

/** A book's display name exactly as the Library shows it: alias, inherited alias + volume, or "B388". */
export function bookName(aliases, book) {
  return formatBookName(book, aliases, 'alias-only');
}
