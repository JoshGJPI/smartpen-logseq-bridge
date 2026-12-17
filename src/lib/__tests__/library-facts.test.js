import { describe, it, expect } from 'vitest';
import { notebookFacts, openTasksByTag, openTaskText } from '../library-facts.js';

const page = (book, id, extra = {}) => ({ book, page: Number(id), pageId: String(id), ...extra });

describe('notebookFacts', () => {
  const pages = {
    901: [page('901', 1, { sketches: [{ id: 'a' }] }), page('901', 2), page('901', 3, { sketches: [{ id: 'b' }, { id: 'c' }] })],
    '901v2': [page('901v2', 1)]
  };
  const tags = { '901/1': ['9021-014', 'dana'], '901/2': ['9108-002', '9021-014'], '901/3': ['preliminary'], '901v2/1': [] };
  const dates = new Map([['901/1', { lastMs: 10 }], ['901/2', { lastMs: 30 }], ['901/3', { lastMs: 20 }]]);
  const rows = [
    { book: '901', state: 'todo' }, { book: '901', state: 'waiting' }, { book: '901', state: 'done' },
    { book: '901v2', state: 'todo' }, { book: '901', state: 'todo' }
  ];

  it('lists project numbers by last written, then pages, and leaves out other tags', () => {
    const f = notebookFacts(pages, tags, rows, dates).get('901');
    expect(f.projects.map((p) => [p.tag, p.pages])).toEqual([['9021-014', 2], ['9108-002', 1], ['preliminary', 1]]);
  });

  it('counts open tasks and sketches per notebook, volumes apart', () => {
    const f = notebookFacts(pages, tags, rows, dates);
    expect(f.get('901')).toMatchObject({ todo: 2, waiting: 1, sketches: 3 });
    expect(f.get('901v2')).toEqual({ projects: [], todo: 1, waiting: 0, sketches: 0 });
  });

  it('takes empty and missing data', () => {
    expect(notebookFacts(null, null, null).size).toBe(0);
    expect(notebookFacts({ 5: [page('5', 1)] }, null, null).get('5')).toEqual({ projects: [], todo: 0, waiting: 0, sketches: 0 });
  });
});

describe('openTasksByTag', () => {
  it('counts a task under its project and each person, open states only', () => {
    const m = openTasksByTag([
      { state: 'todo', project: '9021-014', people: ['dana', 'marlow'] },
      { state: 'waiting', project: '9021-014', people: [] },
      { state: 'done', project: '9021-014' },
      { state: 'todo', project: null }
    ]);
    expect(m.get('9021-014')).toEqual({ todo: 1, waiting: 1 });
    expect(m.get('dana')).toEqual({ todo: 1, waiting: 0 });
    expect(m.size).toBe(3);
  });
});

describe('openTaskText', () => {
  it('names only the states there are', () => {
    expect(openTaskText({ todo: 4, waiting: 1 })).toBe('4 TODO, 1 WAITING');
    expect(openTaskText({ todo: 0, waiting: 2 })).toBe('2 WAITING');
    expect(openTaskText({ todo: 0, waiting: 0 })).toBe('');
    expect(openTaskText(undefined)).toBe('');
  });
});
