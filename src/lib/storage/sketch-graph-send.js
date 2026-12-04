/**
 * sketch-graph-send.js - Send one sketch line to the LogSeq graph (v4.9.0): the tag
 * page Sketches strip's `+`.
 *
 * Only the strokes linked to that sketch line go out, through the same additive,
 * transcript-free path as the Editor's selection export (`graph-export.js`): strokes
 * already in the graph asset are skipped by id, never doubled. The sketch's own
 * `bounds` give a ready `{{renderer :smartpen-sketch, smartpen/B###/P##, minX, minY,
 * maxX, maxY}}` block for the JPI Tools plugin, so no crop has to be picked in the
 * Visualizer. The plugin keeps a stroke when any point is inside the box, and other
 * sketches on the same page sit in the same asset, so the box is the sketch's own,
 * rounded outward only to 2 decimals.
 *
 * Volume 2+ notebooks are refused here, before any read: the plugin keys assets by
 * NCode book alone (main's `requireGraphBook` refuses them too).
 */
import { getPage } from './local-store.js';
import { exportStoredStrokesToGraphPage } from './graph-export.js';
import { isSketchLine } from '$lib/line-kinds.js';
import { parseBookKey } from '$lib/volumes.js';

const floor2 = (n) => Math.floor(n * 100) / 100;
const ceil2 = (n) => Math.ceil(n * 100) / 100;

/** Why a book can't be sent, or null. */
export function sketchSendRefusal(book) {
  const parsed = parseBookKey(book);
  if (!parsed) return 'This notebook has no NCode book number to send it under.';
  if (parsed.volume > 1) {
    return `Vol ${parsed.volume} notebooks can't be sent to LogSeq yet: the JPI Tools plugin knows one volume per book.`;
  }
  return null;
}

/** The sketch line `lineId` of a PageDoc and its linked strokes (stored shape). */
export function sketchStrokesOf(doc, lineId) {
  const line = (doc?.transcript?.lines || []).find((l) => l && l.id === lineId) || null;
  if (!isSketchLine(line)) return { line: null, strokes: [] };
  const strokes = (doc.strokes || []).filter((s) => s && s.lineId === lineId && !s.textless);
  return { line, strokes };
}

/** Bounds of stored strokes, or null when there are no points. */
export function strokesBounds(strokes) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of strokes || []) {
    for (const p of s.points || []) {
      const [x, y] = p;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null;
}

/**
 * The plugin's renderer block for a page, cropped to `bounds` (the whole page when
 * there are none). The page ref is the plugin's `smartpen/B###/P##` (suffix kept).
 */
export function sketchMacro(book, pageId, bounds) {
  const parsed = parseBookKey(book);
  const ncode = parsed ? parsed.ncodeBook : book;
  const ref = `smartpen/B${ncode}/P${String(pageId).replace(/^P/i, '')}`;
  if (!bounds) return `{{renderer :smartpen-sketch, ${ref}}}`;
  const box = [floor2(bounds.minX), floor2(bounds.minY), ceil2(bounds.maxX), ceil2(bounds.maxY)];
  return `{{renderer :smartpen-sketch, ${ref}, ${box.join(', ')}}}`;
}

/**
 * Send one sketch line's strokes to the graph.
 * @returns {Promise<{ ok: boolean, error?: string, added?: number, duplicates?: number,
 *   total?: number, macro?: string, label?: string }>}
 */
export async function sendSketchToGraph({ book, pageId, lineId, ready }) {
  if (!ready) return { ok: false, error: 'No LogSeq graph folder set: choose one in Settings → LogSeq export.' };
  const refusal = sketchSendRefusal(book);
  if (refusal) return { ok: false, error: refusal };

  const doc = await getPage(book, pageId);
  if (!doc) return { ok: false, error: 'Could not read the page.' };
  const { line, strokes } = sketchStrokesOf(doc, lineId);
  if (!line) return { ok: false, error: 'That sketch is no longer on the page.' };
  if (!strokes.length) return { ok: false, error: 'That sketch has no ink linked to it.' };

  const r = await exportStoredStrokesToGraphPage({
    book: parseBookKey(book).ncodeBook,
    pageId,
    page: doc.pageInfo?.page,
    strokes,
    sourcePageInfo: doc.pageInfo || null
  });
  if (!r.success) return { ok: false, error: r.error };

  return {
    ok: true,
    added: r.added,
    duplicates: r.duplicates,
    total: r.total,
    label: line.text,
    macro: sketchMacro(book, pageId, strokesBounds(strokes) || line.bounds || null)
  };
}
