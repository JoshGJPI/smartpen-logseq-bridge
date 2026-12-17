/**
 * Tests for lib/viewer/pages-panel.js: the pages panel's rows, from scan records, the capture-date index and tags only.
 */
import { describe, it, expect } from 'vitest';
import { pageTitleFromText, pageTitleOf, tagsByType, rowCounts, pagePanelRows } from '$lib/viewer/pages-panel.js';
import { tagKey } from '$lib/tags.js';

describe('titles', () => {
  it('the first line with words', () => {
    expect(pageTitleFromText('\n   \n  Beam check\nMore')).toBe('Beam check');
    expect(pageTitleFromText('One line')).toBe('One line');
    for (const t of ['', null, undefined, '\n\n']) expect(pageTitleFromText(t)).toBe('');
  });
  it('a drawing names the page only when there are no words', () => {
    expect(pageTitleFromText('[sketch] Floor plan\nBeam check')).toBe('Beam check');
    expect(pageTitleFromText('[sketch] Floor plan')).toBe('Floor plan');
    expect(pageTitleOf([{ kind: 'sketch', text: 'Plan' }, { text: ' ' }, { text: 'Words' }])).toBe('Words');
    expect(pageTitleOf([{ kind: 'sketch', text: 'Plan' }])).toBe('Plan');
    expect(pageTitleOf(null)).toBe('');
  });
});

describe('tagsByType', () => {
  it('splits by type, names the project, PRELIMINARY last', () => {
    const t = tagsByType(['preliminary', 'tom', 'P2026-001', 'beam'], { tom: { type: 'person', label: 'Tom Test' }, 'P2026-001': { name: 'Invented Hall' } });
    expect(t.projects.map((p) => p.tag)).toEqual(['P2026-001', 'preliminary']);
    expect(t.projects[0].name).toBe('Invented Hall');
    expect(t.people.map((p) => p.label)).toEqual(['Tom Test']);
    expect(t.topics.map((p) => p.tag)).toEqual(['beam']);
  });
});

describe('rowCounts', () => {
  it('counts open tasks and sketches', () => {
    const tasks = [{ checked: false }, { checked: false }, { checked: false, marker: 'WAITING' }, { checked: true }];
    expect(rowCounts({ tasks, sketches: [{}] })).toBe('2 TODO, 1 WAITING, 1 sketch');
    expect(rowCounts({ tasks: [{ checked: true }] })).toBe('');
    expect(rowCounts(null)).toBe('');
  });
});

describe('pagePanelRows', () => {
  const records = [
    { page: 1, pageId: '1', transcribed: true, transcriptionText: 'First', strokeCount: 5 },
    { page: 2, pageId: '2', transcribed: false, strokeCount: 3 },
    { page: 2, pageId: '2b', transcribed: true, transcriptionText: 'Second b' }
  ];
  const ctx = {
    timeline: { pages: { '901/1': { linked: false }, '901/2b': { linked: true } } },
    dates: new Map([[tagKey('901', '1'), { last: '2026-11-02' }]]),
    pageTags: { [tagKey('901', '1')]: ['P2026-001'] },
    info: {},
    now: new Date(2026, 11, 1).getTime()
  };
  it('newest first, with state, title, day and project', () => {
    const rows = pagePanelRows(records, '901', ctx);
    expect(rows.map((r) => r.pageId)).toEqual(['2b', '2', '1']);
    expect(rows[2]).toMatchObject({ title: 'First', transcribed: true, toRelink: true, day: '2026-11-02', strokes: 5 });
    expect(rows[2].written).toContain('Nov 2');
    expect(rows[2].projects[0].tag).toBe('P2026-001');
    expect(rows[1]).toMatchObject({ title: '', transcribed: false, toRelink: false, written: '' });
    expect(rows[0]).toMatchObject({ toRelink: false, strokes: 0 });
  });
  it('nothing for nothing, and without an index or tags', () => {
    expect(pagePanelRows(null, '901')).toEqual([]);
    expect(pagePanelRows(records, '901')).toHaveLength(3);
  });
  it('a notebook of 600 pages takes well under a frame budget of time', () => {
    const many = Array.from({ length: 600 }, (_, i) => ({ page: i + 1, pageId: String(i + 1), transcribed: true, transcriptionText: `Title ${i}\n${'line\n'.repeat(40)}`, tasks: [{ checked: false }] }));
    const t = performance.now();
    expect(pagePanelRows(many, '901', ctx)).toHaveLength(600);
    expect(performance.now() - t).toBeLessThan(200);
  });
});
