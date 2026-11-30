/**
 * The Activity log dialog's filters and Copy (v4.0.0): lib/activity-log-view.js.
 */
import { describe, it, expect } from 'vitest';
import { LOG_FILTERS, levelCounts, filterLog, logCopyText } from '$lib/activity-log-view.js';

const e = (id, level, message, time = '10:00') => ({ id, level, message, time });
const log = [e(3, 'error', 'third'), e(2, 'info', 'second'), e(1, 'error', 'first')];

describe('activity log view', () => {
  it('counts per level', () => {
    expect(levelCounts(log)).toEqual({ all: 3, error: 2, info: 1 });
    expect(levelCounts(null)).toEqual({ all: 0 });
  });
  it('filters', () => {
    expect(filterLog(log, 'all')).toBe(log);
    expect(filterLog(log, 'error').map((x) => x.id)).toEqual([3, 1]);
    expect(filterLog(null, 'error')).toEqual([]);
  });
  it('copies oldest first', () => {
    expect(logCopyText(log)).toBe('[10:00] ERROR: first\n[10:00] INFO: second\n[10:00] ERROR: third');
    expect(logCopyText([])).toBe('');
  });
  it('lists the filters with All first', () => {
    expect(LOG_FILTERS[0].id).toBe('all');
  });
});
