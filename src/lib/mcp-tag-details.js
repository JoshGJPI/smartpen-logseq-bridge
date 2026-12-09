/**
 * mcp-tag-details — Claude filling in a project's details (v4.11.0,
 * docs/MCP-WRITE-SPEC.md "Project details"). Pure: plans the change the MCP's
 * set_tag_details asks for; stores/mcp-tag-details.js applies it through
 * stores/tags.js setTagInfo(), the Manage tags Details write.
 *
 * Projects only: a job (2327-018) or proposal (P2026-141) number that is
 * already a tag in the app (on a page, or with details of its own). Claude
 * never types a tag (people, topics), never touches PRELIMINARY, never puts a
 * tag on a page and never makes up a number.
 *
 * `details` is a partial record: a field given replaces the stored one, null
 * clears it, a field left out is kept. `aliases` replaces the whole list.
 */
import {
  normalizeTag, isProjectTag, isPlaceholderProject, projectKind, normalizeTagInfo, infoOf, tagExists,
  MAX_INFO_TEXT, MAX_INFO_NOTE, MAX_ALIASES
} from './tags.js';

export const TAG_DETAIL_FIELDS = ['name', 'client', 'active', 'job', 'aliases', 'note'];
const TEXT_FIELDS = ['name', 'client', 'note'];

const fail = (error) => ({ ok: false, error });
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The details argument checked field by field; an error string, or null. */
function detailsError(details, tag) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return 'details must be an object';
  const keys = Object.keys(details);
  if (!keys.length) return `details is empty: give at least one of ${TAG_DETAIL_FIELDS.join(', ')}`;
  const unknown = keys.filter((k) => !TAG_DETAIL_FIELDS.includes(k));
  if (unknown.length) return `Unknown field(s) ${unknown.join(', ')}: a project's details are ${TAG_DETAIL_FIELDS.join(', ')}`;
  for (const k of keys) {
    const v = details[k];
    if (v === null) continue;
    if (TEXT_FIELDS.includes(k) && typeof v !== 'string') return `${k} must be a string (or null to clear it)`;
    if (k === 'active' && typeof v !== 'boolean') return 'active must be true or false (or null to clear it)';
    if (k === 'aliases' && (!Array.isArray(v) || v.some((a) => typeof a !== 'string'))) {
      return 'aliases must be a list of strings (or null to clear it)';
    }
    if (k === 'job') {
      if (projectKind(tag) !== 'proposal') return `${tag} is a job number; only a proposal has a job`;
      if (typeof v !== 'string' || projectKind(normalizeTag(v)) !== 'job') {
        return `job must be a job number like 2327-018 (or null to clear it), not "${v}"`;
      }
    }
  }
  return null;
}

/**
 * Plan one set_tag_details request.
 * @param {{ tag: string, details: object, pages: object, info: object }} req
 *   pages / info: the app's `_tags.json` maps as the stores hold them
 * @returns {{ ok: false, error: string } | { ok: true, tag: string, before: object, after: object,
 *   changed: string[], clipped: string[] }}
 */
export function planTagDetails({ tag, details, pages = {}, info = {} }) {
  const raw = String(tag ?? '').trim();
  const t = normalizeTag(raw);
  if (!t) return fail('tag is required: a project number such as 2327-018 or P2026-141');
  if (isPlaceholderProject(t)) return fail('PRELIMINARY\'s details are kept in the app only');
  if (!isProjectTag(t)) {
    return fail(`"${raw}" is not a project number; only a project's details (job 2327-018, proposal P2026-141) can be set from Claude`);
  }
  if (!tagExists(pages, t) && !Object.prototype.hasOwnProperty.call(info || {}, t)) {
    return fail(`${t} is not a tag in the app (on no page and without details). Tag a page with it in the app first`);
  }
  const why = detailsError(details, t);
  if (why) return fail(why);

  const before = { ...infoOf(info, t) };
  const merged = { ...before };
  for (const [k, v] of Object.entries(details)) {
    if (v === null) delete merged[k];
    else merged[k] = k === 'job' ? normalizeTag(v) : v;
  }
  const after = normalizeTagInfo(t, merged) || {};
  const changed = TAG_DETAIL_FIELDS.filter((k) => !same(before[k], after[k]));
  // A value given but stored shorter (80 characters, 500 for a note, 20 aliases).
  const tooLong = (s, max) => s.replace(/\s+/g, ' ').trim().length > max;
  const clipped = Object.entries(details).filter(([k, v]) => {
    if (v === null) return false;
    if (k === 'name' || k === 'client') return tooLong(v, MAX_INFO_TEXT);
    if (k === 'note') return v.trim().length > MAX_INFO_NOTE;
    if (k === 'aliases') return v.length > MAX_ALIASES || v.some((a) => tooLong(a, MAX_INFO_TEXT));
    return false;
  }).map(([k]) => k);
  return { ok: true, tag: t, before, after, changed, clipped };
}

/** One record as the MCP prints it. */
export function formatTagDetails(rec) {
  const keys = TAG_DETAIL_FIELDS.filter((k) => rec[k] !== undefined);
  return keys.length ? JSON.stringify(Object.fromEntries(keys.map((k) => [k, rec[k]]))) : '(no details)';
}

/** The answer the MCP shows for a plan, dry run or applied. */
export function describeTagDetails(plan, { dryRun }) {
  const clip = plan.clipped.length ? `\nShortened to fit: ${plan.clipped.join(', ')}.` : '';
  if (!plan.changed.length) return `${plan.tag}: nothing to change; the details are already ${formatTagDetails(plan.after)}.`;
  const head = dryRun
    ? `Dry run for ${plan.tag} (${plan.changed.join(', ')}); nothing saved. Apply with dry_run: false after Josh has said yes.`
    : `Saved ${plan.tag}'s details (${plan.changed.join(', ')}). Josh can undo it from the app's message.`;
  return `${head}${clip}\nBefore: ${formatTagDetails(plan.before)}\nAfter:  ${formatTagDetails(plan.after)}`;
}
