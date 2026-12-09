/**
 * write-tools — edit_transcript and undo_transcript_edit (v3.18.0), set_tag_details (v4.11.0). Registered
 * only when the server starts with SMARTPEN_MCP_WRITES=1. They never touch a
 * file: each call is forwarded to the running app (core/app-client.js), which
 * checks it, saves through its own write path and refreshes its views. The data
 * folder this server reads is sent along so the app can refuse a mismatch.
 */
import { requireBookKey, requirePageId } from './paths.js';
import { postToApp, AppError } from './app-client.js';

const text = (t) => ({ type: 'text', text: t });
const fail = (msg) => ({ content: [text(`Error: ${msg}`)], isError: true });

/**
 * @param {string} root  the data folder this server reads
 * @param {{ post?: typeof postToApp }} [opts]  `post` is replaced in tests
 */
export function createWriteTools(root, { post = postToApp } = {}) {
  async function call(body) {
    let r;
    try {
      r = await post({ ...body, data_root: root });
    } catch (e) {
      if (e instanceof AppError) return fail(e.message);
      throw e;
    }
    if (!r.ok) return fail(r.error || 'The app refused the edit');
    return { content: [text(r.text || 'Done')] };
  }

  const tools = {
    edit_transcript(args) {
      const book = requireBookKey(args.book);
      const page = requirePageId(args.page);
      const dryRun = args.dry_run !== false;
      return call({
        action: 'edit', book, page, edits: args.edits, dry_run: dryRun,
        ...(args.revision != null ? { revision: String(args.revision) } : {}),
      });
    },
    undo_transcript_edit(args) {
      return call({ action: 'undo', book: requireBookKey(args.book), page: requirePageId(args.page) });
    },
    // v4.11.0: a project's details (name, client, active, job, aliases, note), through the app's Manage tags write.
    set_tag_details(args) {
      if (typeof args.tag !== 'string' || !args.tag.trim()) throw new Error('tag is required: a project number such as 2327-018');
      if (!args.details || typeof args.details !== 'object' || Array.isArray(args.details)) throw new Error('details must be an object');
      return call({ action: 'tag-details', tag: args.tag.trim(), details: args.details, dry_run: args.dry_run !== false });
    },
  };
  // As in tools.js: a bad book or page is a tool error, not a thrown one.
  return Object.fromEntries(Object.entries(tools).map(([name, fn]) => [name, async (args = {}) => {
    try { return await fn(args || {}); } catch (e) { return fail(e.message); }
  }]));
}
