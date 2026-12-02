/**
 * PRELIMINARY, the placeholder project (v4.6.0, docs/PRELIMINARY-TAG-PLAN.html): lib/preliminary.js
 * assignPlan() (a middle block, the page's last block, a whole-page entry, a number already on the
 * page), projectChoices() (the picker's order and filter, never a made-up number), the To assign
 * list, and stores/tags.js assignPreliminary() (one patch, the page re-read at the click, "The page
 * changed", Undo restoring all of it). Made-up lines, no real notes.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';

vi.mock('$lib/storage/local-store.js', () => ({
  getTags: vi.fn(),
  patchTags: vi.fn(),
  getPage: vi.fn()
}));

import { patchTags, getPage } from '$lib/storage/local-store.js';
import {
  assignPlan, projectChoices, clientNumbersIn, blockText, preliminaryEntriesOf, ASSIGN_CHANGED, ASSIGN_BAD_NUMBER, ASSIGN_CHANGED_TEXT
} from '../preliminary.js';
import { tagScope, buildTranscriptionText } from '../tag-scope.js';
import { pageTags, dismissedTags, tagInfo, tagBlocks, tagUndo, undoTagChange, assignPreliminary } from '$stores/tags.js';
import { toast } from '$stores/toast.js';

const L = (id, text, indentLevel = 0) => ({ id, text, indentLevel, checked: null });
const KEY = '3017/2';

// Two PRELIMINARY meetings and a plain note between them.
const lines = [
  L('a0', '12/01/26', 0),
  L('a1', '15:15 PRELIMINARY (6014) Building Field Measurement Discussion', 0),
  L('a2', 'Measure existing mezzanine framing', 1),
  L('a3', 'send field sheet to Angela', 1),
  L('a4', 'preliminary options for the stair', 0),
  L('a5', '16:00 PRELIMINARY damaged column', 0),
  L('a6', 'Flange section loss at base', 1)
];

const base = (extra = {}) => ({ pages: { [KEY]: ['preliminary'] }, dismissed: {}, blocks: {}, info: {}, ...extra });

describe('assignPlan', () => {
  it('a middle block: the number tags the page and roots the line; the line leaves PRELIMINARY', () => {
    const plan = assignPlan(base(), { key: KEY, lineId: 'a1', lines }, 'p2026-219');
    expect(plan.error).toBeUndefined();
    expect(plan.number).toBe('P2026-219');
    expect(plan.last).toBe(false);
    expect(plan.pages[KEY]).toEqual(['P2026-219', 'preliminary']);
    expect(plan.blocks[KEY]).toEqual({ 'P2026-219': { add: ['a1'] }, preliminary: { remove: ['a1'] } });
    expect(plan.dismissed).toEqual({});
    // Scope afterwards: the block is the number's, PRELIMINARY keeps only the other block.
    const pre = tagScope(lines, 'preliminary', { correction: plan.blocks[KEY].preliminary });
    expect(pre.roots).toEqual([5]);
    const num = tagScope(lines, 'P2026-219', { correction: plan.blocks[KEY]['P2026-219'] });
    expect([...num.covered]).toEqual([1, 2, 3]);
  });

  it('the last block takes PRELIMINARY off the page, drops its corrections and dismisses it there', () => {
    const first = assignPlan(base(), { key: KEY, lineId: 'a1', lines }, 'P2026-219');
    const plan = assignPlan({ ...base(), pages: first.pages, blocks: first.blocks }, { key: KEY, lineId: 'a5', lines }, '5444-005');
    expect(plan.last).toBe(true);
    expect(plan.pages[KEY]).toEqual(['5444-005', 'P2026-219']);
    expect(plan.blocks[KEY]).toEqual({ 'P2026-219': { add: ['a1'] }, '5444-005': { add: ['a5'] } });
    expect(plan.dismissed[KEY]).toEqual(['preliminary']);
  });

  it('a whole-page entry adds the number and removes PRELIMINARY, with no dismissal', () => {
    const plain = [L('b0', 'Canopy loads call'), L('b1', 'Snow drift at parapet', 1)];
    const plan = assignPlan(base(), { key: KEY, wholePage: true, lines: plain }, 'P2026-201');
    expect(plan.last).toBe(true);
    expect(plan.pages[KEY]).toEqual(['P2026-201']);
    expect(plan.blocks).toEqual({});
    expect(plan.dismissed).toEqual({});
  });

  it('a number already on the page and named nowhere covers the block already: no root is added', () => {
    const plan = assignPlan(base({ pages: { [KEY]: ['P2026-219', 'preliminary'] } }), { key: KEY, lineId: 'a5', lines }, 'P2026-219');
    expect(plan.addedTag).toBe(false);
    expect(plan.blocks[KEY]).toEqual({ preliminary: { remove: ['a5'] } });
  });

  it('a number written in the line is a root by its text, so nothing is added for it', () => {
    const own = [L('c0', '10:30 PRELIMINARY P2026-201 canopy loads call'), L('c1', 'next')];
    const plan = assignPlan(base(), { key: KEY, lineId: 'c0', lines: own }, 'P2026-201');
    expect(plan.last).toBe(true);
    expect(plan.blocks).toEqual({});
    expect(plan.pages[KEY]).toEqual(['P2026-201']);
  });

  it('refuses a line that is no longer a PRELIMINARY root, a bad number, or a page without the tag', () => {
    expect(assignPlan(base(), { key: KEY, lineId: 'a4', lines }, 'P2026-219').error).toBe(ASSIGN_CHANGED);
    expect(assignPlan(base(), { key: KEY, lineId: 'gone', lines }, 'P2026-219').error).toBe(ASSIGN_CHANGED);
    expect(assignPlan(base(), { key: KEY, lineId: 'a1', lines }, 'beam').error).toBe(ASSIGN_BAD_NUMBER);
    expect(assignPlan(base({ pages: {} }), { key: KEY, lineId: 'a1', lines }, 'P2026-219').error).toBe(ASSIGN_CHANGED);
    expect(assignPlan(base(), { key: KEY, wholePage: true, lines }, 'P2026-219').error).toBe(ASSIGN_CHANGED);
  });
});

describe('projectChoices', () => {
  const stats = ['P2026-219', '5444-005', '6014-002', '6014-001', '9999-110', '2327-018', 'beam', 'preliminary']
    .map((tag) => ({ tag, pages: 1, notebooks: 1 }));
  const info = { '9999-110': { active: true, name: 'Mill annex' }, '2327-018': { client: 'Acme' }, 'P2026-301': { active: true } };

  it('orders Suggested (page tags, written numbers, client numbers), then Active, then All', () => {
    const groups = projectChoices({ text: '15:15 PRELIMINARY (6014) talk, see 5444-005', pageTags: ['P2026-219', 'beam'], stats, info });
    expect(groups.map((g) => g.id)).toEqual(['suggested', 'active', 'all']);
    expect(groups[0].items.map((i) => [i.tag, i.why])).toEqual([
      ['P2026-219', 'Tagged on this page'],
      ['5444-005', 'Written in the block'],
      ['6014-001', 'Client 6014 written in the block'],
      ['6014-002', 'Client 6014 written in the block']
    ]);
    expect(groups[1].items.map((i) => i.tag)).toEqual(['9999-110', 'P2026-301']);
    expect(groups[1].items[0].name).toBe('Mill annex');
    expect(groups[2].items.map((i) => i.tag)).toEqual(['2327-018']);
  });

  it('filters by number, name or client', () => {
    expect(projectChoices({ stats, info, query: 'mill' }).flatMap((g) => g.items.map((i) => i.tag))).toEqual(['9999-110']);
    expect(projectChoices({ stats, info, query: 'acme' }).flatMap((g) => g.items.map((i) => i.tag))).toEqual(['2327-018']);
    expect(projectChoices({ stats, info, query: '6014' }).flatMap((g) => g.items.map((i) => i.tag))).toEqual(['6014-001', '6014-002']);
  });

  it('offers a typed, well-formed new number first, and never anything else', () => {
    const g = projectChoices({ stats, info, query: 'p2026–226' });
    expect(g[0]).toMatchObject({ id: 'new', items: [{ tag: 'P2026-226', isNew: true }] });
    expect(projectChoices({ stats, info, query: 'P2026-219' }).some((x) => x.id === 'new')).toBe(false);
    expect(projectChoices({ stats, info, query: 'banana' })).toEqual([]);
  });

  it('client numbers stand alone: not part of a number, a date or a time', () => {
    expect(clientNumbersIn('(6014) and 6206 site, P2026-141, 2327-018, 2026-10-21, 12/01/2026')).toEqual(['6014', '6206']);
  });

  it('blockText joins the root and its lines; a whole page offers none', () => {
    expect(blockText({ rootText: 'A', children: [{ text: 'b' }] })).toBe('A\nb');
    expect(blockText({ wholePage: true })).toBe('');
  });
});

describe('preliminaryEntriesOf', () => {
  it('lists every block and a whole-page entry for an untranscribed page, newest first', () => {
    const records = [
      { book: '3017', pageId: '2', page: 2, transcriptionText: buildTranscriptionText(lines) },
      { book: '3017', pageId: '9', page: 9, transcriptionText: null }
    ];
    const dates = new Map([['3017/2', { first: '2026-12-01', last: '2026-12-01', lastMs: 10 }], ['3017/9', { first: '2026-12-02', last: '2026-12-02', lastMs: 20 }]]);
    const e = preliminaryEntriesOf(records, { dates });
    expect(e.map((x) => [x.key, x.wholePage, x.rootText])).toEqual([
      ['3017/9', true, ''],
      ['3017/2', false, '15:15 PRELIMINARY (6014) Building Field Measurement Discussion'],
      ['3017/2', false, '16:00 PRELIMINARY damaged column']
    ]);
    expect(e[0].untranscribed).toBe(true);
  });
});

describe('assignPreliminary (store)', () => {
  const record = { book: '3017', pageId: '2', page: 2 };
  // As tagBlockEntries gives it: from scan text, so no line id.
  const entry = (root, rootText) => ({ key: KEY, record, root, rootId: null, rootText, wholePage: false });

  beforeEach(() => {
    vi.mocked(patchTags).mockReset();
    vi.mocked(patchTags).mockResolvedValue({ replacedCorrupt: false });
    vi.mocked(getPage).mockReset();
    vi.mocked(getPage).mockResolvedValue({ transcript: { lines } });
    pageTags.set({ [KEY]: ['preliminary', 'beam'] });
    dismissedTags.set({});
    tagInfo.set({});
    tagBlocks.set({});
    tagUndo.set(null);
  });

  it('reads the page for the line id and writes ONE patch with Undo', async () => {
    expect(await assignPreliminary(entry(1, lines[1].text), 'P2026-219')).toBe(true);
    expect(getPage).toHaveBeenCalledWith('3017', '2');
    expect(patchTags).toHaveBeenCalledTimes(1);
    expect(vi.mocked(patchTags).mock.calls[0][0]).toEqual({
      pages: { [KEY]: ['P2026-219', 'preliminary', 'beam'] },
      dismissed: {},
      blocks: { [KEY]: { 'P2026-219': { add: ['a1'] }, preliminary: { remove: ['a1'] } } }
    });
    expect(get(tagUndo).label).toMatch(/^Moved that block from PRELIMINARY to P2026-219 on /);
    expect(get(toast).undo).toBeTruthy();
  });

  it('the last block: PRELIMINARY off the page and dismissed there; Undo restores pages, blocks and dismissals', async () => {
    await assignPreliminary(entry(1, lines[1].text), 'P2026-219');
    const afterFirst = { pages: get(pageTags), blocks: get(tagBlocks), dismissed: get(dismissedTags) };
    await assignPreliminary(entry(5, lines[5].text), '5444-005');
    expect(get(pageTags)[KEY]).toEqual(['5444-005', 'P2026-219', 'beam']);
    expect(get(dismissedTags)[KEY]).toEqual(['preliminary']);
    expect(get(tagBlocks)[KEY]).toEqual({ 'P2026-219': { add: ['a1'] }, '5444-005': { add: ['a5'] } });
    expect(get(tagUndo).label).toMatch(/\(PRELIMINARY removed from the page\)$/);
    expect(await undoTagChange()).toBe(true);
    expect(get(pageTags)).toEqual(afterFirst.pages);
    expect(get(tagBlocks)).toEqual(afterFirst.blocks);
    expect(get(dismissedTags)).toEqual(afterFirst.dismissed);
  });

  it('a whole-page entry: Undo puts PRELIMINARY back', async () => {
    vi.mocked(getPage).mockResolvedValue({ transcript: { lines: [L('b0', 'Canopy loads call')] } });
    await assignPreliminary({ key: KEY, record, root: 0, rootId: null, rootText: '', wholePage: true }, 'P2026-201');
    expect(get(pageTags)[KEY]).toEqual(['P2026-201', 'beam']);
    await undoTagChange();
    expect(get(pageTags)[KEY]).toEqual(['preliminary', 'beam']);
  });

  it('refuses when the line no longer matches: "The page changed. Try again."', async () => {
    vi.mocked(getPage).mockResolvedValue({ transcript: { lines: [L('z', 'something else'), L('y', 'and more')] } });
    expect(await assignPreliminary(entry(1, lines[1].text), 'P2026-219')).toBe(false);
    expect(patchTags).not.toHaveBeenCalled();
    expect(get(toast).text).toBe(ASSIGN_CHANGED_TEXT);
    expect(get(pageTags)[KEY]).toEqual(['preliminary', 'beam']);
  });
});
