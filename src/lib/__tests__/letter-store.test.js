// One's own letters on disk (electron/letter-store.cjs), in a temp folder.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import store from '../../../electron/letter-store.cjs';
import sheets from '../../../electron/sheet-store.cjs';
import { LETTERS_VERSION } from '../sheets/letters.js';
import { SHEET_VERSION } from '../sheets/normalize.js';

let root;
beforeEach(() => { root = mkdtempSync(path.join(tmpdir(), 'letters-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));
const TEXT = JSON.stringify({ version: 1, cap: 270, letters: {} });
const dir = () => readdirSync(path.join(root, 'lettering'));

describe('letter-store', () => {
  it('has the same versions as the window', () => {
    expect(store.LETTERS_VERSION).toBe(LETTERS_VERSION);
    expect(sheets.SHEET_VERSION).toBe(SHEET_VERSION);
  });
  it('writes and reads them in a folder of their own, which the list of sheets never meets', async () => {
    expect(await store.readLettersText(root)).toBeNull();
    await store.saveLettersText(root, TEXT);
    expect(await store.readLettersText(root)).toBe(TEXT);
    expect(dir()).toEqual(['letters.json']);
    expect(await sheets.listSheets(root)).toEqual([]);
  });
  it('refuses what is not letters, no folder, and a folder that went away', async () => {
    await expect(store.saveLettersText(root, '{}')).rejects.toThrow(/not letters/);
    await expect(store.saveLettersText(root, 'x')).rejects.toThrow(/not letters/);
    await expect(store.saveLettersText('', TEXT)).rejects.toThrow(/No data folder/);
    await expect(store.saveLettersText(path.join(root, 'gone'), TEXT)).rejects.toThrow();
    expect(readdirSync(root)).toEqual([]);
  });
  it('never writes over a newer file, and keeps a damaged one aside', async () => {
    mkdirSync(path.join(root, 'lettering'));
    const file = store.lettersPath(root);
    writeFileSync(file, JSON.stringify({ version: 9, letters: {} }));
    await expect(store.saveLettersText(root, TEXT)).rejects.toThrow(/newer/);
    writeFileSync(file, '{ half');
    await store.saveLettersText(root, TEXT);
    const kept = dir().find((n) => n.includes('.corrupt-'));
    expect(readFileSync(path.join(root, 'lettering', kept), 'utf8')).toBe('{ half');
    expect(readFileSync(file, 'utf8')).toBe(TEXT);
  });
});
