/**
 * pointed-here-panel.test.js — the Timeline's "Pointed here" side panel (v4.8.0): each row's block,
 * task state by lineIndex, sketch lines, the cap, the groups and tags.
 */
import { describe, it, expect } from 'vitest';
import { refBlock, taskStateByLine, tagsOnLine, panelGroups, BLOCK_MAX } from '$lib/pointed-here-panel.js';
import { pointedHereRows } from '$lib/pointed-here.js';
import { linesFromText } from '$lib/tag-scope.js';

const text = [
  '2:10 5444-005 Window header RFI from GC',   // 0
  '  Review header w/ Doug Thursday',          // 1 (task, TODO)
  '    Need jamb dims first',                  // 2
  '    Call supplier',                         // 3
  '    Check sill',                            // 4
  '    Ask Doug',                              // 5
  '  [sketch] Header detail',                  // 6
  '2:30 Weekly PM meeting',                    // 7
  '  WAITING on Isaiah tomorrow'               // 8 (task, WAITING)
].join('\n');
const lines = linesFromText(text);

describe('refBlock', () => {
  it('the nearest ancestor, the ref line and its deeper lines, capped with +N more', () => {
    const b = refBlock(lines, 1);
    expect(b.lines.map((l) => [l.lineIndex, l.role, l.depth])).toEqual([
      [0, 'head', 0], [1, 'ref', 1], [2, 'child', 2], [3, 'child', 2]
    ]);
    expect(b.lines).toHaveLength(BLOCK_MAX);
    expect(b.more).toBe(2);
  });

  it('a top-level ref has no heading; its children take the room', () => {
    const b = refBlock(lines, 7);
    expect(b.lines.map((l) => [l.lineIndex, l.role, l.depth])).toEqual([[7, 'ref', 0], [8, 'child', 1]]);
    expect(b.more).toBe(0);
  });

  it('a last line with a heading only', () => {
    expect(refBlock(lines, 8).lines.map((l) => l.role)).toEqual(['head', 'ref']);
  });

  it('task state joins on lineIndex; a sketch line shows its label and is never a task or a heading', () => {
    const tasks = taskStateByLine({ tasks: [
      { id: 'a', lineIndex: 1, checked: false, marker: null },
      { id: 'b', lineIndex: 8, checked: false, marker: 'WAITING' },
      { id: 'c', lineIndex: 6, checked: true, marker: null }
    ] });
    const sketches = new Map([[6, 'Header detail']]);
    const b = refBlock(lines, 0, { tasks, sketches, max: 10 });
    const one = b.lines.find((l) => l.lineIndex === 1);
    expect(one.task).toEqual({ id: 'a', state: 'todo' });
    const sk = b.lines.find((l) => l.lineIndex === 6);
    expect(sk).toMatchObject({ sketch: true, text: 'Header detail', task: null });
    expect(refBlock(lines, 8, { tasks }).lines[1].task).toEqual({ id: 'b', state: 'waiting' });
    // A ref under a sketch at a smaller indent gets no heading from it.
    const under = linesFromText('[sketch] Plan\n  tomorrow pour');
    expect(refBlock(under, 1, { sketches: new Map([[0, 'Plan']]) }).lines.map((l) => l.role)).toEqual(['ref']);
  });

  it('empty and out-of-range input', () => {
    expect(refBlock([], 0)).toEqual({ lines: [], more: 0 });
    expect(refBlock(null, 3)).toEqual({ lines: [], more: 0 });
    expect(refBlock(lines, 99)).toEqual({ lines: [], more: 0 });
  });

  it('blank lines are skipped, never end a block', () => {
    const l = linesFromText('Head\n  ref tomorrow\n\n    child');
    expect(refBlock(l, 1).lines.map((x) => x.text)).toEqual(['Head', 'ref tomorrow', 'child']);
  });
});

describe('taskStateByLine', () => {
  it('keeps WAITING only beside TODO and CANCELLED only beside DONE; drops malformed', () => {
    const m = taskStateByLine({ tasks: [
      { id: 'a', lineIndex: 0, checked: true, marker: 'CANCELLED' },
      { id: 'b', lineIndex: 1, checked: true, marker: 'WAITING' },
      { lineIndex: null, checked: false },
      { lineIndex: 2, checked: null },
      null
    ] });
    expect([...m.entries()]).toEqual([[0, { id: 'a', state: 'cancelled' }], [1, { id: 'b', state: 'done' }]]);
    expect(taskStateByLine(null).size).toBe(0);
    expect(taskStateByLine({}).size).toBe(0);
  });

  it('a change still being written shows at once; a line made Not a task has no box', () => {
    const record = { book: '388v2', pageId: '5b', tasks: [{ id: 'a', lineIndex: 0, checked: false }, { id: 'b', lineIndex: 1, checked: false }] };
    const m = taskStateByLine(record, new Map([['388v2/5b#a', 'done'], ['388v2/5b#b', 'none'], ['388/5b#a', 'waiting']]));
    expect([...m.entries()]).toEqual([[0, { id: 'a', state: 'done' }]]);
  });
});

