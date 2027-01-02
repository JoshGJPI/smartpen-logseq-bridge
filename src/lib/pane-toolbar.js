/**
 * The reading pane's toolbar (reading-first package C): which View ▾ options
 * apply to what is showing, and the breadcrumb for an open page.
 *
 * Each option keeps its existing store or BookViewer method; this only decides
 * when it is offered, so the menu never holds a switch that does nothing.
 */

import { pagePosition } from './viewer/page-reader.js';

/** Library content modes, in View ▾ order. Ids predate package D's 'inktext'; don't rename them. */
export const CONTENT_MODES = ['strokes', 'transcript', 'inktext'];

/**
 * View options, in menu order:
 *   content  Strokes | Transcript | Ink + text   (an open page)
 *   layout   Spread | Single         (an open page)
 *   times    hover-to-reveal times   (an open page showing ink: Strokes or Ink + text)
 *   dates    date marks on the ink   (same, and the Timeline since v4.5.0; docs/DATE-REFS-SPEC.md D7: never the Editor)
 *   paper    printed page behind ink (Library page or Timeline, when any book has paper)
 *   order    Newest | Oldest first   (Timeline)
 *   planner  planner pages in the list (Timeline, while the Planner column is on)
 *   sizes    how large the pages and the column beside them are (Timeline)
 *   projects Number | Name           (Timeline, v5.1.0: how project chips read, lib/project-label.js)
 *
 * The Editor gets none: it never draws paper, and its canvas has its own toolbar.
 * The Library's home grid gets none either; its thumbnails draw no paper.
 *
 * @param {{destination: string, hasSelection?: boolean, contentMode?: string, backgroundsAvailable?: boolean, planner?: boolean}} s
 * @returns {Array<'content'|'layout'|'times'|'dates'|'paper'|'order'|'projects'|'planner'|'sizes'>}
 */
export function viewOptionsFor({ destination, hasSelection = false, contentMode = 'strokes', backgroundsAvailable = false, planner = false }) {
  if (destination === 'library') {
    if (!hasSelection) return [];
    const opts = ['content', 'layout'];
    if (contentMode !== 'transcript') opts.push('times', 'dates');
    if (backgroundsAvailable) opts.push('paper');
    return opts;
  }
  if (destination === 'timeline') {
    return ['dates', ...(backgroundsAvailable ? ['paper'] : []), 'order', 'projects', ...(planner ? ['planner'] : []), 'sizes'];
  }
  return [];
}

/**
 * Page label for the breadcrumb: "P12 (5 of 48)", or "P12 · P13 (5–6 of 48)" for a spread.
 * The right page is the next record in the book, as BookViewer pairs them.
 *
 * @param {{book: string, pageId: string}|null} selection
 * @param {Record<string, Array<{pageId?: string, page?: number}>>} pagesByBook - metadata-only scan records
 * @param {boolean} spread
 * @returns {string} '' when nothing is open or the page is not in the scan
 */
export function pageCrumb(selection, pagesByBook, spread) {
  const pos = pagePosition(selection, pagesByBook, spread);
  return pos ? pos.label : '';
}

/**
 * The same, in two parts for the breadcrumb, which mutes the position:
 * `{ names: 'P12 · P13', where: '5–6 of 48' }`, or null.
 */
export function pageCrumbParts(selection, pagesByBook, spread) {
  const pos = pagePosition(selection, pagesByBook, spread);
  return pos ? { names: pos.names, where: pos.where } : null;
}

/** What the open pages show (BookViewer's contentMode), default first: the toolbar's choice and View ▾'s. */
export const CONTENT_CHOICES = Object.freeze([
  { id: 'inktext', label: 'Ink + text', title: 'Ink beside its transcript (text under each page in a spread)' },
  { id: 'strokes', label: 'Ink', title: 'The ink only' },
  { id: 'transcript', label: 'Text', title: 'The transcript only' }
]);
