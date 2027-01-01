/**
 * Local Store — renderer-side facade over the storage backend.
 *
 * In the Electron build this delegates to window.storageAPI (IPC handlers in
 * electron/main.cjs). A future File System Access API backend could plug in
 * here without changes to callers.
 *
 * See docs/LOCAL-STORAGE-PIVOT-SPEC.md for the design.
 */

import { get } from 'svelte/store';
import { dataRoot } from '$stores/settings.js';
import { PAGE_DOC_VERSION, emptyPageDoc, computeBounds, validatePageDoc } from './page-doc.js';

export { PAGE_DOC_VERSION, emptyPageDoc, computeBounds, validatePageDoc };

/**
 * Throw if the storage backend isn't available in this runtime
 * (e.g. running in the browser without Electron).
 */
function getBackend() {
  if (typeof window === 'undefined' || !window.storageAPI) {
    throw new Error('Local storage backend is not available (Electron only in v2.0).');
  }
  return window.storageAPI;
}

/**
 * Unwrap the { ok, result } | { ok: false, error } envelope used by the IPC layer.
 */
function unwrap(response, action) {
  if (!response) throw new Error(`storage: empty response from ${action}`);
  if (response.ok === false) throw new Error(response.error || `storage: ${action} failed`);
  return response.result;
}

/**
 * Read the current data root from settings. Throws if unset.
 */
function requireRoot() {
  const root = get(dataRoot);
  if (!root || typeof root !== 'string') {
    throw new Error('No data folder selected. Pick one in Settings.');
  }
  return root;
}

/* ============================================================
 *  Folder & availability
 * ============================================================ */

export async function pickFolder() {
  const backend = getBackend();
  const res = await backend.pickFolder();
  return unwrap(res, 'pickFolder');
}

export async function isAvailable(root = null) {
  const backend = getBackend();
  const r = root ?? get(dataRoot);
  if (!r) return false;
  const res = await backend.isAvailable(r);
  return unwrap(res, 'isAvailable');
}

export async function openInExplorer(root = null) {
  const backend = getBackend();
  const r = root ?? requireRoot();
  const res = await backend.openInExplorer(r);
  return unwrap(res, 'openInExplorer');
}

/* ============================================================
 *  Pages
 * ============================================================ */

/**
 * @param {{fresh?: boolean}} [opts]  fresh: read every file again (Rescan), not only those changed since the last scan
 * @returns {Promise<import('./page-doc.js').PageMeta[]>}
 */
export async function listPages({ fresh = false } = {}) {
  const backend = getBackend();
  const res = await backend.listPages(requireRoot(), { fresh });
  return unwrap(res, 'listPages');
}

/**
 * PageMeta for named pages only (v4.0.2), without listing the folder.
 * @param {Array<{book, pageId?, page?}>} pages
 * @returns {Promise<{pages: import('./page-doc.js').PageMeta[], missing: string[], failed: string[]}>}
 *   missing / failed: `"<book>/<pageId>"` keys whose file is gone / unreadable
 */
export async function listNamedPages(pages) {
  const backend = getBackend();
  const res = await backend.listNamedPages(requireRoot(), pages);
  return unwrap(res, 'listNamedPages');
}

/**
 * A page comes over as its file's TEXT and is parsed here. As an object it is copied point by point on its way from
 * main through the context bridge: 45 ms for a page of 1,000 strokes, where the text and JSON.parse take about 8.
 * @returns {Promise<import('./page-doc.js').PageDoc|null>}
 */
export async function getPage(book, page) {
  const backend = getBackend();
  if (backend.getPageText) {
    const text = unwrap(await backend.getPageText(requireRoot(), book, page), 'getPage');
    return text == null ? null : JSON.parse(text);
  }
  const res = await backend.getPage(requireRoot(), book, page);
  return unwrap(res, 'getPage');
}

/**
 * @param {number} book
 * @param {number} page
 * @param {import('./page-doc.js').PageDoc} doc
 * @returns {Promise<import('./page-doc.js').SaveResult>}
 */
export async function savePage(book, page, doc) {
  const backend = getBackend();
  const issues = validatePageDoc(doc);
  if (issues.length) {
    throw new Error(`PageDoc validation failed: ${issues.join('; ')}`);
  }
  const res = await backend.savePage(requireRoot(), book, page, doc);

  // NOTE: saving does NOT publish to the LogSeq graph. Before v2.3 this was the
  // choke point that mirrored every save into the graph, which made the graph a
  // full digital twin of the notebook — private notes included. Publishing is
  // now an explicit, additive, opt-in action per selection: see
  // `graph-export.js` (`exportSelectionToGraph` / `exportPageDocToGraph`).
  return unwrap(res, 'savePage');
}

