/**
 * One's own handwritten letters on disk: <dataRoot>/lettering/letters.json (docs/SHEETS-SPEC.md "Handwriting"), in a folder of its own so
 * that neither the page scan and the MCP (pages/) nor the list of sheets (sheets/) ever meets it. Node only, tested from Vitest.
 *
 * It crosses to and from the window as text; its fields are src/lib/sheets/letters.js. One that a newer version wrote is never
 * written over, and one that can't be read is copied aside first.
 */
'use strict';

const path = require('path');
const fsp = require('fs').promises;
const { writeFileAtomic, createLock } = require('./page-store.cjs');

const LETTERS_VERSION = 1; // as in src/lib/sheets/letters.js

function lettersPath(root) {
  if (!root || typeof root !== 'string') throw new Error('No data folder selected. Pick one in Settings.');
  return path.join(root, 'lettering', 'letters.json');
}

/** 'ok' | 'newer' | 'corrupt' */
function stateOf(text) {
  try {
    const doc = JSON.parse(text);
    if (!doc || !Number.isInteger(doc.version) || doc.version < 1) return 'corrupt';
    if (doc.version > LETTERS_VERSION) return 'newer';
    return doc.letters && typeof doc.letters === 'object' && !Array.isArray(doc.letters) ? 'ok' : 'corrupt';
  } catch {
    return 'corrupt';
  }
}

/** The file's text, or null when there is none. */
async function readLettersText(root) {
  try {
    return await fsp.readFile(lettersPath(root), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

const withLock = createLock();

const saveLettersText = (root, text) => withLock(async () => {
  const file = lettersPath(root);
  if (typeof text !== 'string' || stateOf(text) !== 'ok') throw new Error('Not saved: these are not letters');
  await fsp.access(root); // never make the data folder itself: a drive that went away must fail
  const onDisk = await readLettersText(root);
  const state = onDisk === null ? 'ok' : stateOf(onDisk);
  if (state === 'newer') throw new Error('Not saved: a newer version of the app wrote your letters');
  if (state === 'corrupt') await fsp.copyFile(file, `${file}.corrupt-${Date.now()}`);
  await writeFileAtomic(file, text);
  return true;
});

module.exports = { LETTERS_VERSION, lettersPath, readLettersText, saveLettersText };
