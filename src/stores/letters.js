/**
 * One's own handwritten letters (lib/sheets/letters.js), of the data folder in use: read once something needs them, and made from a
 * page in LettersDialog; until some are saved there, those built into the app (built-in-letters.js). Sheets draw with them as they are now; frozen sheets and title blocks have a copy of their own.
 */
import { get, writable } from 'svelte/store';
import { dataRoot } from './settings.js';
import { showToast } from './toast.js';
import { log } from './ui.js';
import { builtInLetters } from './built-in-letters.js';
import { pageOrientations } from './orientation.js';
import { getPage } from '$lib/storage/local-store.js';
import { readLettersFile, writeLettersFile } from '$lib/storage/sheet-files.js';
import { rotationFor } from '$lib/page-orientation.js';
import { readLetterSet, serializeLetterSet, keepLeftOut } from '$lib/sheets/letters.js';
import { readLetterPage } from '$lib/sheets/letter-page.js';

/** `{ state: 'none'|'loading'|'ok'|'missing'|'failed', set, builtIn?, error? }`; 'none' = not asked for yet */
export const letterSet = writable({ state: 'none', set: null });

/** Goes up when other letters are saved: small pictures drawn before are out of date. */
export const lettersRound = writable(0);

/** null, or `{ then }`: LettersDialog is open; `then()` runs once letters are saved. */
export const lettersDialog = writable(null);
export const openLetters = (then = null) => lettersDialog.set({ then });

/** 'arial' | 'hand': what words added next are in. For this session only. */
export const newWordsLettering = writable('arial');

let reading = null; // { root, done }

/** Read them, once for a folder. Never throws. @returns {Promise<object>} what letterSet holds then */
export function loadLetters({ again = false } = {}) {
  const root = get(dataRoot);
  if (!again && reading?.root === root) return reading.done;
  const mine = { root };
  reading = mine;
  if (get(letterSet).state !== 'ok') letterSet.set({ state: 'loading', set: null });
  mine.done = (async () => {
    let now;
    try {
      const text = await readLettersFile(root);
      const res = text === null ? null : readLetterSet(text);
      const own = res ? null : await builtInLetters();
      now = own ? { state: 'ok', set: own, builtIn: true } : !res ? { state: 'missing', set: null } : res.ok ? { state: 'ok', set: res.set } : { state: 'failed', set: null, error: res.message };
    } catch (err) {
      now = { state: 'failed', set: null, error: err?.message || String(err) };
    }
    if (reading !== mine) return reading ? reading.done : now;
    letterSet.set(now);
    return now;
  })();
  return mine.done;
}

/** Another data folder. */
export function clearLetters() {
  reading = null;
  letterSet.set({ state: 'none', set: null });
  lettersDialog.set(null);
  newWordsLettering.set('arial');
}

/** A page's letters as a set, not saved yet; copies left out of `last` stay so. @returns {Promise<{ ok: true, set, astray, few } | { ok: false, message }>} */
export async function lettersOfPage(book, page, last = null) {
  try {
    const doc = await getPage(book, page);
    if (!doc) return { ok: false, message: 'This page can’t be found.' };
    const res = readLetterPage(doc.strokes, { rotation: rotationFor(get(pageOrientations), book, page) });
    if (!res.ok) return res;
    const set = { version: 1, made: new Date().toISOString(), from: { book: String(book), page: String(page) }, cap: res.cap, letters: res.letters };
    return { ok: true, set: keepLeftOut(set, last), astray: res.astray + res.specks, few: res.few };
  } catch (err) {
    return { ok: false, message: `This page can’t be read: ${err?.message || err}` };
  }
}

/** @returns {Promise<string>} '' when saved, else why not */
export async function saveLetters(set) {
  const root = get(dataRoot);
  try {
    await writeLettersFile(root, serializeLetterSet(set));
    if (get(dataRoot) !== root) return '';
    const now = { state: 'ok', set };
    reading = { root, done: Promise.resolve(now) };
    letterSet.set(now);
    lettersRound.update((n) => n + 1);
    showToast({ text: 'Your letters are saved.', kind: 'success' });
    return '';
  } catch (err) {
    const why = err?.message || String(err);
    log(`Letters not saved: ${why}`, 'error');
    return why;
  }
}
