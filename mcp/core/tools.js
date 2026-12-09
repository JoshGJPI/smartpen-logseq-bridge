/**
 * Tool handlers, independent of the MCP transport so tests can call them directly.
 * Every handler returns `{ content: [{type:'text',text} | {type:'image',data,mimeType}], isError? }`.
 * All are read-only.
 *
 * Images are budgeted by pixels, not bytes: Claude reads an image as
 * ceil(w/28) x ceil(h/28) visual tokens whatever its file size. Rule: at most
 * LIMITS.images (4) per call, each within MAX_EDGE px on its long edge and
 * MAX_IMAGE_TOKENS visual tokens (render.js fitWidth). Worst case 4 x 2,000 =
 * 8,000 tokens of images plus the text block, under Claude Code's 10,000-token
 * warning for one MCP result (its hard cap is 25,000, images included). Whatever
 * is left out is named in the reply with the offset to ask for next.
 */
import { Store, bookName } from './store.js';
import { renderPageSvg, svgToPng, fitWidth, visualTokens, MAX_EDGE } from './render.js';
import { viewBounds } from './bounds.js';
import { createSearch } from './search.js';
import { checkColoring } from './check-colors.js';
import { inkRows, formatRows, diffTranscript, formatDiff, linkedStrokeCount, textlessStrokeCount, partlyTranscribedNote, PARTLY_TRANSCRIBED_BELOW } from './transcript-check.js';
import { requireBookKey, requirePageId } from './paths.js';
import { parseBookKey } from '../../src/lib/volumes.js';
import { dayKey, dayStart, rangeBoundsMs, pagesInRange, pagesOnDay, eachDay, inRange } from '../../src/lib/timeline.js';
import { pageDayGroups, formatSittingLabel } from '../../src/lib/viewer/page-sittings.js';
import { rotationFor } from '../../src/lib/page-orientation.js';
import { isTrustworthyTranscript } from '../../src/lib/viewer/ink-text.js';
import { buildTagIndex, tagStats, normalizeTag, tagTypeOf, tagLabel, tagAnswersTo, infoOf, isPlaceholderProject, TAG_TYPES } from '../../src/lib/tags.js';
import { taskStateOf, stateLabel, groupTaskRows } from '../../src/lib/tasks.js';
import { isKindLine, lineScanText } from '../../src/lib/line-kinds.js';
import { sketchEntries } from '../../src/lib/sketch-search.js';
import {
  allTaskRows, personTags, rowsInState, countsOf, filterTasks, orderTasks, taskOut, openTasksByPage, unconvertedPages,
  TASK_GROUP_ARGS
} from './tasks.js';

/** Per-tool defaults and caps (px are PNG widths; a width above the long-edge cap is lowered to it). */
export const LIMITS = Object.freeze({
  page: { width: 1000 },
  pages: { width: 700 },
  images: 4,               // per call: render_days' default and maximum `limit`
  maxEdge: MAX_EDGE,
  tasks: { limit: 50, maxLimit: 200 },
  sketches: { limit: 50, maxLimit: 200 },
  minWidth: 200
});

const text = (t) => ({ type: 'text', text: t });
const fail = (msg) => ({ content: [text(`Error: ${msg}`)], isError: true });
const png = (buf) => ({ type: 'image', data: buf.toString('base64'), mimeType: 'image/png' });
const pageKey = (p) => `${p.book}/${p.pageId}`;
const label = (aliases, p) => `${bookName(aliases, p.book)} (${p.book}) p.${p.pageId}`;
const clampInt = (v, dflt, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(Number(v)) && v !== null && v !== undefined ? Number(v) : dflt)));
const widthFor = (args, lim) => clampInt(args.width, lim.width, LIMITS.minWidth, LIMITS.maxEdge);
const rangeText = (r) => `${r.from}${r.to !== r.from ? ` to ${r.to}` : ''}`;
/** A transcribed page with most of its ink (not counting Not text) in no line: `"16% of ink in a line"`, else undefined. */
const partly = (p) => {
  const ink = (p.strokes || 0) - (p.textlessStrokes || 0);   // Not text (v3.20.0) is left out on purpose
  return p.lineCount && p.linkedStrokes != null && ink > 0 && p.linkedStrokes / ink < PARTLY_TRANSCRIBED_BELOW
    ? `${Math.round((100 * p.linkedStrokes) / ink)}% of ink in a line` : undefined;
};

