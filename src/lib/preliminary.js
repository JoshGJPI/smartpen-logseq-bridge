/**
 * preliminary — giving PRELIMINARY blocks their project number (v4.6.0,
 * docs/PRELIMINARY-TAG-PLAN.html D3–D5). Pure: no DOM, no stores, no I/O.
 *
 * PRELIMINARY (lib/tags.js PLACEHOLDER_PROJECT) is a placeholder project:
 * notes are written under it first, in capitals, and given a proposal or job
 * number later from its tag page. Every block still in its scope
 * (lib/tag-scope.js tagBlockEntries) is "to assign" (D3): a number written in
 * the block or tagged on the page only puts that number first in the picker.
 *
 * Assigning (D4) is ONE `_tags.json` patch, through stores/tags.js commit():
 * - the page gets the number tag;
 * - the block's root line becomes the number's root (`blocks` add), unless the
 *   number already covers the whole page there (then the block is already its);
 * - the line stops being a PRELIMINARY root (`blocks` remove).
 * When it is the page's last PRELIMINARY block, the page loses the tag instead
 * (a tag with no roots covers the whole page, tagScope `wholePage`) and the tag
 * is dismissed as a suggestion there, so the capitals in the ink don't offer it
 * again (D7). A whole-page entry adds the number and removes PRELIMINARY.
 * No history is kept: the block simply leaves the PRELIMINARY page.
 *
 * Tested in src/lib/__tests__/preliminary.test.js.
 */

import {
  PLACEHOLDER_PROJECT, isProjectTag, normalizeTag, findProjectNumbers, compareTags, infoOf,
  withPageList, addTagToKeys, withBlockRoot, withoutBlockRoot, dropBlocksForUntagged, blockCorrection
} from './tags.js';
import { tagScope, rootMatcher, tagBlockEntries } from './tag-scope.js';

/** Why an assignment can't be planned. `changed`: the line is no longer a PRELIMINARY root. */
export const ASSIGN_CHANGED = 'changed';
export const ASSIGN_BAD_NUMBER = 'bad-number';
/** What the user is told when the page changed under the click. */
export const ASSIGN_CHANGED_TEXT = 'The page changed. Try again.';

/**
 * The one patch that moves a PRELIMINARY block to a project number.
 *
 * @param {{pages?: object, dismissed?: object, blocks?: object, info?: object}} state  the maps as they are
 * @param {{key: string, wholePage?: boolean, lineId?: string|null, lines?: Array<{id?: string|null, text?: string, indentLevel?: number}>}} entry
 *   `key` the page key; for a block, `lineId` its root line's id and `lines` the page's lines WITH ids
 *   (lib/tag-scope.js scopeLinesOf of a fresh read)
 * @param {string} number  a project number (normalized here)
 * @returns {{error: string} | {pages: object, dismissed: object, blocks: object, number: string, last: boolean,
 *   wholePage: boolean, addedTag: boolean}}
 *   `last`: PRELIMINARY left the page; `addedTag`: the page did not carry the number before
 */
export function assignPlan(state, entry, number) {
  const n = normalizeTag(number);
  if (!isProjectTag(n)) return { error: ASSIGN_BAD_NUMBER };
  const { pages = {}, dismissed = {}, blocks = {}, info = {} } = state || {};
  const key = entry && entry.key;
  const cur = (key && pages[key]) || [];
  if (!key || !cur.includes(PLACEHOLDER_PROJECT)) return { error: ASSIGN_CHANGED };
  const addedTag = !cur.includes(n);
  let nextPages = addTagToKeys(pages, [key], n);
  let nextBlocks = blocks;
  let nextDismissed = dismissed;
  let last = true;

  if (!entry.wholePage) {
    const lines = Array.isArray(entry.lines) ? entry.lines : [];
    const i = lines.findIndex((l) => l && l.id === entry.lineId);
    const scope = tagScope(lines, PLACEHOLDER_PROJECT, { info, correction: blockCorrection(blocks, key, PLACEHOLDER_PROJECT) });
    if (i < 0 || !scope || !scope.roots.includes(i)) return { error: ASSIGN_CHANGED };
    last = scope.roots.length === 1;
    // The number's root, unless the number is already on the page with no root (whole page): the
    // block is in its scope already, and a root would shrink the number to this one block.
    const numScope = addedTag ? null : tagScope(lines, n, { info, correction: blockCorrection(blocks, key, n) });
    if (!numScope || !numScope.wholePage) {
      const byText = !!rootMatcher(n, info)?.(lines[i].text);
      nextBlocks = withBlockRoot(nextBlocks, key, n, entry.lineId, byText);
    }
    if (!last) nextBlocks = withoutBlockRoot(nextBlocks, key, PLACEHOLDER_PROJECT, entry.lineId, scope.matched.includes(i));
  } else if (Array.isArray(entry.lines)) {
    // A whole-page entry read again: if PRELIMINARY has roots now, the page changed.
    const scope = tagScope(entry.lines, PLACEHOLDER_PROJECT, { info, correction: blockCorrection(blocks, key, PLACEHOLDER_PROJECT) });
    if (scope && !scope.wholePage) return { error: ASSIGN_CHANGED };
  }

  if (last) {
    nextPages = withPageList(nextPages, key, (nextPages[key] || []).filter((t) => t !== PLACEHOLDER_PROJECT));
    nextBlocks = dropBlocksForUntagged(nextBlocks, pages, nextPages);
    // Written in capitals on the page: don't suggest it there again (D7). A whole-page entry names it nowhere.
    if (!entry.wholePage) nextDismissed = addTagToKeys(dismissed, [key], PLACEHOLDER_PROJECT);
  }
  return { pages: nextPages, dismissed: nextDismissed, blocks: nextBlocks, number: n, last, wholePage: !!entry.wholePage, addedTag };
}

