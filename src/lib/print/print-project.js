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
 * - **Ink** prints only the blocks' strokes on the page's paper (not cropped:
 *   the ink sits where it was written, so the ruling still lines up), with the
 *   page's rotation and, when chosen, its background.
 * - **Text** prints each block's transcript lines, indent kept relative to the
 *   block's root, task boxes as their state, a sketch line as its SKETCH label.
 * - **Whole pages** prints the page as any page ref would (the dialog's usual
 *   Ink / Text / Ink + text choice), the escape hatch.
 *
 * Like the tag page's Ink view, a page whose number is written nowhere (no
 * root) prints whole; so does a page with no transcript. A page whose links
 * can't be trusted (`isTrustworthyTranscript` false) prints its whole ink in
 * Ink, with a note (the Ink view draws the whole page then too), but its blocks'
 * lines in Text: text scope needs no ink links.
 *
 * Each section is headed by the page name and the days its printed ink was
 * written (`writtenLabel` over those strokes), as every print is.
 *
 * Tested in `src/lib/__tests__/print-project.test.js`.
 */

import { tagScope, scopeLinesOf } from '../tag-scope.js';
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
  if (!lines.length) return { why: 'untranscribed', blocks: [], strokes: all };
  // Scope reads lines as the scan does (a sketch by its scan text), as blockInk() does.
  const scope = tagScope(scopeLinesOf(lines), tag, { info, correction });
  if (!scope || scope.wholePage) return { why: 'whole-page', blocks: [lines.slice()], strokes: all };

  const blocks = scope.blocks.map((b) => {
    const base = Math.max(0, (lines[b.root] && lines[b.root].indentLevel) || 0);
    return lines.slice(b.root, b.end).map((l) => ({ ...l, indentLevel: Math.max(0, (l.indentLevel || 0) - base) }));
  });
  if (!trusted) return { why: 'untrusted', blocks, strokes: all };
  const mine = strokesInBlocks(doc, lines, scope.blocks);
  return { why: 'scoped', blocks, strokes: all.filter((s) => mine.has(s)) };
}

/** The line under a section's heading saying why it isn't narrowed, or ''. */
export function projectNote(why, mode) {
  if (why === 'whole-page') return 'Whole page: the number isn’t written on it';
  if (why === 'untranscribed') return 'Whole page: not transcribed';
  if (why === 'untrusted' && mode === 'ink') return 'Whole page: ink not linked to lines (Relink to narrow it)';
  return '';
}

/**
 * One project page as print-html.js wants it. Ink: `inkOnly`, the blocks'
 * strokes on the paper (grown for stray ink, print-html `printFrame`). Text:
 * `textOnly`, the blocks' lines, no frame.
 * @param {ReturnType<typeof projectPagePlan>} plan
 * @param {'ink'|'text'} mode
 * @param {{title: string, paperFrame?: Object|null, rotation?: number, background?: Object|null}} ctx
 */
export function projectPrintPage(plan, mode, { title, paperFrame = null, rotation = 0, background = null }) {
  const subtitle = writtenLabel(pageDayGroups(plan.strokes).groups);
  const note = projectNote(plan.why, mode);
  if (mode === 'text') {
    return { title, subtitle, note, frame: null, rotation, strokes: [], lines: null, blocks: plan.blocks, textOnly: true, background: null,
      emptyText: plan.why === 'untranscribed' ? 'Not transcribed' : 'No lines' };
  }
  return {
    title, subtitle, note,
    frame: printFrame(paperFrame, plan.strokes),
    rotation,
    strokes: plan.strokes,
    lines: null,
    inkOnly: true,
    background
  };
}
