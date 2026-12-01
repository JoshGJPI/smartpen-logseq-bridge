/**
 * Grouping for a tag page's Blocks list (v4.0.3). Pure: the sort toggle decides
 * the heading. 'recent' (Last written): one group per day, newest first, each
 * block carrying its notebook · page as a small line. 'notebook' (Page order):
 * one group per page, in notebook then page order, the days written beside it.
 */

import { compareRecords } from './tags.js';
import { writtenRange } from './library-home.js';

/** Lines kept under a root before "… N more lines". */
export const BLOCK_LINES_SHOWN = 12;

/**
 * The lines to show for a block: the first `limit` unless expanded.
 * @param {Array<object>} children  every line under the root
 * @returns {{shown: Array<object>, more: number}}
 */
export function visibleChildren(children, expanded, limit = BLOCK_LINES_SHOWN) {
  const list = Array.isArray(children) ? children : [];
  if (expanded || list.length <= limit) return { shown: list, more: 0 };
  return { shown: list.slice(0, limit), more: list.length - limit };
}

/** A block's identity for expand state. */
export const blockId = (e) => `${e.key}:${e.root}`;

/**
 * @param {Array<object>} entries  `tagBlockEntries()` output (newest first)
 * @param {'notebook'|'recent'} order
 * @returns {Array<{id: string, kind: 'day'|'page', heading: string, sub: string, record: object|null, entries: Array<object>}>}
 */
export function groupBlocks(entries, order) {
  const groups = [];
  const byId = new Map();
  const add = (id, make, e) => {
    let g = byId.get(id);
    if (!g) { g = { id, ...make(), entries: [] }; byId.set(id, g); groups.push(g); }
    g.entries.push(e);
  };
  if (order === 'recent') {
    // Entries arrive newest first, so groups come out in that order; undated last.
    for (const e of entries || []) {
      const day = e.last || '';
      add(day || 'undated', () => ({ kind: 'day', heading: day ? writtenRange(day, day) : 'No timed ink', sub: '', record: null }), e);
    }
    return groups;
  }
  const sorted = [...(entries || [])].sort((a, b) => compareRecords(a.record, b.record) || a.root - b.root);
  for (const e of sorted) {
    add(e.key, () => ({ kind: 'page', heading: '', sub: writtenRange(e.first, e.last), record: e.record }), e);
  }
  return groups;
}
