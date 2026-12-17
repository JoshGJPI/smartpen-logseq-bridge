/**
 * v4.0.1: P187's shape. A task's project is the innermost root among its ancestors, never a
 * sibling's number. P2026-071 was merged into P2026-201 and the 15:00 block hand-tagged -201.
 */
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import { buildTaskSummary, buildTaskRows } from '../tasks.js';
import { renameTagInfo } from '../tags.js';

const require = createRequire(import.meta.url);
const main = require('../../../electron/task-summary.cjs');

const L = (id, text, indentLevel, extra = {}) => ({ id, text, indentLevel, parentId: null, checked: null, ...extra });
const lines = [
  L('d', '11/11/26', 0),
  L('m1', '10:30 P2026-167 Munday Fee Estimate Reduction Meeting', 0),
  L('m1a', 'Juan had expected around $1.5m for Design & CA fee', 1),
  L('m2', '15:00 P2026-071 Onsite Meeting to discuss path forward', 0),
  L('r', 'Based on report from 2002-105', 1),
  L('r2', 'Built in 1940s', 2),
  L('f', 'Facility is booked 12 months in advance', 1),
  L('f1', "Don't want to begin construction before November 1", 2),
  L('t1', 'Include estimated timeline of construction in proposal', 2, { checked: false }),
  L('e', 'Existing electrical poles will conflict with planned screen', 1),
  L('t2', "Gill Electric's estimate to relocate them", 2, { checked: false, marker: 'WAITING' })
];
const rec = (tasks) => ({ book: '3017', page: 187, pageId: '187', tasks });
const tags = { '3017/187': ['2002-105', 'P2026-167', 'P2026-201'] };
const projectsOf = (tasks, ctx) => Object.fromEntries(buildTaskRows([rec(tasks)], { tags, ...ctx }).map((r) => [r.lineId, r.project]));

describe('P187: tasks under a merged / hand-tagged project block', () => {
  const tasks = buildTaskSummary(lines);

  it('main and renderer summaries agree, and no sibling number leaks into the hint', () => {
    expect(main.buildTaskSummary(lines)).toEqual(tasks);
    expect(tasks.map((t) => t.projectHint)).toEqual(['P2026-071', 'P2026-071']);
  });

  it('hand-added root: both tasks file under P2026-201', () => {
    const blocks = { '3017/187': { 'P2026-201': { add: ['m2'] } } };
    expect(projectsOf(tasks, { blocks })).toEqual({ t1: 'P2026-201', t2: 'P2026-201' });
  });

  it('alias root: the merged number alone is enough', () => {
    const info = { 'P2026-201': { aliases: ['P2026-071'] } };
    expect(projectsOf(tasks, { info })).toEqual({ t1: 'P2026-201', t2: 'P2026-201' });
  });

  it('a remove correction excludes the line', () => {
    const info = { 'P2026-201': { aliases: ['P2026-071'] } };
    const blocks = { '3017/187': { 'P2026-201': { remove: ['m2'] } } };
    expect(projectsOf(tasks, { info, blocks }).t1).not.toBe('P2026-201');
  });

  it('the innermost root wins over an outer one', () => {
    const blocks = { '3017/187': { 'P2026-201': { add: ['m2'] }, '2002-105': { add: ['f'] } } };
    expect(projectsOf(tasks, { blocks }).t1).toBe('2002-105');
  });

  it('merging a project that has no details still leaves its number as an alias', () => {
    const info = renameTagInfo({}, 'P2026-071', 'P2026-201', true);
    expect(info['P2026-201'].aliases).toEqual(['P2026-071']);
    expect(renameTagInfo(info, 'P2026-071', 'P2026-201', true)).toEqual(info);
    expect(projectsOf(tasks, { info }).t1).toBe('P2026-201');
  });
});

describe('a task in no project block', () => {
  const info = { rich: { type: 'person', label: 'Rich' } };
  const projects = (rows, tagList, blocks = {}) => Object.fromEntries(buildTaskRows([{
    book: '9', page: 1, pageId: '1', tasks: buildTaskSummary(rows),
    transcriptionText: rows.map((l) => `${'  '.repeat(l.indentLevel)}${l.text}`).join('\n')
  }], { tags: { '9/1': tagList }, info, blocks }).map((r) => [r.lineId, r.project]));
  const page = [
    L('a', '14:45 9021-014 Shift the girder', 0), L('a1', 'Check it', 1, { checked: false }),
    L('b', '12:00 Lunch with Rich', 0), L('b1', 'Set up a meeting', 1, { checked: false }),
    L('c', '15:15 9108-002 Revisions', 0),
    L('d', 'Other notes', 0), L('d1', 'Tell Rich', 1, { checked: false })
  ];

  it('never takes the first of several numbers that head other blocks', () => {
    expect(projects(page, ['9021-014', '9108-002', 'rich'])).toEqual({ a1: '9021-014', b1: null, d1: null });
    expect(projects(page, ['9021-014', '9108-002', 'preliminary']).b1).toBe('preliminary'); // named nowhere: the whole page
  });

  it('takes a project written nowhere on the page: it covers the page', () => {
    expect(projects(page, ['9021-014', '9300-001', 'rich'])).toEqual({ a1: '9021-014', b1: '9300-001', d1: '9300-001' });
  });

  it('takes the only project of the page, but not under a line that names a person', () => {
    expect(projects(page, ['9021-014', 'rich'])).toEqual({ a1: '9021-014', b1: null, d1: '9021-014' });
    expect(projects(page, ['9021-014'])).toEqual({ a1: '9021-014', b1: '9021-014', d1: '9021-014' });
  });

  it('a block tagged by hand still decides', () => {
    expect(projects(page, ['9021-014', '9108-002', 'rich'], { '9/1': { '9108-002': { add: ['b'] } } }).b1).toBe('9108-002');
  });
});
