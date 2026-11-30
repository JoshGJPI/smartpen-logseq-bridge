/**
 * Tests for lib/activity-log.js: the cap, and the unread-error count behind the red dot on the gear.
 */
import { describe, it, expect } from 'vitest';
import { MAX_LOG_ENTRIES, appendLogEntry, unreadErrorCount, newestSeq, problemCount } from '$lib/activity-log.js';

const e = (seq, level = 'info') => ({ seq, level, message: `m${seq}` });

describe('appendLogEntry', () => {
  it('adds newest first', () => {
    expect(appendLogEntry([e(1)], e(2)).map((x) => x.seq)).toEqual([2, 1]);
    expect(appendLogEntry(null, e(1)).length).toBe(1);
  });
  it('keeps a few hundred entries', () => {
    expect(MAX_LOG_ENTRIES).toBeGreaterThanOrEqual(200);
    let log = [];
    for (let i = 1; i <= MAX_LOG_ENTRIES + 5; i++) log = appendLogEntry(log, e(i));
    expect(log.length).toBe(MAX_LOG_ENTRIES);
    expect(log[0].seq).toBe(MAX_LOG_ENTRIES + 5);
  });
  it('takes a smaller cap', () => {
    expect(appendLogEntry([e(1), e(2)], e(3), 2).map((x) => x.seq)).toEqual([3, 1]);
  });
});

describe('unreadErrorCount', () => {
  const log = [e(5, 'error'), e(4, 'warning'), e(3, 'error'), e(2, 'info'), e(1, 'error')];
  it('counts errors newer than the last seen entry', () => {
    expect(unreadErrorCount(log, 0)).toBe(3);
    expect(unreadErrorCount(log, 3)).toBe(1);
    expect(unreadErrorCount(log, 5)).toBe(0);
  });
  it('warnings never count; empty and missing are zero', () => {
    expect(unreadErrorCount([e(9, 'warning')], 0)).toBe(0);
    expect(unreadErrorCount([], 0)).toBe(0);
    expect(unreadErrorCount(null)).toBe(0);
  });
});

describe('newestSeq / problemCount', () => {
  it('reads the newest seq', () => {
    expect(newestSeq([e(3), e(7), e(2)])).toBe(7);
    expect(newestSeq([])).toBe(0);
  });
  it('counts errors and warnings', () => {
    expect(problemCount([e(1, 'error'), e(2, 'warning'), e(3, 'success')])).toBe(2);
    expect(problemCount(undefined)).toBe(0);
  });
});
