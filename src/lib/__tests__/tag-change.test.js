/**
 * Page-tag change labels (v3.31.0, V4-09): lib/tag-change.js.
 */
import { describe, it, expect } from 'vitest';
import { tagChangeSummary, dismissLabel, keysWithout } from '$lib/tag-change.js';

const names = { tagName: (t) => (t === 'tom' ? 'Tom' : t), pageName: (k) => `JPI Dotted · P${k.split('/')[1]}` };

describe('tagChangeSummary', () => {
  it('names one page, counts several, and only those that changed', () => {
    const prev = { '3017/1': ['tom'], '3017/2': [], '3017/3': ['tom'] };
    const next = { '3017/1': ['tom'], '3017/2': ['tom'], '3017/3': ['tom'], '3017/4': ['tom'] };
    const r = tagChangeSummary(prev, next, { ...names, targeted: ['3017/1', '3017/2', '3017/3', '3017/4'] });
    expect(r.label).toBe('Added Tom to 2 pages · 2 already had it');
    expect(r.changed).toBe(2);
    expect(tagChangeSummary({}, { '3017/9': ['tom'] }, names).label).toBe('Added Tom to JPI Dotted · P9');
  });

  it('names the block corrections a removed tag takes with it', () => {
    const prev = { '3017/142': ['2327-018', 'tom'] };
    const next = { '3017/142': ['tom'] };
    const prevBlocks = { '3017/142': { '2327-018': { add: ['a'], remove: ['b'] } } };
    const r = tagChangeSummary(prev, next, { ...names, prevBlocks, nextBlocks: {} });
    expect(r.label).toBe('Removed 2327-018 from JPI Dotted · P142 and its 2 block corrections');
    expect(r.corrections).toBe(2);
  });

  it('joins several changes and is null when nothing changed', () => {
    const r = tagChangeSummary({ '1/1': ['a'] }, { '1/1': ['b'] }, names);
    expect(r.label).toBe('Added b to JPI Dotted · P1; Removed a from JPI Dotted · P1');
    expect(tagChangeSummary({ '1/1': ['a'] }, { '1/1': ['a'] }, names).label).toBe(null);
    expect(tagChangeSummary({ '1/1': ['a'] }, { '1/1': ['a'] }, { ...names, targeted: ['1/1'] }).label).toBe(null);
  });
});

describe('helpers', () => {
  it('dismissLabel', () => {
    expect(dismissLabel('P2026-141', ['3017/2'], names.pageName)).toBe('Dismissed P2026-141 on JPI Dotted · P2');
    expect(dismissLabel('P2026-141', ['a', 'b', 'c'])).toBe('Dismissed P2026-141 on 3 pages');
  });

  it('keysWithout', () => {
    expect(keysWithout({ a: ['x'], b: [] }, ['a', 'b', 'c'], 'x')).toEqual(['b', 'c']);
    expect(keysWithout(null, null, 'x')).toEqual([]);
  });
});
