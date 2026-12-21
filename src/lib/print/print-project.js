/**
 * print-project — a project's blocks as a print job (v5.1.0, pure: no DOM, no stores).
 *
 * Print… on a project tag's page (`####-###`, `P####-###`) fills the Print dialog
 * with one PROJECT ITEM per page carrying the tag: `{ book, pageId, project: true,
 * tag }`, read from disk when it prints (print-list.js keeps it beside page refs
 * and selections). What a page prints is decided here, by the one block-scope
 * rule (lib/tag-scope.js `tagScope`, the hand corrections in `_tags.json` `blocks`
 * honoured) and the one block-ink rule (lib/timeline-tags.js `strokesInBlocks`,
 * as the tag page's Ink view and the Timeline tag filter):
 *
 * - **Ink** stacks the blocks' ink (v5.1.0 follow-up): each block is cut into one
 *   horizontal BAND (`cutBands`), the paper's full width and the block's ink
 *   height plus `BAND_PAD`, in the page's upright frame (its rotation applied to
 *   copies of the points), and the bands are stacked under the page heading the
 *   way Text stacks lines, pages flowing on down the sheets. Every band of a job
 *   prints at one scale, life size unless the widest band won't fit the column
 *   (print-html `bandScale`). No ruling: a band is a cut of the page, not a sheet.
 * - **Text** prints each block's transcript lines, indent kept relative to the
 *   block's root, task boxes as their state, and a sketch line as its own ink
 *   (the strokes linked to it, upright, about life size), labelled when it has a
 *   real label; the SKETCH label only when the sketch has no ink.
 * - **Whole pages** prints the page as any page ref would (the dialog's usual
 *   Ink / Text / Ink + text choice), the escape hatch.
 *
 * Like the tag page's Ink view, a page whose number is written nowhere (no
 * root) prints whole; so does a page with no transcript. A page whose links
 * can't be trusted (`isTrustworthyTranscript` false) prints its whole ink in
 * Ink, with a note (the Ink view draws the whole page then too), but its blocks'
 * lines in Text: text scope needs no ink links. The whole-page ink is one band.
 *
 * Each section is headed by the page name and the days its printed ink was
 * written (`writtenLabel` over those strokes), as every print is.
 *
 * Tested in `src/lib/__tests__/print-project.test.js`.
 */

import { tagScope, scopeLinesOf } from '../tag-scope.js';
import { isSketchLine, sketchLabel, SKETCH_DEFAULT_LABEL } from '../line-kinds.js';
import { rotateStoredPoints, rotateFrame, NOMINAL_FRAME } from '../page-orientation.js';
import { computeStrokeBounds } from '../viewer/page-svg.js';
import { strokesInBlocks } from '../timeline-tags.js';
import { compareBookKeys } from '../volumes.js';
import { pageDayGroups } from '../viewer/page-sittings.js';
import { writtenLabel } from '../viewer/written-on.js';
import { printFrame } from './print-html.js';

export { PROJECT_CONTENTS } from './print-layout.js';

/** True for a project item (a page's blocks of one project tag). */
export const isProjectItem = (r) => !!(r && r.project);

const idOf = (r) => (r.pageId != null ? String(r.pageId) : String(r.page));

/**
 * One project item per record carrying the tag, oldest first by the first day
 * the page was written (`dates`: library-home `pageDates()`, keyed `book/pageId`),
 * pages with no timed ink last in notebook order. A project reads as it happened.
 * @param {Array<{book: string|number, pageId?: string, page?: number}>} records
 * @param {string} tag
 * @param {Map<string, {first: string}>|null} [dates]
 * @returns {Array<{book: string, pageId: string, project: true, tag: string}>}
 */
export function projectItems(records, tag, dates = null) {
  const items = (records || []).map((r) => ({ book: String(r.book), pageId: idOf(r), project: true, tag: String(tag) }));
  const firstOf = (it) => (dates && dates.get(`${it.book}/${it.pageId}`)?.first) || null;
  return items.sort((a, b) => {
    const fa = firstOf(a);
    const fb = firstOf(b);
    if (fa && fb && fa !== fb) return fa < fb ? -1 : 1;
    if (!!fa !== !!fb) return fa ? -1 : 1;
    return compareBookKeys(a.book, b.book) || a.pageId.localeCompare(b.pageId, undefined, { numeric: true });
  });
}

