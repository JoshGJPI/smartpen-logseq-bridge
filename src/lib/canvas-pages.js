/**
 * canvas-pages — the pages on the Editor's canvas, for the On canvas tab and
 * the bottom bar's Pages ▾ (v4.0.0, V4-22). Pure.
 *
 * Pages are keyed as the `pages` store keys them ("S3/O1012/B388v2/P12");
 * pendingChanges keys them "B388v2/P12".
 */
import { compareBookKeys, BOOK_KEY_FRAGMENT } from './volumes.js';

const CANVAS_KEY_RE = new RegExp(`^S(\\d+)\\/O(\\d+)\\/B(${BOOK_KEY_FRAGMENT})\\/P(\\d+)$`);

/** "S3/O1012/B388v2/P12" → { book: '388v2', page: 12 }, else null. */
export function parseCanvasKey(key) {
  const m = typeof key === 'string' ? key.match(CANVAS_KEY_RE) : null;
  return m ? { book: m[3], page: Number(m[4]) } : null;
}

/**
 * The pages to show after the canvas's pages changed: new pages are shown,
 * pages that left are dropped, the rest keep their tick.
 * @param {Set<string>} current  shown keys
 * @param {string[]} previousOptions  page keys before
 * @param {string[]} options  page keys now
 * @returns {Set<string>}
 */
export function nextShownPages(current, previousOptions, options) {
  const before = new Set(previousOptions || []);
  const out = new Set();
  for (const k of options || []) {
    if (!before.has(k) || current?.has(k)) out.add(k);
  }
  return out;
}

/**
 * One row per page on the canvas.
 * @param {Array} strokes  the strokes store
 * @param {{ changes?: Map, shown?: Set<string>, tags?: Object<string,string[]> }} ctx
 * @returns {Array<{ key, book, page, pageId, indices:number[], count:number, added:number,
 *   deleted:number, other:number, unsaved:boolean, shown:boolean, tagCount:number }>}
 */
export function canvasPageRows(strokes, { changes = new Map(), shown = new Set(), tags = {} } = {}) {
  const groups = new Map();
  (strokes || []).forEach((s, i) => {
    const pi = s?.pageInfo || {};
    const key = `S${pi.section || 0}/O${pi.owner || 0}/B${pi.book || 0}/P${pi.page || 0}`;
    if (!groups.has(key)) groups.set(key, { key, book: String(pi.book ?? 0), page: Number(pi.page || 0), indices: [] });
    groups.get(key).indices.push(i);
  });
  const rows = [...groups.values()].map((g) => {
    const c = changes.get(`B${g.book}/P${g.page}`);
    const len = (b) => (c?.[b] || []).length;
    const added = len('additions');
    const deleted = len('deletions');
    const other = len('edits') + len('modifications') + len('retimes') + len('moves');
    const pageId = `${g.book}/${g.page}`;
    return {
      ...g,
      pageId,
      count: g.indices.length,
      added,
      deleted,
      other,
      unsaved: added + deleted + other > 0,
      shown: shown.has(g.key),
      tagCount: (tags[pageId] || []).length
    };
  });
  return rows.sort((a, b) => compareBookKeys(a.book, b.book) || a.page - b.page);
}

/** "09:14:02", local time; '' for a stroke without a time. */
export function strokeTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/**
 * One row per stroke of a page, in time order, with what the On canvas tab
 * says about it.
 * @param {Array} strokes  the strokes store
 * @param {number[]} indices  the page's positions
 * @param {{ deleted?: Set<number>, selected?: Set<number>, change?: object,
 *           lines?: Map<string, {n:number, text:string}> }} ctx
 *   `change` is the page's pendingChanges entry; `lines` maps a line id to its
 *   number and text on the saved page.
 */
export function strokeRows(strokes, indices, { deleted = new Set(), selected = new Set(), change = null, lines = new Map() } = {}) {
  const unsavedSet = new Set([
    ...(change?.additions || []), ...(change?.edits || []), ...(change?.modifications || []), ...(change?.retimes || [])
  ]);
  return (indices || [])
    .map((i) => ({ i, s: strokes?.[i] }))
    .filter(({ s }) => s)
    .sort((a, b) => (a.s.startTime || 0) - (b.s.startTime || 0))
    .map(({ i, s }) => {
      const flags = [];
      if (s.textless === true) flags.push('Not text');
      if (s.sketch) flags.push('Pressure ink');
      const line = s.blockUuid ? lines.get(s.blockUuid) : null;
      if (line) flags.push(`line ${line.n} "${clip(line.text, 30)}"`);
      if (deleted.has(i)) flags.push('marked for deletion');
      else if (unsavedSet.has(i)) flags.push('unsaved');
      return {
        index: i,
        time: strokeTime(s.startTime),
        points: Array.isArray(s.dotArray) ? s.dotArray.length : 0,
        flags,
        selected: selected.has(i)
      };
    });
}

function clip(text, n) {
  const t = String(text || '').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/** A saved transcript's lines as id → { n (1-based), text }. */
export function lineIndex(lines) {
  const out = new Map();
  (lines || []).forEach((l, k) => { if (l?.id) out.set(l.id, { n: k + 1, text: l.text || '' }); });
  return out;
}