describe('tagsOnLine', () => {
  it('the page tags whose block holds the line; a tag named nowhere covers the page', () => {
    const tags = ['5444-005', 'doug', 'roofing'];
    const info = { doug: { type: 'person', label: 'Doug' } };
    // 5444-005: block of line 0 (lines 0–6). Doug: lines 1 (block 1–5) and 5. roofing: whole page.
    expect(tagsOnLine(lines, 8, tags, info)).toEqual(['roofing']);
    expect(tagsOnLine(lines, 2, tags, info)).toEqual(['5444-005', 'doug', 'roofing']);
    expect(tagsOnLine(lines, 2, [], info)).toEqual([]);
    expect(tagsOnLine([], 0, tags, info)).toEqual([]);
  });
});

describe('panelGroups', () => {
  const rec = { book: '388', pageId: '5', transcriptionText: text, tasks: [
    { id: 'a', lineIndex: 1, checked: false, marker: null }, { id: 'b', lineIndex: 5, checked: false, marker: null }
  ] };
  const later = { book: '388', pageId: '9', transcriptionText: 'Victor said yesterday he would price it' };
  const records = new Map([['388/5', rec], ['388/9', later]]);
  const refs = [
    { pageKey: '388/5', lineIndex: 1, phrase: 'Thursday', unit: 'day', firm: true, writtenDay: '2026-12-01' },
    { pageKey: '388/5', lineIndex: 8, phrase: 'this week', unit: 'week', firm: true, writtenDay: '2026-11-30' },
    { pageKey: '388/9', lineIndex: 0, phrase: 'yesterday', unit: 'day', firm: false, writtenDay: '2026-12-04' }
  ];
  const day = '2026-12-03';

  it('day refs, "Sometime this week" and "Written later", each row with its block and tags', () => {
    const list = pointedHereRows(refs, day, { records });
    const out = panelGroups(list, { pageTags: { '388/5': ['5444-005'], '388/9': ['2206-017'] } });
    expect(out.groups.map((g) => [g.id, g.title, g.rows.map((r) => r.key)])).toEqual([
      ['days', '', ['388/5#1']],
      ['weeks', 'Sometime this week', ['388/5#8']],
      ['later', 'Written later', ['388/9#0']]
    ]);
    expect(out.count).toBe(3);
    const first = out.groups[0].rows[0];
    expect(first.block.lines[1]).toMatchObject({ role: 'ref', task: { id: 'a', state: 'todo' } });
    expect(first.tags).toEqual(['5444-005']);
    expect(out.groups[1].rows[0].tags).toEqual([]); // line 8 is outside 5444-005's block
    expect(out.groups[2].rows[0]).toMatchObject({ guess: true, tags: ['2206-017'] });
  });

  it('a row opened whole shows every line, so a task past the cap has its box', () => {
    const list = pointedHereRows(refs, day, { records });
    const rows = (whole) => panelGroups(list, { whole }).groups.flatMap((g) => g.rows);
    expect(rows(new Set())[0].block).toMatchObject({ more: 2 });
    const [open, other] = rows(new Set(['388/5#1']));
    expect(open.block.more).toBe(0);
    expect(open.block.lines.map((l) => l.lineIndex)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(open.block.lines[5].task).toEqual({ id: 'b', state: 'todo' });
    expect(other.block.lines).toHaveLength(2);
  });

  it('empty groups are left out; empty and null input', () => {
    expect(panelGroups({ days: [], weeks: [] })).toEqual({ groups: [], count: 0 });
    expect(panelGroups(null)).toEqual({ groups: [], count: 0 });
    // A row whose record is gone still shows (its phrase as text), with no block.
    const orphan = pointedHereRows([refs[0]], day, {});
    const g = panelGroups(orphan);
    expect(g.count).toBe(1);
    expect(g.groups[0].rows[0].block).toEqual({ lines: [], more: 0 });
  });

  it('the tag filter still narrows the rows before grouping', () => {
    const ctx = { records, pageTags: { '388/5': ['5444-005'] }, chosen: new Set(['5444-005']) };
    const list = pointedHereRows(refs.slice(0, 2), day, ctx);
    const out = panelGroups(list, ctx);
    expect(out.groups.map((g) => g.id)).toEqual(['days']); // line 8 is outside the chosen tag's block
  });
});
