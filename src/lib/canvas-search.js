/**
 * canvas-search.js — pure index + search behind the Editor's "Find page on
 * canvas" box (components/canvas/CanvasSearch.svelte). No UI, no stores: the
 * component passes in what it read from them.
 */
import { pageLabel, pageKeyLabel } from '$utils/formatting.js';
import { BOOK_KEY_FRAGMENT } from '$lib/volumes.js';

/** S#/O#/B<bookKey>/P# — the book portion may carry a volume suffix. */
const PAGE_KEY_RE = new RegExp(`^S(\\d+)\\/O(\\d+)\\/B(${BOOK_KEY_FRAGMENT})\\/P(\\d+)$`);

const SNIPPET_PAD = 55;
export const MAX_RESULTS = 12;

/**
 * One entry per page on the canvas, with whatever transcript text we hold for
 * it. Built from the pages map rather than the page filter, so a page hidden by
 * the filter is still findable — the result then reveals it.
 */
export function buildIndex(pagesMap, transcriptions, saved, aliases) {
  const entries = [];

  for (const [pageKey, pageStrokes] of pagesMap) {
    const match = pageKey.match(PAGE_KEY_RE);
    if (!match) continue;

    const book = match[3];
    const page = parseInt(match[4], 10);

    // Fresh MyScript results win over what is on disk: they are what the user
    // just produced and has not saved yet.
    const fresh = transcriptions?.find(
      t => String(t.pageInfo?.book) === book && t.pageInfo?.page === page
    );
    const stored = fresh
      ? null
      : saved?.find(p => String(p.book) === book && p.page === page && p.transcriptionText);

    // "JPI Dotted · P42" (v3.32.0); the raw key still matches a typed "B388/P42".
    const label = pageLabel(book, page, aliases);
    entries.push({
      pageKey,
      book,
      page,
      label,
      rawKey: pageKeyLabel(book, page).toLowerCase(),
      strokeCount: Array.isArray(pageStrokes) ? pageStrokes.length : 0,
      text: fresh?.text || stored?.transcriptionText || ''
    });
  }

  return entries.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

export function search(entries, raw) {
  const q = raw.trim().toLowerCase();
  if (!q) return [];

  const out = [];
  for (const entry of entries) {
    const labelHit = entry.label.toLowerCase().includes(q) || entry.rawKey.includes(q);
    const textLower = entry.text.toLowerCase();
    const textAt = textLower.indexOf(q);

    if (!labelHit && textAt === -1) continue;

    out.push({
      ...entry,
      labelHit,
      hits: textAt === -1 ? 0 : countHits(textLower, q),
      snippet: textAt === -1 ? null : makeSnippet(entry.text, textAt, q.length)
    });
  }

  // A name match is what you meant when you typed a notebook name; text
  // matches rank below, most hits first.
  out.sort((a, b) => (b.labelHit - a.labelHit) || (b.hits - a.hits));
  return out.slice(0, MAX_RESULTS);
}

export function countHits(haystack, needle) {
  let n = 0;
  let i = haystack.indexOf(needle);
  while (i !== -1) {
    n++;
    i = haystack.indexOf(needle, i + needle.length);
  }
  return n;
}

/** Split around the match so the highlight needs no HTML escaping. */
export function makeSnippet(text, at, len) {
  const start = Math.max(0, at - SNIPPET_PAD);
  const end = Math.min(text.length, at + len + SNIPPET_PAD);
  return {
    before: (start > 0 ? '…' : '') + text.slice(start, at).replace(/\s+/g, ' '),
    match: text.slice(at, at + len),
    after: text.slice(at + len, end).replace(/\s+/g, ' ') + (end < text.length ? '…' : '')
  };
}
