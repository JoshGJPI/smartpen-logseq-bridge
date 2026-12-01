import { describe, it, expect, vi } from 'vitest';

vi.mock('../viewer/page-cache.js', () => ({ getCachedPage: vi.fn() }));

import { drawTranscriptPages } from '../canvas-text-render.js';
import { resolveTranscriptLines, buildTranscriptMarkdown } from '../canvas-transcript-copy.js';
import { getCachedPage } from '../viewer/page-cache.js';

const entry = (book, page, text, extra = {}) => ({
  pageKey: `S0/O0/B${book}/P${page}`,
  pageInfo: { book, page },
  pageId: String(page),
  text,
  ...extra
});

describe('drawTranscriptPages', () => {
  const makeRenderer = () => ({
    pageOffsets: new Map([['S3/O1012/B388/P41', {}]]),
    drawPageText: vi.fn(),
    getPageBoundsScreen: vi.fn(() => ({ left: 10, top: 20, width: 300 }))
  });

  it('draws a page found by book and page and returns its overlay', () => {
    const r = makeRenderer();
    const e = entry('388', 41, 'hello');
    const out = drawTranscriptPages(r, [e], 'he');
    expect(r.drawPageText).toHaveBeenCalledWith('S3/O1012/B388/P41', 'hello', 'he');
    expect(out).toEqual([{ key: 'S3/O1012/B388/P41', entry: e, left: 10, top: 20, width: 300 }]);
  });

  it('skips empty text and pages the renderer does not have', () => {
    const r = makeRenderer();
    const out = drawTranscriptPages(r, [entry('388', 41, '   '), entry('388', 99, 'x')], '');
    expect(r.drawPageText).not.toHaveBeenCalled();
    expect(out).toEqual([]);
  });
});

describe('resolveTranscriptLines', () => {
  it('uses the run lines when present', async () => {
    const lines = await resolveTranscriptLines(entry('388', 1, 't', { lines: [{ text: 'a', indentLevel: 0 }] }));
    expect(lines.length).toBe(1);
    expect(getCachedPage).not.toHaveBeenCalled();
  });

  it('reads the saved page, then falls back to the text', async () => {
    getCachedPage.mockResolvedValueOnce({ transcript: { lines: [{ text: 'saved' }] } });
    expect(await resolveTranscriptLines(entry('388', 1, 't'))).toEqual([{ text: 'saved' }]);
    getCachedPage.mockRejectedValueOnce(new Error('gone'));
    const fallback = await resolveTranscriptLines(entry('388', 1, 'plain text'));
    expect(fallback.map(l => l.text)).toEqual(['plain text']);
  });
});

describe('buildTranscriptMarkdown', () => {
  it('is empty when there are no entries', async () => {
    expect(await buildTranscriptMarkdown([], {})).toBe('');
  });
});