/**
 * What one page prints for a project.
 *
 * `blocks`: each block's lines (copies, indent relative to the block's root), or
 * one list of every line for a whole page. `strokes`: the blocks' strokes in file
 * order (every stroke when the page prints whole). `why`: 'scoped', 'whole-page'
 * (number written nowhere), 'untranscribed', or 'untrusted' (blocks by text, ink
 * whole).
 *
 * @param {{strokes?: Array, transcript?: {lines?: Array}}|null} doc
 * @param {{tag: string, info?: object, correction?: {add?: string[], remove?: string[]}|null, trusted?: boolean}} ctx
 * @returns {{why: string, blocks: Array<Array<object>>, strokes: Array}}
 */
export function projectPagePlan(doc, { tag, info = {}, correction = null, trusted = true } = {}) {
  const all = (doc && Array.isArray(doc.strokes)) ? doc.strokes : [];
  const lines = (doc && doc.transcript && Array.isArray(doc.transcript.lines)) ? doc.transcript.lines : [];
  const whole = (why, blocks) => ({ why, blocks, strokes: all, bandInk: all.length ? [all] : [], all, sketchInk: sketchInkOf(all, blocks) });
  if (!lines.length) return whole('untranscribed', []);
  // Scope reads lines as the scan does (a sketch by its scan text), as blockInk() does.
  const scope = tagScope(scopeLinesOf(lines), tag, { info, correction });
  if (!scope || scope.wholePage) return whole('whole-page', [lines.slice()]);

  const blocks = scope.blocks.map((b) => {
    const base = Math.max(0, (lines[b.root] && lines[b.root].indentLevel) || 0);
    return lines.slice(b.root, b.end).map((l) => ({ ...l, indentLevel: Math.max(0, (l.indentLevel || 0) - base) }));
  });
  if (!trusted) return whole('untrusted', blocks);
  // One band per block, each by the same rule as the whole (strokesInBlocks over that block).
  const bandInk = scope.blocks.map((b) => {
    const set = strokesInBlocks(doc, lines, [b]);
    return all.filter((s) => set.has(s));
  }).filter((g) => g.length);
  const mine = strokesInBlocks(doc, lines, scope.blocks);
  return { why: 'scoped', blocks, strokes: all.filter((s) => mine.has(s)), bandInk, all, sketchInk: sketchInkOf(all, blocks) };
}

/**
 * The strokes linked to each sketch line of the blocks, `Map<lineId, strokes>`.
 * A sketch's links are made by hand (Make sketch), so they are read on any page,
 * trusted or not.
 */
function sketchInkOf(strokes, blocks) {
  const ids = new Set();
  for (const b of blocks || []) for (const l of b) if (isSketchLine(l) && l.id) ids.add(l.id);
  const out = new Map();
  if (!ids.size) return out;
  for (const s of strokes) {
    if (!s || !ids.has(s.lineId) || !Array.isArray(s.points) || s.points.length < 2) continue;
    if (!out.has(s.lineId)) out.set(s.lineId, []);
    out.get(s.lineId).push(s);
  }
  return out;
}

/** Ncode units kept above and below a band's ink (about 2 mm), and around a sketch. */
export const BAND_PAD = 1;

/**
 * The frame a page turns in (print-html printFrame: the paper grown for stray
 * ink, else the ink box, else the nominal paper), as every print turns it.
 */
export function turnFrame(paperFrame, strokes) {
  return printFrame(paperFrame, strokes) || { ...NOMINAL_FRAME };
}

/** Copies of `strokes` with their points turned upright (the display frame); never written anywhere. */
export function uprightStrokes(strokes, rotation, frame) {
  if (!rotation) return strokes || [];
  return (strokes || []).map((s) => ({ ...s, points: rotateStoredPoints(s.points, rotation, frame) }));
}

