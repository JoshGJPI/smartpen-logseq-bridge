/**
 * tag-page-groups — which folding groups are shut on a tag's page (v4.0.0, V4-26).
 *
 * Every tag page leads with Tasks and Blocks side by side, then three folding
 * groups: Sketches, Mentioned, not tagged (people only) and Pages. Which of
 * them are shut is remembered per tag TYPE (project, person, topic), not per
 * tag: closing Pages on one person's page closes it on every person's page.
 * Stored in localStorage (`TAG_PAGE_GROUPS_KEY`) as `{ type: [groupId] }`,
 * the SHUT groups, so a group added later starts open. Pure: no stores, no DOM.
 *
 * Tested in src/lib/__tests__/tag-page-groups.test.js.
 */

export const TAG_PAGE_GROUPS_KEY = 'smartpen-tag-page-groups';

/** The folding groups, in page order. */
export const TAG_PAGE_GROUPS = ['sketches', 'mentioned', 'pages'];

const TYPES = ['project', 'person', 'topic'];

/**
 * A stored value read back: known types only, each a list of known group ids
 * in page order, no repeats. Anything else (corrupt, hand-edited) is dropped.
 * @param {*} raw
 * @returns {Record<string, string[]>}
 */
export function parseTagPageGroups(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const type of TYPES) {
    const list = raw[type];
    if (!Array.isArray(list)) continue;
    const shut = TAG_PAGE_GROUPS.filter((g) => list.includes(g));
    if (shut.length) out[type] = shut;
  }
  return out;
}

/** True when `group` is open on a page of `type` (open unless stored shut; no type = always open). */
export function tagPageGroupOpen(state, type, group) {
  if (!type || !state) return true;
  return !(state[type] || []).includes(group);
}

/** The state with one group of one type folded or unfolded (a new object; unknown ids leave it as it was). */
export function toggleTagPageGroup(state, type, group) {
  const base = parseTagPageGroups(state);
  if (!TYPES.includes(type) || !TAG_PAGE_GROUPS.includes(group)) return base;
  const shut = base[type] || [];
  const next = shut.includes(group) ? shut.filter((g) => g !== group) : [...shut, group];
  return parseTagPageGroups({ ...base, [type]: next });
}
