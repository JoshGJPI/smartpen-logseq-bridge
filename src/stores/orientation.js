/**
 * Orientation Store — which pages are shown turned, because they were written
 * with the notebook sideways.
 *
 * `{ "<bookKey>/<pageId>": 90 | 180 | 270 }`, portrait by absence. Persisted to
 * `<dataRoot>/pages/_orientation.json` through IPC, like `_aliases.json` and
 * `_volumes.json`. Display-only: no stroke or PageDoc is touched, and a change
 * is not an unsaved edit (it is written straight away).
 *
 * Views read it with `rotationFor($pageOrientations, book, pageId)` and apply
 * the turn as one transform (see lib/page-orientation.js).
 */

import { writable, get } from 'svelte/store';
import { normalizeOrientations, normalizeRotation, orientationKey, parseOrientationKey, planRotationCarry } from '../lib/page-orientation.js';
import { getOrientation, setOrientation, getPage } from '../lib/storage/local-store.js';
import { log } from './ui.js';

export const pageOrientations = writable({});

/** Pages turned by hand in this session, Portrait included (the sidecar can't tell it from never): a volume move leaves these alone. */
export const rotationsChosen = writable(new Set());

/** Another data folder: its pages were not the ones turned. */
export const clearRotationsChosen = () => rotationsChosen.set(new Set());

/**
 * Load the sidecar. A missing data folder, a missing file or a corrupt one all
 * leave every page portrait.
 */
export async function loadOrientations() {
  try {
    const raw = await getOrientation();
    pageOrientations.set(normalizeOrientations(raw));
    return true;
  } catch (err) {
    console.warn('[orientation] load skipped:', err?.message || err);
    pageOrientations.set({});
    return false;
  }
}

function withEntry(map, key, rotation) {
  const next = { ...map };
  if (rotation) next[key] = rotation;
  else delete next[key];
  return next;
}

/**
 * Set a page's rotation and persist it. Applied to the store first so the views
 * turn at once; rolled back if the write fails.
 *
 * @param {string} book  book key
 * @param {string|number} pageId
 * @param {number} rotation  clockwise degrees; 0 = portrait
 * @returns {Promise<boolean>}
 */
export async function setPageRotation(book, pageId, rotation) {
  const key = orientationKey(book, pageId);
  if (!key) {
    log(`Can't rotate page ${book}/${pageId}: not a valid page`, 'error');
    return false;
  }
  rotationsChosen.update((s) => new Set(s).add(key));
  return writeRotation(key, normalizeRotation(rotation));
}

async function writeRotation(key, r) {
  const { book, pageId } = parseOrientationKey(key);
  const previous = get(pageOrientations)[key] || 0;
  if (previous === r) return true;

  pageOrientations.update((m) => withEntry(m, key, r));

  // The store, not the write's reply, is the truth here: with two pages turned
  // in quick succession the first reply predates the second click, and setting
  // the store from it would briefly undo that click. A failed write undoes only
  // its own page, and only if nothing has turned that page since.
  try {
    await setOrientation(book, pageId, r);
    return true;
  } catch (err) {
    pageOrientations.update((m) => ((m[key] || 0) === r ? withEntry(m, key, previous) : m));
    log(`Could not save page rotation: ${err?.message || err}`, 'error');
    return false;
  }
}

/**
 * After an Editor save that moved strokes to another volume: their pages' rotations follow (planRotationCarry). Reads the
 * pages as they are on disk now. Never throws: the strokes are saved, and a page left unturned is only a display setting.
 * @param {Array<{fromBook, fromPage, toBook, toPage, ids: string[]}>} moves  `ids`: the strokes' ids on the new page
 * @returns {Promise<number>} how many pages took a rotation
 */
export async function carryRotationsForMoves(moves) {
  try {
    const map = get(pageOrientations);
    const pairs = (moves || []).map((m) => ({ from: orientationKey(m.fromBook, m.fromPage), to: orientationKey(m.toBook, m.toPage), ids: m.ids || [] }))
      .filter((m) => m.from && m.to);
    if (!pairs.some((m) => map[m.from] || map[m.to])) return 0;

    const arrived = new Map(); // page → ids the move brought it
    for (const { from, to, ids } of pairs) {
      for (const key of [from, to]) if (!arrived.has(key)) arrived.set(key, new Set());
      ids.forEach((id) => arrived.get(to).add(id));
    }
    const onDisk = new Map(await Promise.all([...arrived.keys()].map(async (key) => {
      const { book, pageId } = parseOrientationKey(key);
      return [key, ((await getPage(book, pageId))?.strokes || []).map((s) => s.id)];
    })));
    const { set, clear } = planRotationCarry(map, pairs, {
      ownInk: (key) => onDisk.get(key).some((id) => !arrived.get(key).has(id)),
      emptied: (key) => !onDisk.get(key).length,
      chosen: get(rotationsChosen)
    });

    let taken = 0;
    let failed = false;
    for (const [key, r] of Object.entries(set)) {
      if (await writeRotation(key, r)) taken++;
      else failed = true;
    }
    // The old page's setting goes last, and only once its copy is safe.
    if (!failed) for (const key of clear) await writeRotation(key, 0);
    // Emptied pages start afresh, or moving the ink back would find them chosen.
    rotationsChosen.update((s) => new Set([...s].filter((key) => !onDisk.has(key) || onDisk.get(key).length)));
    return taken;
  } catch (err) {
    log(`Page rotations didn’t follow the moved strokes: ${err?.message || err}`, 'warning');
    return 0;
  }
}