/**
 * A page's bands: one per group of `bandInk`, in reading order, each
 * `{ frame, strokes }` in the upright frame. A band spans the page's full width
 * (so indents keep their place) and its ink's height plus `BAND_PAD`.
 * @param {Array<Array>} bandInk  stroke groups (plan.bandInk)
 * @param {{rotation?: number, frame: {x0:number,y0:number,x1:number,y1:number}}} ctx  frame: turnFrame()
 * @returns {Array<{frame: {x0:number,y0:number,x1:number,y1:number}, strokes: Array}>}
 */
export function cutBands(bandInk, { rotation = 0, frame }) {
  const up = rotateFrame(frame, rotation);
  const bands = [];
  for (const group of bandInk || []) {
    const strokes = uprightStrokes(group, rotation, frame);
    const b = computeStrokeBounds(strokes);
    if (!b) continue;
    bands.push({
      frame: {
        x0: Math.min(up.x0, b.minX - BAND_PAD), x1: Math.max(up.x1, b.maxX + BAND_PAD),
        y0: b.minY - BAND_PAD, y1: b.maxY + BAND_PAD
      },
      strokes
    });
  }
  // Reading order is the transcript's block order, as Text prints them.
  return bands;
}

/**
 * The blocks with each sketch line carrying its ink, upright: `ink: { frame, strokes }`
 * (frame = the strokes' box plus BAND_PAD). A sketch with no ink keeps no `ink`
 * and prints its SKETCH label. `label` is its label, '' for the default "Sketch".
 */
export function blocksWithSketchInk(blocks, sketchInk, { rotation = 0, frame }) {
  return (blocks || []).map((b) => b.map((l) => {
    if (!isSketchLine(l)) return l;
    const label = sketchLabel(l.text);
    const strokes = uprightStrokes((sketchInk && sketchInk.get(l.id)) || [], rotation, frame);
    const box = computeStrokeBounds(strokes);
    if (!box) return l;
    return {
      ...l,
      ink: {
        frame: { x0: box.minX - BAND_PAD, y0: box.minY - BAND_PAD, x1: box.maxX + BAND_PAD, y1: box.maxY + BAND_PAD },
        strokes,
        label: label === SKETCH_DEFAULT_LABEL ? '' : label
      }
    };
  }));
}

/** The line under a section's heading saying why it isn't narrowed, or ''. */
export function projectNote(why, mode) {
  if (why === 'whole-page') return 'Whole page: the number isn’t written on it';
  if (why === 'untranscribed') return 'Whole page: not transcribed';
  if (why === 'untrusted' && mode === 'ink') return 'Whole page: ink not linked to lines (Relink to narrow it)';
  return '';
}

/**
 * One project page as print-html.js wants it, both flowing like text (no frame,
 * so Auto picks one column). Ink: `bands`, the blocks' ink stacked. Text:
 * `textOnly`, the blocks' lines, sketches with their ink.
 * @param {ReturnType<typeof projectPagePlan>} plan
 * @param {'ink'|'text'} mode
 * @param {{title: string, paperFrame?: Object|null, rotation?: number}} ctx
 */
export function projectPrintPage(plan, mode, { title, paperFrame = null, rotation = 0 }) {
  const subtitle = writtenLabel(pageDayGroups(plan.strokes).groups);
  const note = projectNote(plan.why, mode);
  const frame = turnFrame(paperFrame, plan.all || plan.strokes);
  const base = { title, subtitle, note, frame: null, rotation: 0, strokes: [], lines: null, background: null };
  if (mode === 'text') {
    return { ...base, blocks: blocksWithSketchInk(plan.blocks, plan.sketchInk, { rotation, frame }), textOnly: true,
      emptyText: plan.why === 'untranscribed' ? 'Not transcribed' : 'No lines' };
  }
  return { ...base, bands: cutBands(plan.bandInk, { rotation, frame }), emptyText: 'No ink' };
}
