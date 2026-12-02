/**
 * tag-merge — the tag page's Merge into… (v4.7.0) as pure functions: which tags
 * a tag can be merged into, in the order the picker lists them, and what the
 * confirm says. The merge itself is stores/tags.js `mergeTags()` (one
 * `_tags.json` write: pages, details and block corrections together), the same
 * as Manage tags. Pure: no DOM, no stores.
 *
 * Tested in `src/lib/__tests__/tag-merge.test.js`.
 */

import { tagTypeOf, tagLabel, infoOf, isPlaceholderProject, renameRefused, renameTagInfo } from './tags.js';
import { plural } from './plural.js';

const TYPE_ORDER = ['project', 'person', 'topic'];
export const MERGE_GROUP_NAMES = { project: 'Projects', person: 'People', topic: 'Topics' };

/** Can this tag be merged into another at all? Never PRELIMINARY (built in). */
export function canMergeFrom(tag) {
  return !!tag && !isPlaceholderProject(tag);
}

/**
 * The tags `from` can be merged into, grouped by type (Projects, People,
 * Topics), each group by label, any case. Never `from` itself or PRELIMINARY.
 * A proposal whose details say which job it became lists that job first, in
 * its own "Became job" group, when the job is a tag.
 * @param {string} from
 * @param {string[]} tags  every tag (on a page, or with details only)
 * @param {Record<string, object>} info
 * @returns {{type: string, name: string, tags: {tag: string, label: string}[]}[]}  empty groups left out
 */
export function mergeTargetGroups(from, tags, info) {
  if (!canMergeFrom(from)) return [];
  const groups = new Map(TYPE_ORDER.map((t) => [t, []]));
  for (const tag of new Set(tags || [])) {
    if (!tag || tag === from || renameRefused(from, tag)) continue;
    groups.get(tagTypeOf(tag, info)).push({ tag, label: tagLabel(tag, info) });
  }
  // A proposal's "Became job" (its info `job`), when that tag exists, is listed first on its own (v4.7.0).
  const job = infoOf(info, from).job;
  const first = [];
  if (job && job !== from) {
    const list = groups.get('project');
    const at = list.findIndex((t) => t.tag === job);
    if (at >= 0) first.push({ type: 'became', name: 'Became job', tags: list.splice(at, 1) });
  }
  return first.concat(TYPE_ORDER
    .map((type) => ({
      type,
      name: MERGE_GROUP_NAMES[type],
      tags: groups.get(type).sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }) || a.tag.localeCompare(b.tag))
    }))
    .filter((g) => g.tags.length));
}

/**
 * The confirm for merging `from` into `into`: names are labels (never raw
 * keys), the page count is `from`'s, and it names what `into` will also answer
 * to, read from lib/tags.js `renameTagInfo()` itself (the target's fields stay;
 * the source's display name, aliases and, for a person or a project number, its
 * key join the target's aliases), so the text never drifts from the write.
 */
export function mergeConfirmText(from, into, info, pages) {
  const f = tagLabel(from, info);
  const t = tagLabel(into, info);
  const n = Number(pages) || 0;
  const before = infoOf(info, into).aliases || [];
  const after = infoOf(renameTagInfo(info, from, into, true), into).aliases || [];
  const gained = after.slice(before.length);
  const parts = [`${n} ${plural(n, 'page')} relabelled “${t}”; “${f}” is removed.`];
  if (gained.length) parts.push(`“${t}” also answers to ${gained.map((a) => `“${a}”`).join(', ')}.`);
  if (Object.keys(infoOf(info, into)).length && Object.keys(infoOf(info, from)).length) {
    parts.push(`Its own details are kept.`);
  }
  return { title: `Merge “${f}” into “${t}”?`, message: parts.join(' ') };
}
