/**
 * feed-columns: how the Timeline feed shares out its width (Field Book slice 2).
 *
 * Margin | text (5 parts) | ink (8 parts) | the "Points to" column, when it shows. FeedPart.svelte's grid and these
 * numbers say the same thing; change both. The ink's width is worked out here rather than measured, so a day whose
 * pages aren't read yet can guess its height (lib/timeline-feed.js estimateDayHeight).
 */
import { PAGE_MIN_WIDTH } from '../timeline-feed.js';

/** The narrowest pane with room for the "Points to" column. */
export const PANEL_MIN_PANE = 1000;

const MARGIN = 156;       // --margin-col
const INDENT = 24;        // MarginRow's content padding
const EDGE = 24;          // .tf-col's right padding
const COLUMN_GAP = 24;    // between text and ink
const ASIDE_GAP = 26;     // FeedDay .with-panel
const ASIDE = [208, 300];
const CONTENT_MAX = 1180; // past this a line of handwriting is too large to read at a glance
const INK_SHARE = 8 / 13;

/**
 * @param {number} pane   the feed's width, px
 * @param {boolean} panel the "Points to" column shows
 * @returns {{ aside: number, max: number, pxPerUnit: number }} the column's width, the whole feed's widest, and ink
 *   px per Ncode unit
 */
export function feedColumns(pane, panel) {
  const aside = Math.round(Math.min(ASIDE[1], Math.max(ASIDE[0], (pane || 0) * 0.145)));
  const beside = panel ? aside + ASIDE_GAP : 0;
  const fixed = MARGIN + INDENT + EDGE + beside;
  const content = Math.min(CONTENT_MAX, Math.max(0, (pane || 0) - fixed));
  const ink = Math.max(0, content - COLUMN_GAP) * INK_SHARE;
  return { aside, max: CONTENT_MAX + fixed, pxPerUnit: Math.max(4, ink / PAGE_MIN_WIDTH) };
}