export async function deletePage(book, page) {
  const backend = getBackend();
  const res = await backend.deletePage(requireRoot(), book, page);
  return unwrap(res, 'deletePage');
}

/* ============================================================
 *  Aliases
 * ============================================================ */

/**
 * Aliases are keyed by **book key** — "388" or "388v2" — so each volume can
 * carry its own name.
 *
 * Keys pass through as written. This used to coerce them with `Number()`, which
 * meant `Number("388v2")` → NaN silently dropped every volume alias on each
 * scan; it also disagreed with main.cjs (which writes `String(book)`) and with
 * `knownBookIds` (strings), which is why publish-graph.js had to hedge with
 * `aliasMap[String(book)] ?? aliasMap[book]`. Strings everywhere now.
 *
 * @returns {Promise<Record<string, string>>}
 */
export async function getAliases() {
  const backend = getBackend();
  const res = await backend.getAliases(requireRoot());
  const raw = unwrap(res, 'getAliases');
  const out = {};
  for (const k of Object.keys(raw || {})) {
    out[String(k)] = raw[k];
  }
  return out;
}

export async function setAlias(book, alias) {
  const backend = getBackend();
  const res = await backend.setAlias(requireRoot(), book, alias);
  return unwrap(res, 'setAlias');
}

export async function removeAlias(book) {
  const backend = getBackend();
  const res = await backend.removeAlias(requireRoot(), book);
  return unwrap(res, 'removeAlias');
}

/** Notebook types (v3.15.0): `{ "<bookKey>": "Work" }`, unnormalized (see lib/book-types.js). */
export async function getBookTypes() {
  const res = await getBackend().getBookTypes(requireRoot());
  return unwrap(res, 'getBookTypes') || {};
}

/** Set one notebook's type, or clear it with null. Resolves to the file's types after the write. */
export async function setBookType(book, type) {
  const res = await getBackend().setBookType(requireRoot(), String(book), type ?? null);
  return unwrap(res, 'setBookType') || {};
}

/** Planners: `{ "<bookKey>": record }`, unnormalized (see lib/planner.js). */
export async function getPlanners() {
  const res = await getBackend().getPlanners(requireRoot());
  return unwrap(res, 'getPlanners') || {};
}

/** Set one notebook's planner record, or clear it with null. Resolves to the file's records after the write. */
export async function setPlanner(book, planner) {
  const res = await getBackend().setPlanner(requireRoot(), String(book), planner ?? null);
  return unwrap(res, 'setPlanner') || {};
}

/* ============================================================
 *  Capture-date index
 * ============================================================ */

/**
 * The capture-date index: `{ version, builtAt, pages: { "<book>/<pageId>": entry } }`,
 * each entry carrying `{ book, page, pageId, suffix, strokes, firstStroke,
 * lastStroke, days: { "YYYY-MM-DD": count } }`.
 *
 * Built and cached in the main process (`pages/_timeline.json`) — see
 * `buildTimeline` in electron/main.cjs for why capture date needs its own index
 * rather than riding on `metadata.lastUpdated`. Day keys are LOCAL calendar days.
 *
 * Entries are histograms, never strokes: the whole index for a ~300-page corpus
 * is a few tens of KB, so holding it resident costs nothing.
 *
 * @param {{force?: boolean}} [options] force re-reads every page file
 * @returns {Promise<{version:number, builtAt:string, pages:Record<string, Object>}>}
 */
export async function getTimelineIndex(options = {}) {
  const backend = getBackend();
  const res = await backend.getTimeline(requireRoot(), options);
  return unwrap(res, 'getTimeline');
}

/* ============================================================
 *  Page backgrounds (read-only)
 * ============================================================ */

/**
 * Every NCode book with cached backgrounds: `[{ book, manifest }]`. The manifests
 * are raw — run them through `normalizeManifest()` before trusting them.
 * @returns {Promise<Array<{book: string, manifest: Object}>>}
 */
export async function listBackgrounds() {
  const backend = getBackend();
  const res = await backend.listBackgrounds(requireRoot());
  return unwrap(res, 'listBackgrounds');
}