function dayRange(from, to) {
  const end = to || from;
  // dayStart() lets Date roll "2026-13-45" over; a real day round-trips unchanged.
  for (const d of [from, end]) {
    const s = typeof d === 'string' ? dayStart(d) : null;
    if (!s || dayKey(s) !== d) throw new Error(`Invalid date "${d}": use YYYY-MM-DD`);
  }
  const [a, b] = from <= end ? [from, end] : [end, from];
  return { from: a, to: b, ...rangeBoundsMs(a, b) };
}

/** The index narrowed to a notebook and/or tag. */
function filterIndex(scan, { book, tag }) {
  if (!book && !tag) return scan.index;
  const b = book ? requireBookKey(book) : null;
  const t = tag ? normalizeTag(tag) || String(tag).toLowerCase() : null;
  const pages = {};
  for (const [k, p] of Object.entries(scan.index.pages)) {
    if (b && p.book !== b) continue;
    if (t && !(scan.tags[k] || []).includes(t)) continue;
    pages[k] = p;
  }
  return { version: 1, pages };
}

const inMs = (s, r) => {
  const t = Number(s && s.startTime);
  return Number.isFinite(t) && t >= r.startMs && t < r.endMs;
};

/** Rendered SVGs → PNG blocks plus one note each, every image within the pixel caps. */
function emitImages(items, { width, describe }) {
  const blocks = [];
  const notes = [];
  for (const it of items) {
    const out = svgToPng(it.svg, fitWidth(it.height / it.width, width));
    blocks.push(png(out.png));
    notes.push(`${describe(it)} [PNG ${out.width}x${out.height}, ~${visualTokens(out.width, out.height)} visual tokens]`);
  }
  return { blocks, notes };
}

