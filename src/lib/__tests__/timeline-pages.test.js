/**
 * The capture-date index's refresh of named pages (v4.0.2):
 * electron/timeline-pages.cjs (main) and lib/timeline.js timelineRequest /
 * mergeTimelineRequests (the renderer's one-pass-at-a-time queue).
 */
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import path from 'path';
import { timelineRequest, mergeTimelineRequests } from '$lib/timeline.js';

const require = createRequire(import.meta.url);
const { timelineTargets, refreshTimelineEntries } = require('../../../electron/timeline-pages.cjs');

const ROOT = path.resolve('/data');

describe('timelineTargets', () => {
  it('builds one target per page, with its file and parsed page number', () => {
    const t = timelineTargets(ROOT, [{ book: '388v2', page: 26 }, { book: 390, pageId: '151b' }]);
    expect(t).toEqual([
      { key: '388v2/26', book: '388v2', page: 26, pageId: '26', suffix: '', path: path.join(ROOT, 'pages', 'B388v2', 'P26.json') },
      { key: '390/151b', book: '390', page: 151, pageId: '151b', suffix: 'b', path: path.join(ROOT, 'pages', 'B390', 'P151b.json') }
    ]);
  });

  it('drops duplicates and anything a path guard refuses', () => {
    const t = timelineTargets(ROOT, [
      { book: '388', page: 1 }, { book: '388', pageId: '1' },
      { book: '../x', page: 1 }, { book: '388', page: '../1' }, { book: '0388', page: 2 }, null, 'junk'
    ]);
    expect(t.map((x) => x.key)).toEqual(['388/1']);
  });

  it('an empty or missing list has no targets', () => {
    expect(timelineTargets(ROOT, [])).toEqual([]);
    expect(timelineTargets(ROOT, undefined)).toEqual([]);
  });
});

describe('refreshTimelineEntries', () => {
  const a = { book: '1', pageId: '1', days: { '2026-12-01': 3 } };
  const b = { book: '1', pageId: '2', days: { '2026-11-30': 5 } };
  const target = (key) => ({ key });

  it('replaces only the named pages and keeps the rest', async () => {
    const fresh = { book: '1', pageId: '1', days: { '2026-12-01': 4 } };
    const { pages, changed } = await refreshTimelineEntries({ '1/1': a, '1/2': b }, [target('1/1')], async () => fresh);
    expect(pages).toEqual({ '1/1': fresh, '1/2': b });
    expect(changed).toBe(true);
  });

  it('adds a new page', async () => {
    const { pages, changed } = await refreshTimelineEntries({ '1/1': a }, [target('1/2')], async () => b);
    expect(Object.keys(pages)).toEqual(['1/1', '1/2']);
    expect(changed).toBe(true);
  });

  it('drops a page whose file is gone (a volume move emptied it)', async () => {
    const { pages, changed } = await refreshTimelineEntries({ '1/1': a, '1/2': b }, [target('1/2')], async () => null);
    expect(pages).toEqual({ '1/1': a });
    expect(changed).toBe(true);
  });

  it('an unchanged file (cached entry back) or an absent missing page changes nothing', async () => {
    const prev = { '1/1': a };
    const r1 = await refreshTimelineEntries(prev, [target('1/1')], async (_t, cached) => cached);
    expect(r1.changed).toBe(false);
    const r2 = await refreshTimelineEntries(prev, [target('9/9')], async () => null);
    expect(r2.changed).toBe(false);
    expect(r2.pages).toEqual(prev);
  });

  it('never mutates the cached pages', async () => {
    const prev = { '1/1': a };
    await refreshTimelineEntries(prev, [target('1/1')], async () => null);
    expect(prev).toEqual({ '1/1': a });
  });
});

describe('timelineRequest', () => {
  it('a page list becomes deduped { book, pageId } strings', () => {
    expect(timelineRequest({ silent: true, pages: [{ book: 388, page: 26 }, { book: '388', pageId: '26' }, { book: '390', pageId: '151b' }] }))
      .toEqual({ force: false, silent: true, pages: [{ book: '388', pageId: '26' }, { book: '390', pageId: '151b' }] });
  });

  it('no list, an empty list or only junk is the full pass', () => {
    expect(timelineRequest().pages).toBe(null);
    expect(timelineRequest({ pages: [] }).pages).toBe(null);
    expect(timelineRequest({ pages: [null, { book: '1' }] }).pages).toBe(null);
  });

  it('force is always the full pass', () => {
    expect(timelineRequest({ force: true, pages: [{ book: '1', page: 1 }] })).toEqual({ force: true, silent: false, pages: null });
  });
});

describe('mergeTimelineRequests', () => {
  const p = (book, pageId) => timelineRequest({ silent: true, pages: [{ book, pageId }] });

  it('two page lists join', () => {
    expect(mergeTimelineRequests(p('1', '1'), p('1', '2')).pages).toEqual([{ book: '1', pageId: '1' }, { book: '1', pageId: '2' }]);
  });

  it('a full pass covers any page list, whichever came first', () => {
    const full = timelineRequest({ silent: true });
    expect(mergeTimelineRequests(full, p('1', '1')).pages).toBe(null);
    expect(mergeTimelineRequests(p('1', '1'), full).pages).toBe(null);
  });

  it('force wins, and it logs unless both were silent', () => {
    const m = mergeTimelineRequests(p('1', '1'), timelineRequest({ force: true }));
    expect(m).toEqual({ force: true, silent: false, pages: null });
    expect(mergeTimelineRequests(p('1', '1'), p('1', '2')).silent).toBe(true);
  });
});
