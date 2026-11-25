/**
 * create-page.js: "Save copies as page…" (v3.31.0, V4-05), the Editor's duplicated strokes ("copies")
 * written to a page of the data folder.
 *
 * Before 3.31 the dialog offered Overwrite / Append, but both called the append-only save: "Overwrite"
 * stacked the copies at the top left over the existing ink and replaced nothing. The save is still
 * append-only (it never removes a stroke); the choice is only WHERE the copies go: `top` (their top-left
 * corner at the page's 0, 0) or `below` (under the page's lowest ink, with a small gap).
 *
 * The notebook takes a book key ("388", "388v2") and the page a page id ("12", "151b").
 */
import { toBookKey } from './volumes.js';

/** Same rule as main's page-store.cjs PAGE_ID_RE. */
const PAGE_ID_RE = /^\d+[a-zA-Z]?$/;

/** Ncode units left between the page's lowest ink and the copies placed below it. */
export const BELOW_GAP = 5;

/**
 * Read the typed notebook and page.
 * @returns {{ book: string|null, pageId: string|null, page: number|null, suffixed: boolean, error: string|null }}
 *   page: the integer NCode page; suffixed: a letter-suffixed page ("151b")
 */
export function parsePageTarget(bookText, pageText) {
  const bookIn = String(bookText ?? '').trim();
  const pageIn = String(pageText ?? '').trim();
  const book = bookIn ? toBookKey(bookIn) : null;
  const pageId = PAGE_ID_RE.test(pageIn) ? pageIn.replace(/[A-Z]$/, (c) => c.toLowerCase()) : null;
  let error = null;
  if (bookIn && !book) error = 'The notebook is a number, with a volume if it has one: 388 or 388v2.';
  else if (pageIn && !pageId) error = 'The page is a number, with a letter if it has one: 12 or 151b.';
  return {
    book,
    pageId,
    page: pageId ? parseInt(pageId, 10) : null,
    suffixed: !!pageId && /[a-z]$/.test(pageId),
    error
  };
}

/** Lowest y of a page's stored strokes ([x, y, …] tuples), or -Infinity with none. */
export function storedBottom(storedStrokes) {
  let max = -Infinity;
  for (const s of storedStrokes || []) {
    for (const p of s?.points || []) if (Number.isFinite(p?.[1]) && p[1] > max) max = p[1];
  }
  return max;
}

/**
 * Place canvas-format copies (`dotArray`) on the target page.
 * @param {Array<{dotArray: Array<{x:number,y:number}>}>} copies  already normalised to a 0, 0 top-left
 * @param {Array<{points: Array<number[]>}>|null} existing  the page's stored strokes (null = no page)
 * @param {'top'|'below'} placement
 * @returns {Array} new stroke objects (the inputs are not changed)
 */
export function placeCopies(copies, existing, placement) {
  if (placement !== 'below') return copies;
  const bottom = storedBottom(existing);
  if (bottom === -Infinity) return copies;
  let top = Infinity;
  for (const s of copies) for (const d of s.dotArray || []) if (d.y < top) top = d.y;
  if (top === Infinity) return copies;
  const dy = bottom - top + BELOW_GAP;
  return copies.map((s) => ({ ...s, dotArray: (s.dotArray || []).map((d) => ({ ...d, y: d.y + dy })) }));
}

/** "18 copies" / "1 copy". */
export const copiesLabel = (n) => `${n} ${n === 1 ? 'copy' : 'copies'}`;
