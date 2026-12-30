/** The Sheets stores: route, edits, undo, saves to the right folder, following pages, live ink. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

const docs = {};
// Whether this checkout has letters built in must not matter here.
let builtIn = null;
vi.mock('../../stores/built-in-letters.js', () => ({ builtInLetters: async () => builtIn }));
vi.mock('$lib/storage/local-store.js', async (orig) => ({ ...(await orig()), getPage: vi.fn(async (b, p) => {
  const d = docs[`${b}/${p}`];
  if (d instanceof Error) throw d;
  return d || null;
}) }));

import { dataRoot, dataFolderReady } from '$stores/settings.js';
import { viewerMode, destination, navigateTo, showEditorForLiveInk, notePagesWritten } from '$stores/viewer.js';
import { unsavedChanges } from '$stores/storage.js';
import { toast, undoToast } from '$stores/toast.js';
import { confirmRequest, answerConfirm, registerConfirmHost } from '$stores/confirm.js';
import * as S from '$stores/sheets.js';
import * as A from '$stores/sheet-actions.js';
import { placedItems } from '$stores/sheet-ink.js';
import { startViewHistory, stopViewHistory, clearViewHistory, goBack } from '$stores/view-history.js';
import { takeBlockSheet } from '$stores/sheet-block.js';
import { setTitle, setLocked, setPaper, setWords } from '$lib/sheets/edits.js';
import { clearLetters, loadLetters, saveLetters, newWordsLettering, letterSet } from '$stores/letters.js';

registerConfirmHost();
let files;
const ok = (result) => ({ ok: true, result });
const page = (...ids) => ({ strokes: ids.map((id, n) => ({ id, points: [[10 + n, 10], [20 + n * 5, 30]] })) });
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const onDisk = (root = '/a') => JSON.parse(files[`${root}|${get(S.openSheetId)}`]);

beforeEach(async () => {
  files = {};
  for (const k of Object.keys(docs)) delete docs[k];
  docs['1211/17'] = page('s1', 's2');
  window.sheetsAPI = {
    list: async (root) => ok(Object.keys(files).filter((k) => k.startsWith(`${root}|`)).map((k) => ({ id: k.split('|')[1], state: 'ok', name: JSON.parse(files[k]).name }))),
    read: async (root, id) => ok(files[`${root}|${id}`] ?? null),
    save: vi.fn(async (root, id, text) => { files[`${root}|${id}`] = text; return ok(true); }),
    trash: async (root, id) => { delete files[`${root}|${id}`]; return ok(true); }
  };
  dataRoot.set('/a');
  dataFolderReady.set(true);
  S.openSheetId.set(null);
  viewerMode.set('sheets');
  await A.createSheet({ name: 'One', w: 18, h: 24 });
  await settle();
});
afterEach(async () => { await S.flushSheets(); stopViewHistory(); clearViewHistory(); });

describe('the open sheet', () => {
  it('opens what was made, adds a page, saves on flush, sets nothing unsaved', async () => {
    expect(get(S.sheet).name).toBe('One');
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    expect(get(S.selectedItems)).toEqual(new Set(['i1']));
    expect(get(placedItems)[0]).toMatchObject({ state: 'ok' });
    expect(get(S.sheetSave).state).toBe('pending');
    await S.flushSheets();
    expect(onDisk().items).toHaveLength(1);
    expect(get(S.sheetSave).state).toBe('saved');
    expect(get(unsavedChanges)).toBe(false);
  });
  it('does not add a page that is gone', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '99' });
    expect(get(S.sheet).items).toHaveLength(0);
    expect(get(toast).kind).toBe('error');
  });
  it('undoes and redoes; Remove’s toast undoes only the removal', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    A.removeFromSheet('i1');
    expect(get(S.sheet).items).toHaveLength(0);
    expect(get(S.selectedItems).size).toBe(0);
    await undoToast();
    expect(get(S.sheet).items).toHaveLength(1);
    A.removeFromSheet('i1');
    S.undoSheet();
    expect(get(toast)).toBeNull(); // its Undo would now undo the wrong step
    S.redoSheet();
    expect(get(S.sheet).items).toHaveLength(0);
  });
  it('a locked item stays', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    S.editSheet((s) => setLocked(s, 'i1', true));
    A.removeFromSheet('i1');
    expect(S.editSheet((s) => setTitle(s, 'i1', 'x'))).toBe(false);
    expect(get(S.sheet).items).toHaveLength(1);
  });
  it('says so when the file is damaged, and writes nothing', async () => {
    files['/a|sbad0001'] = '{ half';
    window.sheetsAPI.save.mockClear();
    S.openSheetId.set('sbad0001');
    await settle();
    expect(get(S.sheet)).toBeNull();
    expect(get(S.sheetProblem)).toMatch(/damaged/);
    await S.flushSheets();
    expect(window.sheetsAPI.save).not.toHaveBeenCalled();
  });
});

describe('saves', () => {
  it('are flushed when the view is left', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    navigateTo('library');
    await settle();
    expect(onDisk().items).toHaveLength(1);
  });
  it('go to the folder the sheet came from when the data folder changes', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    const id = get(S.openSheetId);
    dataRoot.set('/b');
    await S.clearSheets();
    expect(JSON.parse(files[`/a|${id}`]).items).toHaveLength(1);
    expect(Object.keys(files).some((k) => k.startsWith('/b'))).toBe(false);
    expect(get(S.openSheetId)).toBeNull();
  });
  it('that fail are kept, shown, and still there when the sheet is opened again', async () => {
    const id = get(S.openSheetId);
    window.sheetsAPI.save.mockResolvedValue({ ok: false, error: 'disk full' });
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    expect(await S.flushSheets()).toBe(false);
    expect(get(S.sheetSave)).toEqual({ state: 'failed', error: 'disk full' });
    S.openSheetId.set(null);
    S.openSheetId.set(id);
    await settle();
    expect(get(S.sheet).items).toHaveLength(1);
    window.sheetsAPI.save.mockImplementation(async (root, i, text) => { files[`${root}|${i}`] = text; return ok(true); });
    expect(await S.flushSheets()).toBe(true);
  });
});

describe('following pages', () => {
  it('reads a page again when it is written; the ink there keeps its place', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    const before = get(placedItems)[0];
    docs['1211/17'] = { strokes: [...page('s1', 's2').strokes, { id: 's3', points: [[0, 0], [5, 5]] }] };
    notePagesWritten([{ book: '1211', pageId: '17' }]);
    await settle();
    const after = get(placedItems)[0];
    expect(after.ink.strokes).toHaveLength(3);
    expect(after.box.x).toBeLessThan(before.box.x);
    expect(after.item).toBe(before.item); // looking writes nothing
  });
  it('frozen, it keeps its ink and takes no edit; Unfreeze follows the page again', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    await A.freezeOpenSheet();
    expect(get(S.sheet).frozen.pages['1211/17'].strokes).toHaveLength(2);
    docs['1211/17'] = page('s1');
    notePagesWritten([{ book: '1211', pageId: '17' }]);
    await settle();
    expect(get(placedItems)[0].ink.strokes).toHaveLength(2);
    A.removeFromSheet('i1');
    expect(S.undoSheet()).toBe(false);
    expect(get(S.sheet).items).toHaveLength(1);
    const asked = A.unfreezeOpenSheet();
    await settle();
    expect(get(confirmRequest).title).toMatch(/Unfreeze/);
    answerConfirm(true);
    await asked;
    await settle();
    expect(get(S.sheet).frozen).toBeNull();
    expect(get(placedItems)[0].ink.strokes).toHaveLength(1);
  });
  it('is not frozen while a page can’t be read', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    docs['1211/17'] = new Error('locked');
    await A.freezeOpenSheet();
    expect(get(S.sheet).frozen).toBeNull();
    expect(get(toast).kind).toBe('error');
  });
  it('shows a page that went away as missing, with its box', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    const { box } = get(placedItems)[0];
    delete docs['1211/17'];
    notePagesWritten([{ book: '1211', pageId: '17' }]);
    await settle();
    expect(get(placedItems)[0]).toMatchObject({ state: 'missing', ink: null });
    expect(get(placedItems)[0].box.w).toBeCloseTo(box.w, 9);
  });
});

describe('getting about', () => {
  it('live ink written on Sheets brings the Editor up and saves the sheet', async () => {
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    expect(showEditorForLiveInk({ isToday: true })).toBe('switched');
    await settle();
    expect(get(destination)).toBe('editor');
    expect(onDisk().items).toHaveLength(1);
  });
  it('Back goes from a sheet to the list, and from another view to the sheet', async () => {
    const id = get(S.openSheetId);
    S.openSheetId.set(null);
    startViewHistory();
    await settle();
    S.openSheetId.set(id);
    await settle();
    navigateTo('timeline');
    await settle();
    goBack();
    await settle();
    expect([get(destination), get(S.openSheetId)]).toEqual(['sheets', id]);
    goBack();
    await settle();
    expect([get(destination), get(S.openSheetId)]).toEqual(['sheets', null]);
  });
});

describe('the list', () => {
  it('duplicates, renames, deletes to the bin after asking', async () => {
    const id = get(S.openSheetId);
    await A.duplicateSheet(id);
    expect(get(S.sheetList).map((s) => s.name).sort()).toEqual(['One', 'One copy']);
    const copy = get(S.sheetList).find((s) => s.name === 'One copy').id;
    await A.renameSheetFile(copy, 'Two');
    expect(JSON.parse(files[`/a|${copy}`]).name).toBe('Two');
    const asked = A.deleteSheet(copy, 'Two');
    await settle();
    answerConfirm(true);
    await asked;
    expect(get(S.sheetList).map((s) => s.id)).toEqual([id]);
    expect(A.nextSheetName()).toBe('Sheet 1');
  });
});

describe('another sheet as the title block', () => {
  const words = () => get(S.sheet).block.texts.map((t) => t.text);
  /** "One" gets ink and a field, then "Two" is made and opened. @returns {Promise<string>} One's id */
  async function twoSheets() {
    const maker = get(S.openSheetId);
    await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
    A.addWordsToSheet({ id: 'project', label: 'Project', text: '{{project}}' });
    await A.createSheet({ name: 'Two', w: 18, h: 24 }); // One's save still waits
    await settle();
    return maker;
  }
  it('is taken in one step, with what was last changed there, and taken again keeps the room and the words typed', async () => {
    const maker = await twoSheets();
    expect(await takeBlockSheet(maker, 'One')).toEqual({ ok: true, message: '' });
    expect(get(S.sheet)).toMatchObject({ template: 'block', block: { name: 'One', from: maker } });
    expect(get(S.sheet).block.svg).toContain('<path');
    expect(words()).toEqual(['{{project}}']);
    S.undoSheet();
    expect(get(S.sheet).block).toBeUndefined();
    S.redoSheet();

    const room = { left: 1, top: 1, right: 5, bottom: 1 };
    S.editSheet((s) => setPaper(s, { block: { ...s.block, room }, fields: { project: 'Annex' } }));
    await S.changeSheet('/a', maker, (s) => setWords(s, 'i2', { text: 'FOR {{project}}' }));
    expect(words()).toEqual(['{{project}}']); // a copy
    await takeBlockSheet(maker, 'One', { keepRoom: true });
    expect(words()).toEqual(['FOR {{project}}']);
    expect(get(S.sheet)).toMatchObject({ block: { room }, fields: { project: 'Annex' } });
    expect(get(unsavedChanges)).toBe(false);
  });
  it('says why it can’t be, and changes nothing', async () => {
    const maker = await twoSheets();
    const was = get(S.sheet);
    delete docs['1211/17'];
    expect((await takeBlockSheet(maker, 'One')).message).toMatch(/^“One” can’t be used. 1 of its items/);
    await S.flushSheets();
    delete files[`/a|${maker}`];
    expect((await takeBlockSheet(maker, 'One')).message).toMatch(/the sheet is gone/);
    expect(get(S.sheet)).toBe(was);
  });
});

