/**
 * The capture-date index's refresh of named pages (v4.0.2).
 *
 * A save knows which pages it wrote, so the index after it re-reads only those
 * instead of listing the folder and stat-ing every page file one at a time
 * (`buildTimeline`'s full pass, which grows with the library: ~0.1-0.3 s at
 * 400 pages, seconds at several thousand). The full pass still runs at startup,
 * on Rescan, when the Timeline / Dates tab opens, and on any refresh without a
 * page list, so a change made outside the app is picked up there.
 *
 * Pure apart from the injected `readEntry`, so it is tested from Vitest; main
 * builds the entries (extractCaptureDays / pageLinked stay in main.cjs for the
 * MCP's parity tests).
 */
const pageStore = require('./page-store.cjs');

/**
 * The renderer's page list → files to refresh, deduped by index key.
 * A page is `{ book, pageId }` or `{ book, page }`; anything a path guard
 * refuses is skipped (never thrown: the refresh is best effort).
 *
 * @param {string} root
 * @param {Array<{book: string|number, pageId?: string|number, page?: string|number}>} pages
 * @returns {Array<{key: string, book: string, page: number, pageId: string, suffix: string, path: string}>}
 */
function timelineTargets(root, pages) {
  const out = new Map();
  for (const p of Array.isArray(pages) ? pages : []) {
    if (!p || typeof p !== 'object') continue;
    let book, pageId;
    try {
      book = pageStore.requireBookKey(p.book);
      pageId = pageStore.requirePageId(p.pageId ?? p.page);
    } catch {
      continue;
    }
    const key = `${book}/${pageId}`;
    if (out.has(key)) continue;
    const m = pageId.match(/^(\d+)([a-zA-Z]?)$/);
    out.set(key, {
      key,
      book,
      page: parseInt(m[1], 10),
      pageId,
      suffix: m[2] || '',
      path: pageStore.pagePath(root, book, pageId)
    });
  }
  return [...out.values()];
}

/**
 * Apply fresh entries for `targets` over the cached ones.
 *
 * `readEntry(target, cached)` returns the page's entry (the cached one when its
 * file is unchanged), or null when the file is gone or unreadable, which drops
 * the page, as the full pass does.
 *
 * @returns {Promise<{pages: Object, changed: boolean}>}
 */
async function refreshTimelineEntries(prevPages, targets, readEntry) {
  const pages = { ...(prevPages || {}) };
  let changed = false;
  for (const t of targets) {
    const cached = pages[t.key];
    const entry = await readEntry(t, cached);
    if (entry) {
      if (entry !== cached) { pages[t.key] = entry; changed = true; }
    } else if (cached) {
      delete pages[t.key];
      changed = true;
    }
  }
  return { pages, changed };
}

module.exports = { timelineTargets, refreshTimelineEntries };
