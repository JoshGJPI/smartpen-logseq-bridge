/** Blocks list grouping and expansion (v4.0.3). Made-up entries. */
import { describe, it, expect } from 'vitest';
import { groupBlocks, visibleChildren, blockId } from '../tag-block-groups.js';
import { tagBlockEntries } from '../tag-scope.js';

const rec = (book, page) => ({ book, page, pageId: String(page) });
const E = (book, page, root, first, last, lastMs) => ({
  key: `${book}/${page}`, record: rec(book, page), root, first, last, lastMs, children: [], more: 0
});

describe('visibleChildren', () => {
  const kids = Array.from({ length: 16 }, (_, i) => ({ index: i, text: `l${i}`, depth: 1 }));
  it('cuts at 12 and counts the rest', () => {
    const v = visibleChildren(kids, false);
    expect(v.shown).toHaveLength(12);
    expect(v.more).toBe(4);
  });
  it('shows every line when expanded', () => {
    const v = visibleChildren(kids, true);
    expect(v.shown).toHaveLength(16);
    expect(v.more).toBe(0);
  });
  it('handles short and missing lists', () => {
    expect(visibleChildren(kids.slice(0, 3), false).more).toBe(0);
    expect(visibleChildren(null, false)).toEqual({ shown: [], more: 0 });
  });
});

describe('groupBlocks', () => {
  const entries = [
    E('3', 34, 0, '2026-11-30', '2026-11-30', 30),
    E('3', 12, 5, '2026-11-30', '2026-11-30', 29),
    E('2', 191, 0, '2026-11-18', '2026-11-20', 20),
    E('2', 7, 0, null, null, null)
  ];
  it('Last written: one group per day in the given order, undated last', () => {
    const g = groupBlocks(entries, 'recent');
    expect(g.map((x) => x.id)).toEqual(['2026-11-30', '2026-11-20', 'undated']);
    expect(g[0].entries).toHaveLength(2);
    expect(g[0].heading).toBe('Nov 30, 2026');
    expect(g[2].heading).toBe('No timed ink');
  });
  it('Page order: one group per page, notebook then page, with the days beside', () => {
    const g = groupBlocks(entries, 'notebook');
    expect(g.map((x) => x.id)).toEqual(['2/7', '2/191', '3/12', '3/34']);
    expect(g[1].sub).toBe('Nov 18 – Nov 20, 2026');
    expect(g[0].sub).toBe('');
  });
  it('keeps two blocks of one page together, by line', () => {
    const g = groupBlocks([E('3', 12, 9, null, null, null), E('3', 12, 2, null, null, null)], 'notebook');
    expect(g).toHaveLength(1);
    expect(g[0].entries.map((e) => e.root)).toEqual([2, 9]);
  });
  it('is empty for no entries', () => {
    expect(groupBlocks([], 'recent')).toEqual([]);
    expect(groupBlocks(null, 'notebook')).toEqual([]);
  });
  it('blockId tells two blocks of a page apart', () => {
    expect(blockId(entries[0])).not.toBe(blockId(E('3', 34, 4)));
  });
});

describe('tagBlockEntries maxChildren', () => {
  const text = ['P2026-201 scope', ...Array.from({ length: 15 }, (_, i) => `  line ${i}`)].join('\n');
  const records = [{ book: '3', page: 1, pageId: '1', transcriptionText: text }];
  it('keeps 12 by default and every line when asked', () => {
    const d = tagBlockEntries(records, { tag: 'P2026-201' });
    expect(d[0].children).toHaveLength(12);
    expect(d[0].more).toBe(3);
    const all = tagBlockEntries(records, { tag: 'P2026-201', maxChildren: Infinity });
    expect(all[0].children).toHaveLength(15);
    expect(all[0].more).toBe(0);
  });
});
