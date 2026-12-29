import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import store from '../../../electron/sheet-store.cjs';

const { listSheets, readSheetText, saveSheetText, trashSheet, sheetPath, requireSheetId } = store;
const text = (over = {}) => JSON.stringify({ version: 1, name: 'A', size: 'p1824', items: [], ...over });
let root;
beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'sheets-')); });
afterEach(() => { fs.rmSync(root, { recursive: true, force: true }); });
const put = (id, t) => { fs.mkdirSync(path.join(root, 'sheets'), { recursive: true }); fs.writeFileSync(sheetPath(root, id), t); };

describe('sheet ids and paths', () => {
  it('refuses anything that could leave the folder', () => {
    for (const bad of ['', '../s123456', 's123456/..', 's12345.json', 'con', 'S123456', 's12 456', null, 12, 's12345']) {
      expect(() => requireSheetId(bad)).toThrow();
    }
    expect(sheetPath(root, 's123456')).toBe(path.join(root, 'sheets', 's123456.json'));
    expect(() => sheetPath('', 's123456')).toThrow(/data folder/);
  });
});

describe('saveSheetText', () => {
  it('creates, then saves over it, leaving no temp file', async () => {
    await saveSheetText(root, 's123456', text(), { create: true });
    await saveSheetText(root, 's123456', text({ name: 'B' }));
    expect(JSON.parse(await readSheetText(root, 's123456')).name).toBe('B');
    expect(fs.readdirSync(path.join(root, 'sheets'))).toEqual(['s123456.json']);
  });
  it('never creates over a file, and never brings a deleted one back', async () => {
    await saveSheetText(root, 's123456', text(), { create: true });
    await expect(saveSheetText(root, 's123456', text(), { create: true })).rejects.toThrow(/exists/);
    await expect(saveSheetText(root, 's999999', text())).rejects.toThrow(/gone/);
  });
  it('leaves a corrupt or a newer file as it is', async () => {
    put('s123456', '{ half');
    put('s654321', text({ version: 99 }));
    await expect(saveSheetText(root, 's123456', text())).rejects.toThrow(/left as it is/);
    await expect(saveSheetText(root, 's654321', text())).rejects.toThrow(/newer/);
    expect(await readSheetText(root, 's123456')).toBe('{ half');
  });
  it('refuses text that is no sheet, and a data folder that went away', async () => {
    for (const bad of ['', '[]', '{}', '{"version":"1"}', '{"version":99}']) {
      await expect(saveSheetText(root, 's123456', bad, { create: true })).rejects.toThrow(/not a sheet/);
    }
    const gone = path.join(root, 'gone');
    await expect(saveSheetText(gone, 's123456', text(), { create: true })).rejects.toThrow();
    expect(fs.existsSync(gone)).toBe(false);
  });
  it('runs saves of one sheet in order', async () => {
    await saveSheetText(root, 's123456', text(), { create: true });
    await Promise.all([1, 2, 3, 4, 5].map((n) => saveSheetText(root, 's123456', text({ name: String(n) }))));
    expect(JSON.parse(await readSheetText(root, 's123456')).name).toBe('5');
  });
});

describe('listSheets', () => {
  it('is empty without a folder', async () => expect(await listSheets(root)).toEqual([]));
  it('lists newest first, reports what it cannot read, skips other files', async () => {
    put('saaaaaa', text({ items: [{ id: 'i1', source: { kind: 'page', book: '388v2', page: '12' } }], landscape: true, frozen: { pages: {} } }));
    put('sbbbbbb', 'nope');
    put('scccccc', text({ version: 9, name: 'Later' }));
    fs.writeFileSync(path.join(root, 'sheets', 'notes.txt'), 'x');
    fs.utimesSync(sheetPath(root, 'saaaaaa'), 9e8, 9e8);
    fs.utimesSync(sheetPath(root, 'sbbbbbb'), 1e9, 1e9);
    fs.utimesSync(sheetPath(root, 'scccccc'), 8e8, 8e8);
    const list = await listSheets(root);
    expect(list.map((s) => [s.id, s.state])).toEqual([['sbbbbbb', 'corrupt'], ['saaaaaa', 'ok'], ['scccccc', 'newer']]);
    expect(list[1]).toMatchObject({ name: 'A', items: 1, landscape: true, frozen: true, first: { book: '388v2', page: '12' } });
  });
});

describe('trashSheet', () => {
  it('hands the file to the trash, and says so when there is none', async () => {
    put('s123456', text());
    const seen = [];
    expect(await trashSheet(root, 's123456', async (p) => { seen.push(p); })).toBe(true);
    expect(seen).toEqual([sheetPath(root, 's123456')]);
    expect(await trashSheet(root, 's999999', async () => { throw new Error('no'); })).toBe(false);
  });
});
