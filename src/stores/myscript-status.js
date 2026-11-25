/**
 * myscript-status.js: the last MyScript failure that stopped a batch, and the local request count
 * (v3.31.0, V4-10; lib/myscript-errors.js). MyScriptBanner shows the failure at the top of the
 * Transcripts tab and in the Relink dialogs until dismissed or until a request succeeds.
 */
import { writable } from 'svelte/store';
import { readJson } from '$lib/safe-storage.js';
import { countRequest } from '$lib/myscript-errors.js';

const COUNT_KEY = 'myscriptRequestCount';

/**
 * null, or { kind, message, where: 'Transcribe'|'Relink', done, left, at }
 * done / left: pages read before it stopped and pages not sent (null when not a batch)
 */
export const myscriptFailure = writable(null);

/** { month: 'YYYY-MM', n } for this machine's requests (localStorage, never the data folder). */
export const myscriptRequests = writable(readJson(COUNT_KEY, null, (v) => !!v && typeof v === 'object'));

export function setMyScriptFailure(f) {
  myscriptFailure.set(f ? { ...f, at: Date.now() } : null);
}

export function clearMyScriptFailure() {
  myscriptFailure.set(null);
}

/** One request sent (answered or not). */
export function noteMyScriptRequest() {
  myscriptRequests.update((s) => {
    const next = countRequest(s);
    try {
      localStorage.setItem(COUNT_KEY, JSON.stringify(next));
    } catch { /* storage full or blocked: the count is a convenience */ }
    return next;
  });
}