/** One book's raw `manifest.json`, or null. `book` is the NCode number, not a volume key. */
export async function getBackgroundManifest(ncodeBook) {
  const backend = getBackend();
  const res = await backend.getBackgroundManifest(requireRoot(), ncodeBook);
  return unwrap(res, 'getBackgroundManifest');
}

/** A page's image bytes (Uint8Array), or null when that page has none. */
export async function getBackgroundImage(ncodeBook, pageNumber) {
  const backend = getBackend();
  const res = await backend.getBackgroundImage(requireRoot(), ncodeBook, pageNumber);
  return unwrap(res, 'getBackgroundImage');
}

/* ============================================================
 *  Volumes
 * ============================================================ */

/**
 * The volume registry: `{ version, active: { "<ncodeBook>": <volume> } }`.
 * An absent file reads as `{ active: {} }` — every book is volume 1.
 * @returns {Promise<{version: number, active: Record<string, number>}>}
 */
export async function getVolumes() {
  const backend = getBackend();
  const res = await backend.getVolumes(requireRoot());
  return unwrap(res, 'getVolumes');
}

/**
 * Point an NCode book's capture at a volume. Volume 1 clears the entry.
 * @param {number} ncodeBook
 * @param {number} volume
 */
export async function setActiveVolume(ncodeBook, volume) {
  const backend = getBackend();
  const res = await backend.setActiveVolume(requireRoot(), ncodeBook, volume);
  return unwrap(res, 'setActiveVolume');
}

/* ============================================================
 *  Page orientation
 * ============================================================ */

/**
 * The orientation sidecar, raw: `{ version, pages: { "<bookKey>/<pageId>": rotation } }`.
 * Run it through `normalizeOrientations()` (lib/page-orientation.js) before use.
 * An absent or unreadable file reads as `{ pages: {} }` — every page portrait.
 */
export async function getOrientation() {
  const backend = getBackend();
  const res = await backend.getOrientation(requireRoot());
  return unwrap(res, 'getOrientation');
}

/**
 * Record a page's display rotation (0 clears it). Display-only: never touches
 * the PageDoc.
 * @param {string} book  book key, "388" or "388v2"
 * @param {string} pageId  "12" or "151b"
 * @param {0|90|180|270} rotation
 */
export async function setOrientation(book, pageId, rotation) {
  const backend = getBackend();
  const res = await backend.setOrientation(requireRoot(), book, pageId, rotation);
  return unwrap(res, 'setOrientation');
}

/* ============================================================
 *  Page tags
 * ============================================================ */

/**
 * The tags sidecar, raw: `{ version, pages, dismissed, info, blocks, state }`, where state is
 * 'missing' | 'ok' | 'corrupt' | 'newer'. Run it through `normalizeTagsFile()`
 * (lib/tags.js) before use. Never touches a PageDoc.
 */
export async function getTags() {
  const backend = getBackend();
  const res = await backend.getTags(requireRoot());
  return unwrap(res, 'getTags');
}

/**
 * Apply per-page changes to the tags sidecar in one locked write:
 * `{ pages?: { "<bookKey>/<pageId>": tags[] | null }, dismissed?: {...},
 *    info?: { "<tag>": record | null },
 *    blocks?: { "<bookKey>/<pageId>": { "<tag>": { add, remove } } | null } }`
 * (info: v3.22.0, lib/tags.js normalizeTagInfo; blocks: v3.23.0, block-scope corrections).
 * Tags must already be normalized (lib/tags.js). Resolves `{ replacedCorrupt }`.
 */
export async function patchTags(patch) {
  const backend = getBackend();
  const res = await backend.patchTags(requireRoot(), patch);
  return unwrap(res, 'patchTags');
}

/* ============================================================
 *  Retimed strokes (v3.6.0)
 * ============================================================ */

/**
 * The retimed sidecar: `{ version, pages: { "<ncodeBook>/<page>": { "s<penId>": "s<idNow>" } }, state }`.
 * Never touches a PageDoc.
 */
export async function getRetimed() {
  const backend = getBackend();
  const res = await backend.getRetimed(requireRoot());
  return unwrap(res, 'getRetimed');
}

/**
 * Record retimes before the page save that applies them:
 * `[{ page: "388/41", from: "s<old>", to: "s<new>" }]`. Resolves the file as written.
 */
export async function recordRetimes(entries) {
  const backend = getBackend();
  const res = await backend.recordRetimes(requireRoot(), entries);
  return unwrap(res, 'recordRetimes');
}
