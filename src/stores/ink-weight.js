/**
 * Ink weight store — the Library / Timeline line-weight preference (v4.10.0).
 * A display preference, so localStorage (read defensively), never a PageDoc.
 * The rule is lib/ink-weight.js.
 */
import { writable } from 'svelte/store';
import { DEFAULT_INK_WEIGHT, normalizeInkWeight } from '../lib/ink-weight.js';

const KEY = 'smartpen-ink-weight';

function load() {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return normalizeInkWeight(JSON.parse(s));
  } catch {
    /* corrupt or unavailable: the defaults */
  }
  return { ...DEFAULT_INK_WEIGHT };
}

/** `{ match, scale }`: match page sizes (on by default), and the slider (1 = 100 %). */
export const inkWeightPrefs = writable(load());

inkWeightPrefs.subscribe((v) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* ignore */
  }
});

export function updateInkWeight(patch) {
  inkWeightPrefs.update((cur) => normalizeInkWeight({ ...cur, ...patch }));
}

export function resetInkWeight() {
  inkWeightPrefs.set({ ...DEFAULT_INK_WEIGHT });
}
