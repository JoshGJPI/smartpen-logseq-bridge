/**
 * Book Aliases Store - Track user-friendly names for books
 * Aliases are stored in <dataRoot>/pages/_aliases.json
 */
import { writable, derived, get } from 'svelte/store';
import { setKnownVolumes, pageLabel, notebookName } from '../utils/formatting.js';

/**
 * Book aliases map: { bookId: alias }
 * e.g., { "3017": "Work Notes", "387": "Site Visits" }
 */
export const bookAliases = writable({});

/**
 * List of known book IDs (from current session + saved pages)
 */
export const knownBookIds = writable(new Set());

// "Vol 1" is shown whenever a notebook has a Vol 2 (v3.32.0). The formatter keeps the set; a
// change hands `bookAliases` a fresh copy so every label that reads `$bookAliases` redraws.
knownBookIds.subscribe((ids) => {
  if (setKnownVolumes(ids)) bookAliases.update((a) => ({ ...a }));
});

/**
 * Set book aliases (typically loaded from _aliases.json)
 * @param {Object} aliases - Map of bookId to alias
 */
export function setBookAliases(aliases) {
  bookAliases.set(aliases);
}

/**
 * Set a single book alias
 * @param {number|string} bookId - Book ID
 * @param {string} alias - Alias name
 */
export function setBookAlias(bookId, alias) {
  bookAliases.update(aliases => ({
    ...aliases,
    [bookId]: alias
  }));
}

/**
 * Remove a book alias
 * @param {number|string} bookId - Book ID
 */
export function removeBookAlias(bookId) {
  bookAliases.update(aliases => {
    const { [bookId]: removed, ...rest } = aliases;
    return rest;
  });
}

/**
 * Get alias for a book
 * @param {number|string} bookId - Book ID
 * @returns {string|null} Alias or null
 */
export function getBookAlias(bookId) {
  let alias = null;
  bookAliases.subscribe(aliases => {
    alias = aliases[bookId] || null;
  })();
  return alias;
}

/**
 * Register a book ID as known (from strokes or saved pages)
 * @param {number|string} bookId - Book ID
 */
export function registerBookId(bookId) {
  knownBookIds.update(ids => {
    const newIds = new Set(ids);
    newIds.add(String(bookId));
    return newIds;
  });
}

/**
 * Register multiple book IDs
 * @param {Array<number|string>} bookIds - Array of book IDs
 */
export function registerBookIds(bookIds) {
  knownBookIds.update(ids => {
    const newIds = new Set(ids);
    bookIds.forEach(id => newIds.add(String(id)));
    return newIds;
  });
}


/**
 * A page's display name for code outside a component (stores, logs, toasts), v3.32.0:
 * "JPI Dotted · P42" through the D2 formatter with the current names.
 */
export function pageNameNow(book, pageId) {
  return pageLabel(book, pageId, get(bookAliases));
}

/** A notebook's display name for code outside a component ("JPI Dotted · Vol 2"). */
export function notebookNameNow(book) {
  return notebookName(book, get(bookAliases));
}
