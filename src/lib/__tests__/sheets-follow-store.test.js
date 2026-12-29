/** An Editor save that retimes or moves strokes, all the way: page files, the open sheet and closed ones. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';

const docs = {};
vi.mock('$lib/storage/local-store.js', async (orig) => ({
  ...(await orig()),
  getPage: vi.fn(async (b, p) => (docs[`${b}/${p}`] ? structuredClone(docs[`${b}/${p}`]) : null)),
  savePage: vi.fn(async (b, p, doc) => { docs[`${b}/${p}`] = structuredClone(doc); return { path: '' }; }),
  deletePage: vi.fn(async (b, p) => { delete docs[`${b}/${p}`]; })
}));
vi.mock('$stores/retimed.js', () => ({ recordRetimesFor: vi.fn(async () => {}) }));
vi.mock('$lib/storage/refresh.js', () => ({ refreshAfterSave: vi.fn() }));

import { dataRoot, dataFolderReady } from '$stores/settings.js';
import { strokes, retimeStrokes, reassignVolume } from '$stores/strokes.js';
import { noteOnDiskStrokeIds, clearDeletedIndices } from '$stores/pending-changes.js';
import { toast } from '$stores/toast.js';
import { saveCanvasPages } from '$stores/canvas-save.js';
import * as S from '$stores/sheets.js';
import { newSheet, readSheet, serializeSheet } from '$lib/sheets/normalize.js';
import { addItem, setTitle } from '$lib/sheets/edits.js';
import { prepareInk } from '$lib/sheets/ink.js';

let files;
const ok = (result) => ({ ok: true, result });
const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
const stored = (n, lineId = null) => ({ id: `s${n}`, startTime: n, endTime: n + 5, lineId, points: [[n / 100, 5, n, 100], [n / 100 + 3, 9, n + 5, 200]] });
const canvas = (n) => ({ startTime: n, endTime: n + 5, pageInfo: { section: 3, owner: 1012, book: '388', page: 4 }, dotArray: [{ x: n / 100, y: 5, f: 100, timestamp: n }, { x: n / 100 + 3, y: 9, f: 200, timestamp: n + 5 }] });
const page = { kind: 'page', book: '388', page: '4' };
const fileOf = (id) => JSON.parse(files[id]);
const putFile = (id, sheet) => { files[id] = serializeSheet(sheet); };
const make = (...sources) => sources.reduce((s, [source, more]) => {
  const next = addItem(s, source, prepareInk(docs['388/4'].strokes)).sheet;
  return { ...next, items: next.items.map((i, n) => (n === next.items.length - 1 ? { ...i, ...more } : i)) };
}, newSheet({ name: 'Sheet', size: 'p810' }));

beforeEach(async () => {
  for (const k of Object.keys(docs)) delete docs[k];
  docs['388/4'] = {
    version: '2.0', pageInfo: { section: 3, owner: 1012, book: 388, page: 4 }, metadata: { lastUpdated: 'x' },
    transcript: { lines: [{ id: 'L', kind: 'sketch', text: 'Crab', indentLevel: 0, parentId: null, checked: null, yBounds: null }] },
    strokes: [stored(1000, 'L'), stored(2000), stored(3000)]
  };
  files = {};
  window.sheetsAPI = {
    list: async () => ok(Object.keys(files).map((id) => ({ id, state: id === 'new' ? 'newer' : 'ok', name: id }))),
    read: async (root, id) => ok(files[id] ?? null),
    save: vi.fn(async (root, id, text) => { files[id] = text; return ok(true); }),
    trash: vi.fn()
  };
  dataRoot.set('/a');
  dataFolderReady.set(true);
  S.openSheetId.set(null);
  clearDeletedIndices();
  strokes.set([canvas(1000), canvas(2000), canvas(3000)]);
  noteOnDiskStrokeIds('388', 4, docs['388/4'].strokes);
  toast.set(null);
  await settle();
});

describe('Set time', () => {
  it('is followed in the open sheet, its undo steps and a closed file', async () => {
    putFile('open', make([page, { hidden: ['s1000'] }]));
    putFile('shut', make([{ kind: 'strokes', book: '388', page: '4', ids: ['s1000', 's2000'] }]));
    putFile('other', make([{ ...page, page: '5' }]));
    const other = files.other;
    S.openSheetId.set('open');
    await settle();
    S.editSheet((s) => setTitle(s, 'i1', 'Waiting to be saved'));
    retimeStrokes(new Set([0]), 500000);
    await saveCanvasPages(['388-4']);
    const id = docs['388/4'].strokes.map((s) => s.id).find((x) => !['s2000', 's3000'].includes(x));
    expect(id).not.toBe('s1000');
    expect(get(S.sheet).items[0]).toMatchObject({ hidden: [id], title: 'Waiting to be saved' });
    expect(fileOf('open').items[0]).toMatchObject({ hidden: [id], title: 'Waiting to be saved' });
    expect(fileOf('shut').items[0].source.ids).toEqual([id, 's2000']);
    expect(files.other).toBe(other);
    S.undoSheet();
    expect(get(S.sheet).items[0]).toMatchObject({ hidden: [id], title: '' });
    expect(get(toast)).toBeNull();
  });
});

describe('Move to volume', () => {
  it('a whole page: page, sketch and hidden ids go along', async () => {
    putFile('a', make([page, { hidden: ['s3000'] }], [{ kind: 'sketch', book: '388', page: '4', line: 'L' }]));
    reassignVolume(new Set([0, 1, 2]), 2);
    await saveCanvasPages(['388v2-4']);
    expect(docs['388/4']).toBeUndefined();
    const { sheet } = readSheet(files.a);
    expect(sheet.items[0]).toMatchObject({ source: { kind: 'page', book: '388v2', page: '4' }, hidden: ['s3000'] });
    expect(sheet.items[1].source).toEqual({ kind: 'strokes', book: '388v2', page: '4', ids: ['s1000'] });
  });
  it('some strokes: the page stays, picked strokes split', async () => {
    putFile('a', make([page], [{ kind: 'strokes', book: '388', page: '4', ids: ['s1000', 's2000'] }]));
    reassignVolume(new Set([1]), 2);
    await saveCanvasPages(['388v2-4']);
    expect(fileOf('a').items.map((i) => [i.source.book, i.source.ids])).toEqual([['388', undefined], ['388', ['s1000']], ['388v2', ['s2000']]]);
  });
});

describe('when it fails', () => {
  it('the pages are saved all the same, and it is said', async () => {
    putFile('a', make([page, { hidden: ['s1000'] }]));
    putFile('new', make([page]));
    window.sheetsAPI.save.mockImplementation(async () => ({ ok: false, error: 'disk full' }));
    retimeStrokes(new Set([0]), 500000);
    await saveCanvasPages(['388-4']);
    expect(docs['388/4'].strokes.map((s) => s.id)).not.toContain('s1000');
    expect(get(toast)).toMatchObject({ kind: 'error' });
    expect(get(toast).text).toMatch(/“a”: disk full/);
    expect(get(toast).text).toMatch(/“new” was made by a newer version/);
    window.sheetsAPI.save.mockImplementation(async (root, id, text) => { files[id] = text; return ok(true); });
    expect(await S.flushSheets()).toBe(true); // still waiting, and right
    expect(fileOf('a').items[0].hidden).not.toContain('s1000');
  });
  it('a sheets folder that can’t be listed changes nothing about the save', async () => {
    window.sheetsAPI.list = async () => { throw new Error('gone'); };
    retimeStrokes(new Set([0]), 500000);
    await saveCanvasPages(['388-4']);
    expect(docs['388/4'].strokes).toHaveLength(3);
    expect(get(toast).text).toMatch(/gone/);
  });
});
