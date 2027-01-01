/**
 * Planners sidecar — `<dataRoot>/pages/_planners.json`, the main-process half. Pure: no fs, no Electron; main.cjs reads
 * the file, calls these, and writes the result atomically inside its own lock.
 *
 *   { "version": 1, "books": { "3346": { "layout": "neo-weekly", "year": 2027, "weekPage": 34, … } } }
 *
 * The renderer owns what a record means (src/lib/planner.js); main only checks that it is a small flat object and
 * applies one book's change per call. Missing = empty. A corrupt file reads as empty and, unlike a cache, is not
 * written over; a file from a newer version isn't either. Unknown top-level fields survive a write.
 *
 * Tested in src/lib/__tests__/planner.test.js.
 */
'use strict';

const PLANNERS_VERSION = 1;
const MAX_FIELDS = 20;

const plainObject = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const emptyPlannersFile = () => ({ version: PLANNERS_VERSION, books: {} });

/** The file's text (null when missing) → `{ file, state }`; state 'missing' | 'ok' | 'corrupt' | 'newer'. */
function parsePlannersFile(text) {
  if (text == null) return { file: emptyPlannersFile(), state: 'missing' };
  let parsed = null;
  try {
    parsed = plainObject(JSON.parse(text));
  } catch { /* corrupt */ }
  if (!parsed) return { file: emptyPlannersFile(), state: 'corrupt' };
  const version = Number.isInteger(parsed.version) && parsed.version > 0 ? parsed.version : PLANNERS_VERSION;
  return {
    file: { ...parsed, version, books: plainObject(parsed.books) || {} },
    state: version > PLANNERS_VERSION ? 'newer' : 'ok'
  };
}

/** Set (a record) or clear (null) one notebook's planner, returning a new file. Throws on a bad key or record. */
function applyPlanner(file, book, planner, { requireBookKey }) {
  const key = requireBookKey(book);
  const books = { ...(file.books || {}) };
  if (planner == null) {
    delete books[key];
    return { ...file, books };
  }
  const fields = plainObject(planner) ? Object.values(planner) : null;
  const fine = (v) => v === null || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 40);
  if (!fields || typeof planner.layout !== 'string' || fields.length > MAX_FIELDS || !fields.every(fine)) {
    throw new Error(`Invalid planner settings for ${key}`);
  }
  books[key] = { ...planner };
  return { ...file, books };
}

const serializePlannersFile = (file) => JSON.stringify(file, null, 2);

module.exports = { PLANNERS_VERSION, parsePlannersFile, applyPlanner, serializePlannersFile };
