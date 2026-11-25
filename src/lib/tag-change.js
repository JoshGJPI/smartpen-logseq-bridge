/**
 * tag-change.js: what a page-tag change did, for its toast and Undo (v3.31.0, V4-09).
 *
 * Every page-tag change (a chip's ×, the tag input, bulk add / remove, Tag all, Dismiss all, Mentioned's
 * Tag page) now gets an Undo label, shown in the shared toast. Counts are of the pages that actually
 * changed ("Added Tom to 2 pages · 3 already had it"), and a tag leaving a page names the block
 * corrections ("Tag this block…" roots) that go with it. Pure: page and tag names come from the caller.
 */

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Count of hand corrections (add + remove ids) of `tag` on page `key` in a blocks map. */
function correctionCount(blocks, key, tag) {
  const e = blocks && blocks[key] && blocks[key][tag];
  return e ? (e.add || []).length + (e.remove || []).length : 0;
}

/**
 * Describe the difference between two page-tag maps.
 * @param {object} prevPages  { pageKey: [tags] } before
 * @param {object} nextPages  after
 * @param {{ prevBlocks?: object, nextBlocks?: object, targeted?: string[]|null,
 *   tagName?: (tag: string) => string, pageName?: (key: string) => string }} [opts]
 *   targeted: the pages an add / remove was asked of, for "· 3 already had it"
 * @returns {{ label: string|null, changed: number, added: number, removed: number, corrections: number }}
 *   changed: pages whose list changed; corrections: block corrections dropped with a removed tag
 */
export function tagChangeSummary(prevPages = {}, nextPages = {}, {
  prevBlocks = {}, nextBlocks = {}, targeted = null, tagName = (t) => t, pageName = (k) => k
} = {}) {
  const adds = new Map();      // tag → [keys]
  const removes = new Map();
  let changed = 0;
  const keys = new Set([...Object.keys(prevPages || {}), ...Object.keys(nextPages || {})]);
  for (const key of keys) {
    const before = new Set((prevPages && prevPages[key]) || []);
    const after = new Set((nextPages && nextPages[key]) || []);
    let touched = false;
    for (const t of after) if (!before.has(t)) { (adds.get(t) || adds.set(t, []).get(t)).push(key); touched = true; }
    for (const t of before) if (!after.has(t)) { (removes.get(t) || removes.set(t, []).get(t)).push(key); touched = true; }
    if (touched) changed++;
  }
  let corrections = 0;
  const parts = [];
  const where = (list) => (list.length === 1 ? pageName(list[0]) : plural(list.length, 'page', 'pages'));
  for (const [t, list] of adds) {
    let s = `Added ${tagName(t)} to ${where(list)}`;
    if (targeted) {
      const already = targeted.filter((k) => ((prevPages && prevPages[k]) || []).includes(t)).length;
      if (already) s += ` · ${already} already had it`;
    }
    parts.push(s);
  }
  for (const [t, list] of removes) {
    let n = 0;
    for (const k of list) if (!correctionCount(nextBlocks, k, t)) n += correctionCount(prevBlocks, k, t);
    corrections += n;
    let s = `Removed ${tagName(t)} from ${where(list)}`;
    if (n) s += ` and its ${plural(n, 'block correction', 'block corrections')}`;
    parts.push(s);
  }
  let addedCount = 0;
  for (const l of adds.values()) addedCount += l.length;
  let removedCount = 0;
  for (const l of removes.values()) removedCount += l.length;
  // An add asked only of pages that already had the tag: say so rather than nothing.
  if (!parts.length && targeted && targeted.length) {
    return { label: null, changed: 0, added: 0, removed: 0, corrections: 0 };
  }
  return { label: parts.length ? parts.join('; ') : null, changed, added: addedCount, removed: removedCount, corrections };
}

/** "Dismissed P2026-141 on 3 pages" for a dismissal's toast. */
export function dismissLabel(tagName, keys, pageName = (k) => k) {
  const list = keys || [];
  return `Dismissed ${tagName} on ${list.length === 1 ? pageName(list[0]) : plural(list.length, 'page', 'pages')}`;
}

/** The pages of `keys` a tag isn't on yet (a bulk add or Tag all counts only these). */
export function keysWithout(pages, keys, tag) {
  return (keys || []).filter((k) => !((pages && pages[k]) || []).includes(tag));
}
