/**
 * folder-draft.js: the data-folder and graph-folder boxes edit a local draft (v3.31.0, V4-01).
 *
 * Before 3.31 the box was bound straight to the persisted store, so every half-typed path was the
 * live data folder for anything that saved meanwhile. Now the draft is applied only on Enter, Browse…
 * or Use, and only after the folder is verified. Pure: the caller passes the availability check.
 */

/** Trim a typed path; surrounding quotes (pasted from Explorer's "Copy as path") are dropped. */
export function normalizeFolderPath(p) {
  let s = String(p ?? '').trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) s = s.slice(1, -1).trim();
  return s;
}

/**
 * How the draft stands against the live folder.
 * @returns {'same'|'pending'|'empty'}  empty = the draft is blank (never applied: a blank folder is "not set")
 */
export function folderDraftState(draft, live) {
  const d = normalizeFolderPath(draft);
  if (!d) return normalizeFolderPath(live) ? 'empty' : 'same';
  return d === normalizeFolderPath(live) ? 'same' : 'pending';
}

/**
 * Verify a draft and say whether to apply it. Never sets anything itself.
 * @param {string} draft
 * @param {string} live
 * @param {(path: string) => Promise<boolean>} isAvailable
 * @returns {Promise<{ apply: boolean, path: string, ok: boolean, reason?: 'empty'|'missing'|'error', error?: string }>}
 *   apply: the caller sets the store (and resets the views when it is the data folder);
 *   ok: the folder answered (also true when it is already the live folder).
 */
export async function verifyFolderDraft(draft, live, isAvailable) {
  const path = normalizeFolderPath(draft);
  if (!path) return { apply: false, ok: false, path, reason: 'empty' };
  let ok = false;
  try {
    ok = !!(await isAvailable(path));
  } catch (err) {
    return { apply: false, ok: false, path, reason: 'error', error: err?.message || String(err) };
  }
  if (!ok) return { apply: false, ok: false, path, reason: 'missing' };
  return { apply: path !== normalizeFolderPath(live), ok: true, path };
}

/**
 * What to do with a verify result (v3.31.0 review fixes). The status is set BEFORE any reset, because
 * `resetForDataFolder()` reloads volumes, the scan and the timeline only when the folder reads as
 * ready; set after, a first setup (or a folder that had gone missing) never loaded `_volumes.json`
 * and volume-2 pen ink went to volume 1.
 * @param {Awaited<ReturnType<typeof verifyFolderDraft>>} res
 * @param {{ live: string, wasReady: boolean }} ctx
 * @returns {{ status: 'ready'|'missing'|'error'|null, setRoot: boolean, reset: boolean }}
 *   status null = leave it (a draft other than the live folder failed: the live folder is untouched)
 */
export function folderApplyPlan(res, { live, wasReady }) {
  const isLive = !!res && res.path === normalizeFolderPath(live);
  if (!res || !res.ok) {
    const status = isLive ? (res && res.reason === 'error' ? 'error' : 'missing') : null;
    return { status, setRoot: false, reset: false };
  }
  // A new folder, or the live one answering again after it wasn't ready: load it.
  return { status: 'ready', setRoot: !!res.apply, reset: !!res.apply || !wasReady };
}
