/**
 * feed-lines: which transcript lines stand beside a sitting's ink on the Timeline (Field Book slice 2).
 *
 * Read from the page the feed already holds for its ink, so it costs no page read. Only a page whose links can be
 * trusted (lib/viewer/ink-text.js isTrustworthyTranscript) can say which lines a sitting wrote; elsewhere the page's
 * whole text is given and the part says so.
 */
import { isKindLine, isSketchLine } from '../line-kinds.js';
import { taskStateOf } from '../tasks.js';

/** A first line longer than this is a note, not a title. */
export const TITLE_MAX = 60;

/** Rows always shown before "N more lines", and a row's height (FeedLines.svelte). */
export const MIN_ROWS = 6;
export const ROW_PX = 34;

function row(line, index) {
  return {
    index,
    id: line.id,
    text: String(line.text || '').trim(),
    depth: Math.max(0, Math.min(6, line.indentLevel || 0)),
    task: isKindLine(line) ? null : taskStateOf(line),
    sketch: isSketchLine(line)
  };
}

/**
 * The lines whose ink is in the sitting. A line with no ink of its own (typed in, or relinked without) goes with the
 * line above it, or with the first one that has ink; under a tag filter (`scoped`) it is left out, because the ink
 * can't say it belongs to the blocks.
 */
function ownLines(lines, pageStrokes, mine, scoped) {
  const inked = new Set();
  const ours = new Set();
  for (const s of pageStrokes) {
    if (!s || !s.lineId) continue;
    inked.add(s.lineId);
    if (mine.has(s)) ours.add(s.lineId);
  }
  const first = lines.find((l) => l && inked.has(l.id));
  let on = !!first && ours.has(first.id);
  const out = [];
  lines.forEach((l, i) => {
    if (!l) return;
    if (inked.has(l.id)) on = ours.has(l.id);
    else if (scoped) return;
    if (on) out.push(row(l, i));
  });
  return out;
}

/** The list starts at the margin whatever level its lines are at, keeping the steps between them. */
function outdented(rows) {
  const least = Math.min(...rows.map((r) => r.depth));
  return least > 0 ? rows.map((r) => ({ ...r, depth: r.depth - least })) : rows;
}

/**
 * @param {object} doc  the PageDoc
 * @param {Set<object>} mine  the sitting's strokes on this page (the doc's own objects)
 * @param {{ trusted: boolean, scoped?: boolean }} opts
 * @returns {{ kind: 'lines'|'page'|'none'|'unread'|'not-text', title: string, lines: Array<{index: number, id: string,
 *   text: string, depth: number, task: string|null, sketch: boolean}> }}
 *   'page': the whole page's text, since its lines aren't linked to ink; 'none': the page isn't transcribed;
 *   'unread': the page has text but this ink isn't in it; 'not-text': all of it is marked Not text.
 */
export function sittingText(doc, mine, { trusted, scoped = false }) {
  const lines = (doc && doc.transcript && doc.transcript.lines) || [];
  const pageStrokes = (doc && doc.strokes) || [];
  const strokes = [...(mine || [])];
  const hasText = lines.some((l) => l && String(l.text || '').trim());
  const none = {
    kind: strokes.length && strokes.every((s) => s.textless) ? 'not-text' : hasText ? 'unread' : 'none', title: '', lines: []
  };
  if (!lines.length) return none;

  let kind = 'lines';
  let rows;
  if (trusted) rows = ownLines(lines, pageStrokes, mine, scoped);
  else {
    rows = lines.map(row);
    // A page written in this one sitting: its text is the sitting's, linked or not.
    if (pageStrokes.some((s) => !mine.has(s))) kind = 'page';
  }
  rows = rows.filter((r) => r.text);
  if (!rows.length) return none;

  const [head] = rows;
  if (head.depth === 0 && !head.task && !head.sketch && head.text.length <= TITLE_MAX) {
    return { kind, title: head.text, lines: outdented(rows.slice(1)) };
  }
  return { kind, title: '', lines: outdented(rows) };
}

/** How many rows fit beside the ink; a list that would hide only one line shows it instead of "1 more line". */
export function rowsShown(count, inkHeight) {
  const fit = Math.max(MIN_ROWS, Math.floor((inkHeight || 0) / ROW_PX));
  return count <= fit + 1 ? count : fit;
}
