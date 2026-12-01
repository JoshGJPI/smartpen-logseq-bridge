/**
 * ink-roles — the Editor's Ink roles view (ED-10, deferred past Wave 3; the rules are lib/ink-roles.js).
 *
 * `showInkRoles` is a display preference (localStorage). While it is on, `canvasKindLines` holds each
 * canvas page's sketch-line ids, read once per page with getPage() (never the reader's page cache) and
 * read again when that page is written (`lastPageWrite`). Off, nothing is read and the map empties.
 */
import { writable, get } from 'svelte/store';
import { pages } from './strokes.js';
import { lastPageWrite } from './viewer.js';
import { readString, write } from '$lib/safe-storage.js';
import { kindLinesOf, inkRolePageKey } from '$lib/ink-roles.js';
import { debug } from '$lib/debug.js';

const KEY = 'smartpen-ink-roles';

export const showInkRoles = writable(readString(KEY) === '1');
showInkRoles.subscribe((on) => write(KEY, on ? '1' : '0'));

/** "book/page" -> Set of kind-line ids (absent: not read yet). */
export const canvasKindLines = writable(new Map());

const reading = new Set();

function canvasPageRefs() {
  const out = new Map();
  for (const list of get(pages).values()) {
    const pi = list[0]?.pageInfo;
    const key = inkRolePageKey(pi);
    if (key && !out.has(key)) out.set(key, { book: String(pi.book), page: pi.page });
  }
  return out;
}

async function readMissing() {
  if (!get(showInkRoles)) return;
  if (typeof window === 'undefined' || !window.storageAPI) return;
  const refs = canvasPageRefs();
  const have = get(canvasKindLines);
  // Pages that left the canvas are forgotten.
  if ([...have.keys()].some((k) => !refs.has(k))) {
    canvasKindLines.update((m) => new Map([...m].filter(([k]) => refs.has(k))));
  }
  const { getPage } = await import('$lib/storage/local-store.js');
  for (const [key, ref] of refs) {
    if (get(canvasKindLines).has(key) || reading.has(key)) continue;
    reading.add(key);
    try {
      const doc = await getPage(ref.book, ref.page);
      canvasKindLines.update((m) => new Map(m).set(key, kindLinesOf(doc)));
    } catch (err) {
      debug('[ink-roles] could not read', key, err);
      canvasKindLines.update((m) => new Map(m).set(key, new Set()));
    } finally {
      reading.delete(key);
    }
  }
}

showInkRoles.subscribe((on) => {
  if (on) readMissing();
  else canvasKindLines.set(new Map());
});
pages.subscribe(() => { readMissing(); });
lastPageWrite.subscribe((w) => {
  if (!w || !w.keys) return;
  // notePagesWritten keys are "book:pageId"; a suffixed id reads under its integer page here.
  const written = new Set([...w.keys].map((k) => {
    const i = k.lastIndexOf(':');
    return `${k.slice(0, i)}/${parseInt(k.slice(i + 1), 10)}`;
  }));
  const have = get(canvasKindLines);
  if (![...written].some((k) => have.has(k))) return;
  canvasKindLines.update((m) => new Map([...m].filter(([k]) => !written.has(k))));
  readMissing();
});
