/**
 * What an item shows (pure). `item.source` is one of
 *   { kind: 'page', book, page }
 *   { kind: 'sketch', book, page, line }   a marked sketch: the ink linked to that transcript line
 *   { kind: 'strokes', book, page, ids }   strokes picked in the Editor
 * or typed words (words.js), or a kind a later version made, which is kept and drawn as an empty box. `hidden` / `only` (hide.js) work on top.
 */
import { plural } from '../plural.js';

/** Fields each kind can't do without, and what they are. */
export const SOURCE_FIELDS = Object.freeze({ page: [], sketch: ['line'], strokes: ['ids'] });
export const isKnownSource = (source) => Object.hasOwn(SOURCE_FIELDS, source.kind);

export const pageKey = (book, page) => `${book}/${page}`;

/** The key of the page an item's ink is on, "1211/17", or null for a kind this version doesn't know. */
export const sourceKey = (item) => (isKnownSource(item.source) ? pageKey(item.source.book, item.source.page) : null);

const parts = new WeakMap(); // page ink → its sketches by line, its picks by id list

/**
 * The source's part of its page's ink, as prepareInk() gives a page (with no strokes when none of it is there). The same
 * object for the same page ink, so nothing drawn from it is made again.
 */
export function inkOfSource(ink, source) {
  if (source.kind === 'page') return ink;
  if (!parts.has(ink)) parts.set(ink, { sketch: new Map(), strokes: new WeakMap() });
  const known = parts.get(ink)[source.kind];
  const key = source.kind === 'sketch' ? source.line : source.ids;
  if (!known.has(key)) {
    const ids = source.kind === 'strokes' && new Set(source.ids);
    const strokes = ink.strokes.filter((s) => (ids ? ids.has(s.id) : s.line === source.line));
    known.set(key, { ...ink, strokes, marked: strokes.filter((s) => s.marked).length, pressed: strokes.filter((s) => s.force).length });
  }
  return known.get(key);
}

/** Where an item comes from, in words. `pageName`: its page's name. */
export function sourceText(source, pageName) {
  if (source.kind === 'text') return source.text.trim() || 'Empty text';
  if (source.kind === 'page') return pageName;
  if (source.kind === 'sketch') return `Sketch on ${pageName}`;
  if (source.kind === 'strokes') return `${source.ids.length.toLocaleString()} ${plural(source.ids.length, 'stroke')} from ${pageName}`;
  return 'Another kind of source';
}

/** Why an item has no ink to show ('' = it has). `state`: stores/sheet-ink.js; `gone`: the page itself is. */
export function sourceProblem({ state, gone }, source) {
  if (source.kind === 'text' && state !== 'loading') return { missing: 'Your letters are not in this data folder', failed: 'Your letters can’t be read' }[state] || '';
  if (state === 'missing') return gone || source.kind === 'page' ? 'Its page is gone' : source.kind === 'sketch' ? 'The sketch is gone' : 'Its strokes are gone';
  return { loading: 'Loading…', failed: 'Its page can’t be read', unknown: 'Needs a newer version of the app' }[state] || '';
}

/**
 * The Editor's selected strokes as sources, one per page: only strokes the page file holds as they are now.
 * @param {Array} all  canvas strokes
 * @param {Iterable<number>} indices
 * @param {Map<string, Map<string, any>>} onDisk  "B1211/P17" → what the page file has, by stroke id
 * @param {Set<number>} deleted  positions marked for deletion
 * @returns {{ sources: Array<{kind: 'strokes', book: string, page: string, ids: string[]}>, taken: number, left: number }}
 */
export function pickedSources(all, indices, onDisk, deleted) {
  const pages = new Map();
  let taken = 0;
  let left = 0;
  for (const i of indices) {
    const s = all[i];
    if (!s) continue;
    const { book, page } = s.pageInfo || {};
    const id = `s${s.startTime}`;
    if (deleted.has(i) || s.movedFrom || s.retimedFrom || !onDisk.get(`B${book}/P${page}`)?.has(id)) {
      left++;
      continue;
    }
    const key = pageKey(book, page);
    if (!pages.has(key)) pages.set(key, { kind: 'strokes', book: String(book), page: String(page), ids: [] });
    pages.get(key).ids.push(id);
    taken++;
  }
  return { sources: [...pages.values()], taken, left };
}
