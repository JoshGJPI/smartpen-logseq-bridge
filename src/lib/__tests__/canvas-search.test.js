import { describe, it, expect } from 'vitest';
import { buildIndex, search, countHits, makeSnippet, MAX_RESULTS } from '../canvas-search.js';

const pagesMap = new Map([
  ['S3/O1012/B388/P2', [1, 2, 3]],
  ['S3/O1012/B388/P10', []],
  ['junk', []]
]);

describe('canvas-search', () => {
  it('builds one entry per well-formed page key, sorted naturally', () => {
    const idx = buildIndex(pagesMap, [], [], {});
    expect(idx.map(e => e.page)).toEqual([2, 10]);
    expect(idx[0].strokeCount).toBe(3);
  });

  it('prefers fresh transcriptions over saved text', () => {
    const fresh = [{ pageInfo: { book: '388', page: 2 }, text: 'fresh words' }];
    const saved = [{ book: '388', page: 2, transcriptionText: 'old words' }];
    expect(buildIndex(pagesMap, fresh, saved, {})[0].text).toBe('fresh words');
    expect(buildIndex(pagesMap, [], saved, {})[0].text).toBe('old words');
  });

  it('returns nothing for an empty query and finds text with a snippet', () => {
    const saved = [{ book: '388', page: 2, transcriptionText: 'the footing schedule is here' }];
    const idx = buildIndex(pagesMap, [], saved, {});
    expect(search(idx, '  ')).toEqual([]);
    const r = search(idx, 'footing');
    expect(r).toHaveLength(1);
    expect(r[0].hits).toBe(1);
    expect(r[0].snippet.match).toBe('footing');
  });

  it('counts non-overlapping hits and caps results', () => {
    expect(countHits('aaaa', 'aa')).toBe(2);
    const many = Array.from({ length: 30 }, (_, i) => ({ label: `x${i}`, rawKey: '', text: '' }));
    expect(search(many, 'x')).toHaveLength(MAX_RESULTS);
  });

  it('marks clipped snippet edges', () => {
    const text = 'a'.repeat(100) + 'NEEDLE' + 'b'.repeat(100);
    const s = makeSnippet(text, 100, 6);
    expect(s.before.startsWith('…')).toBe(true);
    expect(s.after.endsWith('…')).toBe(true);
  });
});