export function createTools(root) {
  const store = new Store(root);
  const search = createSearch();

  function pageRef(args) {
    return { book: requireBookKey(args.book), page: requirePageId(args.page) };
  }

  /** One page's in-set strokes dark over the rest greyed, laid out on its paper. */
  function renderSubset(scan, args, h, doc, inSet) {
    const all = doc.strokes || [];
    const mine = [], other = [];
    for (const s of all) (inSet(s) ? mine : other).push(s);
    if (!mine.length) return null;
    const fit = args.fit === 'ink' ? 'ink' : 'paper';
    const view = viewBounds({ strokes: fit === 'ink' ? mine : all, frame: store.paperFrame(h.book, h.pageId), fit });
    if (!view) return null;
    const rotation = rotationFor(scan.orientations, h.book, h.pageId);
    const r = renderPageSvg(mine, { context: other, rotation, bounds: view.bounds });
    if (!r) return null;
    const sittings = pageDayGroups(mine).groups
      .map((g) => `${formatSittingLabel(g.startTime, g.endTime)} (${g.strokes.length})`).join('; ');
    return {
      ...r, mine: mine.length, total: all.length, sittings, view, doc, h,
      label: `${bookName(scan.aliases, h.book)} p.${h.pageId}`
    };
  }

  const transcriptNote = (doc) => {
    const lines = (doc.transcript && doc.transcript.lines) || [];
    return lines.length
      ? `  whole-page transcript (not limited to these days): ${lines.map((l) => l.text).join(' / ').slice(0, 1200)}`
      : '  (page not transcribed)';
  };

  /**
   * render_page { line } (v3.24.0): one line's linked ink, cropped to it, the rest of
   * the page grey around it. Meant for a sketch line (#17 [sketch] Floor plan); a text
   * line's ink works too where the page's links can be trusted.
   */
  function renderLine(scan, args, book, page, doc) {
    const lines = (doc.transcript && doc.transcript.lines) || [];
    const n = Number(String(args.line).replace(/^#/, ''));
    if (!Number.isInteger(n) || n < 1 || n > lines.length) return fail(`No line #${args.line} on ${book}/${page} (it has ${lines.length})`);
    const line = lines[n - 1];
    const h = { book, pageId: page };
    const r = renderSubset(scan, { ...args, fit: 'ink' }, h, doc, (s) => s.lineId === line.id);
    if (!r) return { content: [text(`#${n} on ${book}/${page} has no ink linked to it.`)] };
    const what = isKindLine(line) ? lineScanText(line) : `"${line.text}"`;
    const warn = !isKindLine(line) && !isTrustworthyTranscript(doc)
      ? ' (the stroke-to-line links on this page are unreliable, so this may not be all of the line\'s ink)' : '';
    const meta = `${r.label} #${n} ${what}: ${r.mine} strokes, cropped to them; the rest of the page grey${warn}`;
    const { blocks, notes } = emitImages([r], { width: widthFor(args, LIMITS.page), describe: () => meta });
    return { content: [text(notes.join('\n')), ...blocks] };
  }

  const tools = {
    list_notebooks() {
      const scan = store.scan();
      const byBook = new Map();
      const open = openTasksByPage(scan);
      for (const p of scan.pages) {
        let b = byBook.get(p.book);
        if (!b) byBook.set(p.book, (b = { book: p.book, pages: 0, strokes: 0, transcribed: 0, openTasks: 0, first: null, last: null }));
        b.pages++; b.strokes += p.strokes; if (p.lineCount) b.transcribed++;
        b.openTasks += open.get(pageKey(p)) || 0;
        for (const d of Object.keys(p.days)) {
          if (!b.first || d < b.first) b.first = d;
          if (!b.last || d > b.last) b.last = d;
        }
      }
      const rows = [...byBook.values()].map((b) => {
        const parsed = parseBookKey(b.book);
        const activeVol = scan.volumes[String(parsed.ncodeBook)] || 1;
        return {
          book: b.book, name: bookName(scan.aliases, b.book), pages: b.pages, strokes: b.strokes,
          transcribedPages: b.transcribed, openTasks: b.openTasks, firstDay: b.first, lastDay: b.last,
          activeVolume: parsed.volume === activeVol,
          paper: !!store.paperFrame(b.book, 1)
        };
      });
      return { content: [text(JSON.stringify(rows, null, 1))] };
    },

    list_pages(args) {
      const book = requireBookKey(args.book);
      const scan = store.scan();
      const tag = args.tag ? normalizeTag(args.tag) || String(args.tag).toLowerCase() : null;
      const range = args.from ? dayRange(args.from, args.to) : null;
      let pages = scan.pages.filter((p) => p.book === book);
      if (tag) pages = pages.filter((p) => (scan.tags[pageKey(p)] || []).includes(tag));
      if (range) pages = pages.filter((p) => Object.keys(p.days).some((d) => inRange(d, range.from, range.to)));
      const limit = clampInt(args.limit, 100, 1, 300), offset = clampInt(args.offset, 0, 0, 1e9);
      const open = openTasksByPage(scan);
      const rows = pages.slice(offset, offset + limit).map((p) => ({
        page: p.pageId, strokes: p.strokes, days: Object.keys(p.days).sort(),
        tags: scan.tags[pageKey(p)] || [], transcribed: p.lineCount > 0, partly: partly(p),
        openTasks: open.get(pageKey(p)) || undefined,
        rotation: rotationFor(scan.orientations, p.book, p.pageId) || undefined
      }));
      const more = pages.length > offset + limit ? ` (showing ${rows.length} of ${pages.length}; pass offset=${offset + limit} for more)` : '';
      const note = rows.some((r) => r.partly) ? ' (partly = transcribed, but most of the ink is in no transcript line: transcribe the rest in the app)' : '';
      return { content: [text(`${bookName(scan.aliases, book)} (${book}): ${pages.length} pages${more}${note}\n${JSON.stringify(rows)}`)] };
    },

    get_transcript(args) {
      const { book, page } = pageRef(args);
      const doc = store.getPage(book, page);
      if (!doc) return fail(`No page ${book}/${page}`);
      const lines = (doc.transcript && doc.transcript.lines) || [];
      if (!lines.length) return { content: [text(`Page ${book}/${page} has no transcript (${(doc.strokes || []).length} strokes).`)] };
      const when = doc.transcript.lastTranscribed || '';
      // #n = the stored line number edit_transcript and check_transcript use.
      // A sketch line (v3.24.0): `[sketch] label (412 strokes)`.
      const inkOf = new Map();
      for (const s of doc.strokes || []) if (s && s.lineId) inkOf.set(s.lineId, (inkOf.get(s.lineId) || 0) + 1);
      const body = lines.map((l, i) => {
        if (isKindLine(l)) {
          const n = inkOf.get(l.id) || 0;
          return `#${String(i + 1).padEnd(3)} ${'  '.repeat(Math.max(0, l.indentLevel || 0))}- ${lineScanText(l)} (${n} ${n === 1 ? 'stroke' : 'strokes'})`;
        }
        const state = taskStateOf(l);
        const mark = state ? `${stateLabel(state)} ` : '';
        return `#${String(i + 1).padEnd(3)} ${'  '.repeat(Math.max(0, l.indentLevel || 0))}- ${mark}${l.text}`;
      }).join('\n');
      const note = isTrustworthyTranscript(doc) ? ''
        : '\n(Stroke-to-line links on this page are unreliable (transcribed before the line-matching fix); the text itself is fine. '
          + 'Relink in the app (the page header\'s Relink…, or Settings → Maintenance → Relink old transcripts) links them and keeps the text.)';
      return { content: [text(`Transcript ${book}/${page}, transcribed ${when.slice(0, 10)}:\n${body}${note}`)] };
    },

    render_page(args) {
      const { book, page } = pageRef(args);
      const scan = store.scan();
      const doc = store.getPage(book, page);
      if (!doc) return fail(`No page ${book}/${page}`);
      if (args.line != null && args.line !== '') return renderLine(scan, args, book, page, doc);
      const strokes = doc.strokes || [];
      const fit = args.fit === 'ink' ? 'ink' : 'paper';
      const view = viewBounds({ strokes, frame: store.paperFrame(book, page), fit });
      if (!view) return { content: [text(`Page ${book}/${page} has no ink.`)] };
      const rotation = rotationFor(scan.orientations, book, page);
      const check = args.color_by_line || args.show_decorative
        ? checkColoring(doc, { byLine: !!args.color_by_line, decorative: !!args.show_decorative })
        : null;
      const r = renderPageSvg(strokes, { rotation, bounds: view.bounds, colorOf: check && check.colorOf });
      const meta = `${label(scan.aliases, { book, pageId: page })}: ${strokes.length} strokes, rotation ${rotation}, `
        + `laid out on ${view.source === 'paper' ? 'the printed page' : 'the ink'}`
        + (view.clipped ? `; ${view.clipped} stray stroke(s) off the page not drawn` : '');
      const { blocks, notes } = emitImages([r], { width: widthFor(args, LIMITS.page), describe: () => meta });
      if (check) notes.push(...check.key);
      return { content: [text(notes.join('\n')), ...blocks] };
    },

    check_transcript(args) {
      const { book, page } = pageRef(args);
      const scan = store.scan();
      const doc = store.getPage(book, page);
      if (!doc) return fail(`No page ${book}/${page}`);
      const lines = (doc.transcript && doc.transcript.lines) || [];
      const name = label(scan.aliases, { book, pageId: page });
      const trusted = lines.length > 0 && isTrustworthyTranscript(doc);
      const total = (doc.strokes || []).length;
      // Ink left out as Not text (v3.20.0) is neither in a line nor missing from one.
      const textless = textlessStrokeCount(doc);
      const partlyNote = trusted ? partlyTranscribedNote(linkedStrokeCount(doc), total - textless) : '';
      if (args.reference == null || String(args.reference).trim() === '') {
        // Text-free on purpose: safe to read before a blind reading of the page.
        return { content: [text(`${name}: ${total} strokes${textless ? ` (${textless} left out as Not text)` : ''}, ${lines.length ? `transcribed (${lines.length} lines; text not shown here)` : 'not transcribed'}.\n`
          + (partlyNote ? `${partlyNote}\n` : '')
          + formatRows(inkRows(doc), { links: trusted }))] };
      }
      if (!lines.length) return fail(`Page ${book}/${page} has no transcript to compare; transcribe it in the app first.`);
      const note = trusted ? ''
        : '\n(Stroke-to-line links on this page are unreliable (transcribed before the line-matching fix), so stroke counts per line mean little.)';
      const d = { ...diffTranscript(doc, args.reference), partly: partlyNote };
      return { content: [text(`${name}, transcribed ${(doc.transcript.lastTranscribed || '').slice(0, 10)}:\n${formatDiff(d)}${note}`)] };
    },

    days_summary(args) {
      let range;
      try { range = dayRange(args.from, args.to); } catch (e) { return fail(e.message); }
      const scan = store.scan();
      const index = filterIndex(scan, args);
      const perDay = [];
      for (const day of eachDay(range.from, range.to)) {
        const pages = pagesOnDay(index, day).map((e) => ({
          page: `${e.book}/${e.pageId}`, notebook: bookName(scan.aliases, e.book), strokesThatDay: e.strokes, strokesOnPage: e.totalStrokes
        }));
        if (pages.length) perDay.push({ day, strokes: pages.reduce((n, p) => n + p.strokesThatDay, 0), pages });
      }
      if (!perDay.length) return { content: [text(`No ink written ${rangeText(range)}.`)] };
      return { content: [text(JSON.stringify(perDay))] };
    },

    render_days(args) {
      let range;
      try { range = dayRange(args.from, args.to); } catch (e) { return fail(e.message); }
      const scan = store.scan();
      const index = filterIndex(scan, args);
      const offset = clampInt(args.offset, 0, 0, 1e9);
      const hits = pagesInRange(index, range.from, range.to);
      if (!hits.length) return { content: [text(`No ink written ${rangeText(range)}.`)] };
      const slice = hits.slice(offset, offset + clampInt(args.limit, LIMITS.images, 1, LIMITS.images));
      const rendered = [];
      for (const h of slice) {
        const doc = store.getPage(h.book, h.pageId);
        const r = doc && renderSubset(scan, args, h, doc, (s) => inMs(s, range));
        if (r) rendered.push(r);
      }
      const describe = (r) => `${label(scan.aliases, r.h)}: ${r.mine} of ${r.total} strokes in range. ${r.sittings}`
        + (r.view.clipped ? ` (${r.view.clipped} stray stroke(s) off the page not drawn)` : '');
      const { blocks, notes } = emitImages(rendered, { width: widthFor(args, LIMITS.pages), describe });
      const lines = args.transcript ? notes.flatMap((n, i) => [n, transcriptNote(rendered[i].doc)]) : notes;
      // Pages that rendered to nothing still count as shown.
      const left = hits.length - offset - slice.length;
      lines.unshift(`${rangeText(range)}: ${hits.length} page(s) with ink in range; showing ${slice.length} (offset ${offset})`
        + (left > 0 ? `; ${left} more, call again with offset=${offset + slice.length}` : '')
        + '. Dark ink = written in range, grey = the rest of the page.');
      return { content: [text(lines.join('\n')), ...blocks] };
    },

    list_tags(args) {
      const scan = store.scan();
      const exists = new Set(scan.pages.map(pageKey));
      // Tags on pages since deleted stay in the sidecar; count only pages that exist (as the Library shows them).
      const live = {};
      let orphans = 0;
      for (const [k, list] of Object.entries(scan.tags)) {
        if (exists.has(k)) live[k] = list; else orphans++;
      }
      const open = openTasksByPage(scan);
      const info = scan.tagInfo || {};
      const type = args.type == null || args.type === '' ? null : String(args.type).toLowerCase();
      if (type && !TAG_TYPES.includes(type)) return fail(`Unknown type "${args.type}": use ${TAG_TYPES.join(', ')}`);
      if (!args.tag) {
        const index = buildTagIndex(live);
        const stats = tagStats(live)
          .map((s) => ({ tag: s.tag, type: tagTypeOf(s.tag, info), label: tagLabel(s.tag, info), pages: s.pages, notebooks: s.notebooks }))
          .filter((s) => !type || s.type === type)
          .map((s) => {
            const n = (index.get(s.tag) || []).reduce((a, k) => a + (open.get(k) || 0), 0);
            const rec = infoOf(info, s.tag);
            const out = { ...s };
            // v4.6.0: PRELIMINARY, the placeholder project (notes waiting for a number; assigned in the app only).
            if (isPlaceholderProject(s.tag)) out.placeholder = true;
            if (rec.aliases) out.aliases = rec.aliases;
            // v4.11.0: enough to see which projects still need details (set_tag_details).
            if (rec.name) out.name = rec.name;
            if (typeof rec.active === 'boolean') out.active = rec.active;
            if (n) out.openTasks = n;
            return out;
          });
        const untagged = scan.pages.filter((p) => !(live[pageKey(p)] || []).length).length;
        return { content: [text(`${stats.length} ${type ? `${type} ` : ''}tag(s); ${untagged} untagged page(s)`
          + (orphans ? `; ${orphans} tagged page(s) no longer exist (ignored)` : '') + `\n${JSON.stringify(stats)}`)] };
      }
      const index = buildTagIndex(live);
      let tag = normalizeTag(args.tag) || String(args.tag).toLowerCase();
      // A label or alias names its tag too ("Tom" → tom).
      if (!index.has(tag)) tag = [...index.keys()].find((t) => tagAnswersTo(t, info, args.tag)) || tag;
      const keys = index.get(tag) || [];
      if (!keys.length) return { content: [text(`No pages tagged "${tag}".`)] };
      if (type && tagTypeOf(tag, info) !== type) return { content: [text(`"${tag}" is a ${tagTypeOf(tag, info)} tag, not a ${type} tag.`)] };
      const byKey = new Map(scan.pages.map((p) => [pageKey(p), p]));
      const rows = keys.map((k) => {
        const p = byKey.get(k);
        return { page: k, notebook: bookName(scan.aliases, p.book), strokes: p.strokes, days: Object.keys(p.days).sort(), transcribed: p.lineCount > 0, openTasks: open.get(k) || undefined, tags: live[k] };
      });
      const head = { ...infoOf(info, tag), tag, type: tagTypeOf(tag, info), label: tagLabel(tag, info) };
      if (isPlaceholderProject(tag)) head.placeholder = true;
      return { content: [text(`"${tag}": ${rows.length} page(s)\n${JSON.stringify(head)}\n${JSON.stringify(rows)}`)] };
    },

    list_tasks(args) {
      const state = args.state == null || args.state === '' ? 'open' : String(args.state).toLowerCase();
      const groupBy = args.group_by == null || args.group_by === '' || args.group_by === 'none' ? null : String(args.group_by);
      if (groupBy && !TASK_GROUP_ARGS.includes(groupBy)) return fail(`Unknown group_by "${args.group_by}": use ${TASK_GROUP_ARGS.join(', ')} or none`);
      let range = null;
      if (args.from || args.to) {
        try { range = dayRange(args.from || args.to, args.to); } catch (e) { return fail(e.message); }
      }
      const scan = store.scan();
      const book = args.book ? requireBookKey(args.book) : null;
      let people = null;
      if (args.person != null && String(args.person).trim()) {
        try { people = personTags(scan, String(args.person)); } catch (e) { return fail(e.message); }
      }
      const scoped = filterTasks(allTaskRows(scan), scan, {
        book, project: args.project, tags: args.tag, from: range && range.from, to: range && range.to, text: args.text, people
      });
      const counts = countsOf(scoped);
      const ordered = orderTasks(rowsInState(scoped, state), groupBy);
      const limit = clampInt(args.limit, LIMITS.tasks.limit, 1, LIMITS.tasks.maxLimit);
      const offset = clampInt(args.offset, 0, 0, 1e9);
      const slice = ordered.slice(offset, offset + limit);
      const out = (r) => taskOut(r, scan, bookName);
      let body;
      if (groupBy) {
        // Regroup the page of rows; group order and labels are the app's (groupTaskRows).
        body = groupTaskRows(slice, groupBy).map((g) => ({
          group: g.kind === 'book' ? `${bookName(scan.aliases, g.id)} (${g.id})` : g.label,
          tasks: g.rows.length, rows: g.rows.map(out)
        }));
      } else {
        body = slice.map(out);
      }
      const scope = [
        book && `book ${book}`, args.project && `project ${args.project}`, people && `person ${people.join(' / ')}`,
        args.tag && `tag ${[].concat(args.tag).join(' + ')}`, range && rangeText(range), args.text && `text "${args.text}"`
      ].filter(Boolean).join(', ');
      const left = ordered.length - offset - slice.length;
      const unconverted = unconvertedPages(scan);
      const head = `${ordered.length} ${state} task(s)${scope ? ` (${scope})` : ''}; showing ${slice.length} from offset ${offset}`
        + (left > 0 ? `; ${left} more, call again with offset=${offset + slice.length}` : '')
        + `. Counts in this scope: ${JSON.stringify(counts)} (open = TODO + WAITING).`
        + ' Follow up with get_transcript or render_page using book + page. Read-only: tick or change tasks in the app.'
        + (unconverted ? ` ${unconverted} transcribed page(s) still have task boxes in their text that are not tasks yet (the app's Convert task boxes… step).` : '');
      return { content: [text(`${head}
${JSON.stringify(body)}`)] };
    },

    list_sketches(args) {
      const scan = store.scan();
      const info = scan.tagInfo || {};
      let range = null;
      if (args.from || args.to) {
        try { range = dayRange(args.from || args.to, args.to); } catch (e) { return fail(e.message); }
      }
      const book = args.book ? requireBookKey(args.book) : null;
      let people = null;
      if (args.person != null && String(args.person).trim()) {
        try { people = personTags(scan, String(args.person)); } catch (e) { return fail(e.message); }
      }
      const norm = (t) => normalizeTag(t) || String(t).toLowerCase();
      const project = args.project ? norm(args.project) : null;
      const tag = args.tag ? norm(args.tag) : null;
      const pages = scan.pages.filter((p) => (!book || p.book === book)
        && (!range || Object.keys(p.days).some((d) => inRange(d, range.from, range.to))));
      // A sketch's days are its own linked strokes' (store.js); one with no ink falls back to its page's.
      const daysOf = (e) => {
        const s = (e.record.sketches || []).find((x) => x.id === e.id);
        return s && s.days && s.days.length ? s.days : Object.keys(e.record.days).sort();
      };
      const all = sketchEntries(pages, { pageTags: scan.tags, info, blocks: scan.tagBlocks || {}, scopeLines: scan.scopeLines || null })
        .filter((e) => (!project || e.tags.includes(project)) && (!tag || e.tags.includes(tag))
          && (!people || e.tags.some((t) => people.includes(t)))
          && (!range || daysOf(e).some((d) => inRange(d, range.from, range.to))));
      const limit = clampInt(args.limit, LIMITS.sketches.limit, 1, LIMITS.sketches.maxLimit);
      const offset = clampInt(args.offset, 0, 0, 1e9);
      const rows = all.slice(offset, offset + limit).map((e) => {
        const p = e.record;
        const s = (p.sketches || []).find((x) => x.id === e.id) || {};
        const days = daysOf(e);
        return {
          page: `${p.book}/${p.pageId}`, notebook: bookName(scan.aliases, p.book), line: `#${e.lineIndex + 1}`,
          label: e.label, strokes: s.strokes, tags: e.tags, written: days.length ? (days[0] === days.at(-1) ? days[0] : `${days[0]} to ${days.at(-1)}`) : null
        };
      });
      const scope = [book && `book ${book}`, project && `project ${project}`, tag && `tag ${tag}`, people && `person ${people.join(' / ')}`,
        range && rangeText(range)].filter(Boolean).join(', ');
      const left = all.length - offset - rows.length;
      const head = `${all.length} sketch(es)${scope ? ` (${scope})` : ''}; showing ${rows.length} from offset ${offset}`
        + (left > 0 ? `; ${left} more, call again with offset=${offset + rows.length}` : '')
        + '. A sketch\'s tags are the page tags whose block holds it (a project or person named nowhere on the page covers all of it; topics always). '
        + 'See one with render_page { book, page, line }. Read-only: sketches are made in the app.';
      return { content: [text(`${head}\n${JSON.stringify(rows)}`)] };
    },

    search(args) {
      const input = String(args.query || '').trim();
      if (!input) return fail('Empty query');
      const scan = store.scan();
      const { q, res, dates } = search(scan, input);
      const out = {
        query: { words: q.tokens, days: q.days, text: q.text },
        order: res.order,
        pages: res.pages.map((p) => {
          const d = dates.get(p.key);
          return {
            page: p.key, notebook: bookName(scan.aliases, p.record.book), score: p.score, snippet: p.snippet,
            written: d ? (d.first === d.last ? d.first : `${d.first} to ${d.last}`) : null,
            tags: scan.tags[p.key] || [], transcribed: !!p.record.transcriptionText
          };
        }),
        notebooks: res.notebooks.map((n) => ({ book: n.book, name: n.name, exact: n.exact })),
        days: res.days,
        tags: res.tags.map((t) => ({ tag: t.tag, type: tagTypeOf(t.tag, scan.tagInfo || {}), label: tagLabel(t.tag, scan.tagInfo || {}), pages: t.pages, exact: t.exact })),
        // v3.24.0: has:sketch, or words in a sketch's label.
        sketches: (res.sketches || []).map((s) => ({ page: s.key, line: `#${s.lineIndex + 1}`, label: s.label, tags: s.tags }))
      };
      const head = `${res.total} result(s): ${out.sketches.length ? `${out.sketches.length} sketch(es), ` : ''}${out.pages.length} page(s), ${out.notebooks.length} notebook(s), ${out.days.length} day(s), ${out.tags.length} tag(s)`
        + ' (app global-search semantics and limits; transcribed text only, so untranscribed pages are found by date, notebook or tag)';
      return { content: [text(`${head}\n${JSON.stringify(out)}`)] };
    }
  };

  // Wrap so a thrown validation error becomes a tool error, not a crash.
  return Object.fromEntries(Object.entries(tools).map(([name, fn]) => [name, (args = {}) => {
    try { return fn(args || {}); } catch (e) { return fail(e.message); }
  }]));
}
