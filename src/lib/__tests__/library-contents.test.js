import { describe, it, expect } from 'vitest';
import { buildContents, isToRelink, toRelinkCount, pageStatusMark } from '$lib/library-contents.js';

const rec = (book, pageId, transcribed = true) => ({ book, page: parseInt(pageId, 10), pageId, transcribed, strokeCount: 5 });
const index = { pages: { '388/1': { linked: true }, '388/2': { linked: false }, '388/3': { linked: null }, '388/4': { linked: false } } };

describe('status marks (v4.0.0, V4-21)', () => {
  it('to relink = transcribed and the index says not linked; unknown is not', () => {
    expect(isToRelink(index, '388', '2', true)).toBe(true);
    expect(isToRelink(index, '388', '1', true)).toBe(false);
    expect(isToRelink(index, '388', '3', true)).toBe(false);
    expect(isToRelink(index, '388', '9', true)).toBe(false);
    expect(isToRelink(index, '388', '2', false)).toBe(false);
    expect(isToRelink(null, '388', '2', true)).toBe(false);
  });

  it('toRelinkCount counts one notebook; buildContents uses the same rule', () => {
    const records = [rec('388', '1'), rec('388', '2'), rec('388', '3'), rec('388', '4', false)];
    expect(toRelinkCount(records, '388', index)).toBe(1);
    expect(toRelinkCount(null, '388', index)).toBe(0);
    const c = buildContents({ 388: records }, ['388'], undefined, index)[0];
    expect(c.unlinked).toBe(1);
    expect(c.pages.map((p) => p.unlinked)).toEqual([false, true, false, false]);
  });

  it('✓ transcribed, ↻ to relink, no mark when not transcribed', () => {
    expect(pageStatusMark(true, false).mark).toBe('✓');
    expect(pageStatusMark(true, true).mark).toBe('↻');
    expect(pageStatusMark(false, true)).toEqual({ mark: '', label: 'not transcribed' });
  });
});