/* ============================================================
 *  The picker (D5)
 * ============================================================ */

/** A 4-digit client number standing alone in text: "(6014)", "6014 field visit". Not part of a number or date. */
const CLIENT_RE = /(?<![\p{L}\p{N}\-–—/.:])(\d{4})(?![\p{N}\-–—/.:]|\s?[-–—]\s?\d)/gu;

/** 4-digit client numbers written in a text, in order, without repeats. */
export function clientNumbersIn(text) {
  const out = [];
  for (const m of String(text || '').matchAll(CLIENT_RE)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

const fold = (s) => String(s || '').replace(/[‐-―−]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * The picker's groups for one block, in order: Suggested (numbers tagged on the page; numbers
 * written in the block; jobs `####-###` whose client number is written in the block, "(6014)"),
 * Active (details say active), All projects. A typed, well-formed number not in use is offered
 * first as a new tag. `query` filters by number, name or client. Never a number from nowhere:
 * every row is a project tag that exists, a number written in the block, or the typed number.
 *
 * @param {{text?: string, pageTags?: string[], stats?: Array<{tag: string}>, info?: object, query?: string}} ctx
 *   `text` the block's root and lines; `stats` tagStats() rows (and info-only tags)
 * @returns {Array<{id: 'new'|'suggested'|'active'|'all', label: string,
 *   items: Array<{tag: string, why: string, name: string, isNew?: boolean}>}>}  empty groups left out
 */
export function projectChoices({ text = '', pageTags = [], stats = [], info = {}, query = '' } = {}) {
  const known = new Set((stats || []).map((s) => s && s.tag).filter(isProjectTag));
  for (const t of Object.keys(info || {})) if (isProjectTag(t)) known.add(t);
  const nameOf = (t) => infoOf(info, t).name || '';
  const item = (tag, why = '') => ({ tag, why, name: nameOf(tag) });

  const used = new Set();
  const suggested = [];
  const suggest = (tag, why) => {
    if (!isProjectTag(tag) || used.has(tag)) return;
    used.add(tag);
    suggested.push(item(tag, why));
  };
  for (const t of [...(pageTags || [])].filter(isProjectTag).sort(compareTags)) suggest(t, 'Tagged on this page');
  for (const h of findProjectNumbers(text)) suggest(h.tag, 'Written in the block');
  for (const c of clientNumbersIn(text)) {
    for (const t of [...known].filter((k) => k.startsWith(`${c}-`)).sort(compareTags)) suggest(t, `Client ${c} written in the block`);
  }
  const active = [...known].filter((t) => !used.has(t) && infoOf(info, t).active === true).sort(compareTags).map((t) => item(t));
  for (const a of active) used.add(a.tag);
  const all = [...known].filter((t) => !used.has(t)).sort(compareTags).map((t) => item(t));

  const q = fold(query);
  const fits = (it) => !q || fold(it.tag).includes(q) || fold(it.name).includes(q) || fold(infoOf(info, it.tag).client).includes(q);
  const groups = [
    { id: 'suggested', label: 'Suggested', items: suggested.filter(fits) },
    { id: 'active', label: 'Active', items: active.filter(fits) },
    { id: 'all', label: 'All projects', items: all.filter(fits) }
  ];
  const typed = normalizeTag(query);
  if (isProjectTag(typed) && !known.has(typed) && !used.has(typed)) {
    groups.unshift({ id: 'new', label: 'New', items: [{ tag: typed, why: 'New tag: you typed it', name: '', isNew: true }] });
  }
  return groups.filter((g) => g.items.length);
}

/** The text a block offers the picker: its root line and the lines under it. */
export function blockText(entry) {
  if (!entry || entry.wholePage) return '';
  return [entry.rootText, ...(entry.children || []).map((c) => c.text)].filter(Boolean).join('\n');
}

/**
 * The To assign list (D3): every PRELIMINARY block on the pages carrying the tag
 * (tagBlockEntries, every line kept), plus one whole-page entry for each such page with no
 * transcript yet (tagBlockEntries leaves those out; the tag covers the whole page there).
 * Newest first, as tagBlockEntries orders them.
 * @param {Array<object>} records  the scan records carrying the tag
 * @param {{info?: object, blocks?: object, scopeLines?: Map|null, dates?: Map|null}} ctx
 */
export function preliminaryEntriesOf(records, { info = {}, blocks = {}, scopeLines = null, dates = null } = {}) {
  const entries = tagBlockEntries(records, { tag: PLACEHOLDER_PROJECT, info, blocks, scopeLines, dates, maxChildren: Infinity });
  const have = new Set(entries.map((e) => e.key));
  for (const r of records || []) {
    if (!r) continue;
    const key = `${r.book}/${r.pageId != null ? String(r.pageId) : String(r.page)}`;
    if (have.has(key)) continue;
    const when = dates ? dates.get(key) : null;
    entries.push({
      key, record: r, root: 0, rootId: null, rootText: '', children: [], more: 0, wholePage: true, untranscribed: true,
      first: when ? when.first : null, last: when ? when.last : null,
      lastMs: when && Number.isFinite(when.lastMs) ? when.lastMs : null
    });
  }
  return entries.sort((a, b) => {
    if (a.lastMs !== b.lastMs) {
      if (a.lastMs == null) return 1;
      if (b.lastMs == null) return -1;
      return b.lastMs - a.lastMs;
    }
    return a.key < b.key ? -1 : a.key > b.key ? 1 : a.root - b.root;
  });
}
