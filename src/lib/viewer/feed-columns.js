/**
 * feed-columns: how the Timeline feed shares out its width (Field Book slice 2).
 *
 * Margin | text, when the Transcript switch is on | ink | the "Points to" column, when it shows. FeedPart.svelte's grid
 * takes the text's width from here. The ink's width is worked out rather than measured, so a day whose pages aren't
 * read yet can guess its height (lib/timeline-feed.js estimateDayHeight). `widths` are the sizes dragged
 * (stores/panel-widths.js); each is cut to what the pane has room for, never changed there.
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
const BOTH = 1180;        // text and ink together, until dragged
const INK_ALONE = 820;    // the ink without text: past this a line of handwriting is too large to read at a glance
const TEXT_SHARE = 5 / 13;
const INK_LEAST = 320;    // what the text, or the column, leaves the ink
const TEXT_LEAST = 160;

/**
 * @param {number} pane   the feed's width, px
 * @param {boolean} panel the "Points to" column shows
 * @param {{ text?: boolean, widths?: object }} [opts] text: the transcript shows beside the ink
 * @returns {{ aside: number, text: number, max: number, pxPerUnit: number }} the column's width, the text's, the whole
 *   feed's widest, and ink px per Ncode unit
 */
export function feedColumns(pane, panel, { text = false, widths = {} } = {}) {
  const room = Math.max(0, (pane || 0) - MARGIN - INDENT - EDGE);
  const usual = Math.min(ASIDE[1], Math.max(ASIDE[0], (pane || 0) * 0.145));
  const aside = Math.round(Math.max(ASIDE[0] - 28, Math.min(widths['feed-points'] ?? usual, Math.max(usual, room - ASIDE_GAP - INK_LEAST * 1.5))));
  const beside = panel ? aside + ASIDE_GAP : 0;
  const want = text ? widths['feed-both'] ?? BOTH : widths['feed-ink'] ?? INK_ALONE;
  const content = Math.min(want, Math.max(0, room - beside));
  const open = Math.max(0, content - COLUMN_GAP);
  const textW = text ? Math.round(Math.max(TEXT_LEAST, Math.min(widths['feed-text'] ?? open * TEXT_SHARE, open - INK_LEAST))) : 0;
  const ink = text ? Math.max(0, open - textW) : content;
  return { aside, text: textW, max: want + MARGIN + INDENT + EDGE + beside, pxPerUnit: Math.max(4, ink / PAGE_MIN_WIDTH) };
}