describe('words in one’s own letters', () => {
  /** Invented: every character of `chars` is one slanted stroke, `w` wide. */
  const letters = (chars, w = 100) => ({ version: 1, made: 'x', from: { book: '1', page: '1' }, cap: 200,
    letters: Object.fromEntries([...chars].map((c) => [c, [1, 2].map((n) => ({ id: `${c}${n}`, w, strokes: [{ xy: [0, 0, w, -200 + n] }] }))])) });
  let stored;
  const addHand = (text) => {
    newWordsLettering.set('hand');
    A.addWordsToSheet({ id: 'text', label: 'Words', text });
    return get(S.sheet).items.at(-1);
  };
  const only = () => get(placedItems)[0];
  beforeEach(() => {
    stored = null;
    clearLetters();
    Object.assign(window.sheetsAPI, { readLetters: async (root) => ok(root === '/a' ? stored : null), saveLetters: async (_, text) => { stored = text; return ok(true); } });
  });
  it('are missing, never Arial, until letters are saved; then they are drawn, and follow the letters', async () => {
    expect(addHand('AB').source).toMatchObject({ lettering: 'hand', seed: expect.any(Number) });
    await settle();
    expect(only()).toMatchObject({ state: 'missing', ink: null });
    await A.freezeOpenSheet();
    expect(get(S.sheet).frozen).toBeFalsy(); // nothing to keep a copy of
    expect(await saveLetters(letters('AB'))).toBe('');
    expect(only().state).toBe('ok');
    await saveLetters(letters('AB', 60));
    expect(only().ink.letters.letters.A[0].w).toBe(60);
    expect(get(unsavedChanges)).toBe(false);
  });
  it('a frozen sheet and a title block keep the letters they have; Update it takes the new ones', async () => {
    await saveLetters(letters('ABC'));
    addHand('AB');
    const maker = get(S.openSheetId);
    await A.freezeOpenSheet();
    await saveLetters(letters('ABC', 60));
    expect(only().ink.letters.letters.A[0].w).toBe(100);
    expect(onDisk()).toMatchObject({ version: 4 });
    await A.createSheet({ name: 'Two', w: 18, h: 24 }); await settle();
    addHand('{{project}}');
    const two = get(S.openSheetId);
    await A.createSheet({ name: 'Three', w: 18, h: 24 }); await settle();
    const w = () => get(S.sheet).block.letters.letters.A[0].w;
    expect(await takeBlockSheet(two, 'Two')).toMatchObject({ ok: true });
    await saveLetters(letters('ABC', 80));
    expect(w()).toBe(60);
    await takeBlockSheet(two, 'Two', { keepRoom: true });
    expect(w()).toBe(80);
    await takeBlockSheet(maker, 'One'); // frozen: its own copy
    expect(w()).toBe(100);
  });
  it('are those built into the app until some are saved', async () => {
    builtIn = letters('AB', 70);
    addHand('AB');
    await settle();
    expect(only().ink.letters.letters.A[0].w).toBe(70);
    expect(get(letterSet).builtIn).toBe(true);
    expect(stored).toBe(null); // nothing is written for it
    await saveLetters(letters('AB', 60));
    expect(only().ink.letters.letters.A[0].w).toBe(60);
    expect(get(letterSet).builtIn).toBeFalsy();
    stored = '{ nonsense';
    clearLetters();
    expect((await loadLetters()).state).toBe('failed'); // never the built-in ones in place of one's own
    builtIn = null;
  });
  it('a damaged file is said, and another data folder has its own letters', async () => {
    stored = '{ nonsense';
    addHand('AB');
    await settle();
    expect(only().state).toBe('failed');
    stored = null;
    clearLetters();
    expect(get(letterSet).state).toBe('none');
    expect(get(newWordsLettering)).toBe('arial');
  });
});
