/**
 * mcp-tag-details — Claude's set_tag_details applied by the app (v4.11.0,
 * docs/MCP-WRITE-SPEC.md "Project details"). Main hands the request to
 * stores/mcp-edits.js handleRequest, which sends `action: 'tag-details'` here.
 *
 * Only while Settings → Claude → "Allow Claude to fill in project details" is
 * on, and only for the app's own data folder. The plan is lib/mcp-tag-details.js;
 * the write is stores/tags.js setTagInfo(), the Manage tags Details write (one
 * `_tags.json` patch, rolled back on failure), with the shared toast's Undo.
 * Never a PageDoc write, never a page's tag list, never a type.
 */
import { get } from 'svelte/store';
import { dataRoot, dataFolderReady, allowClaudeProjectDetails } from './settings.js';
import { pageTags, tagInfo, setTagInfo } from './tags.js';
import { log } from './ui.js';
import { editRefusal } from '$lib/mcp-edits.js';
import { planTagDetails, describeTagDetails } from '$lib/mcp-tag-details.js';

const refuse = (error) => ({ ok: false, error });

/**
 * @param {{ tag: string, details: object, dry_run: boolean, data_root: string }} req
 * @returns {Promise<{ ok: boolean, text?: string, error?: string, dry_run?: boolean }>}
 */
export async function runTagDetails(req) {
  if (!get(allowClaudeProjectDetails)) {
    return refuse('Claude can\'t fill in project details: ask Josh to turn on Settings → Claude → "Allow Claude to fill in project details"');
  }
  // Only the folder checks apply: no page is involved.
  const why = editRefusal({ appRoot: get(dataRoot), folderReady: get(dataFolderReady), requestRoot: req.data_root });
  if (why) return refuse(why);

  const plan = planTagDetails({ tag: req.tag, details: req.details, pages: get(pageTags), info: get(tagInfo) });
  if (!plan.ok) return refuse(plan.error);
  const dryRun = req.dry_run !== false;
  if (dryRun || !plan.changed.length) {
    return { ok: true, dry_run: dryRun, text: describeTagDetails(plan, { dryRun }) };
  }

  const what = `Claude set ${plan.tag}'s details: ${plan.changed.join(', ')}`;
  const record = Object.keys(plan.after).length ? plan.after : null;
  const saved = await setTagInfo(plan.tag, record, { undoLabel: what, toast: true });
  if (!saved) return refuse(`Could not save ${plan.tag}'s details; nothing changed (see the app's Activity Log)`);
  log(what, 'success');
  return { ok: true, dry_run: false, text: describeTagDetails(plan, { dryRun: false }) };
}
