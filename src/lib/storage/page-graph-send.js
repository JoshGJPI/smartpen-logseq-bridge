/**
 * page-graph-send.js - Send one whole saved page to the LogSeq graph (PageCard's
 * "Send to LogSeq"): the backfill path for pages captured before selective export
 * existed. Additive and transcript-free, same as the selection export from the
 * canvas. Pure of UI: results go to the `log` callback; `ready` is the graph-folder flag.
 */
import { getPage } from './local-store.js';
import { exportPageDocToGraph } from './graph-export.js';

export async function sendPageToGraph({ book, pageRef, name, ready, log }) {
  if (!ready) {
    log('No LogSeq graph folder set: choose one in Settings → LogSeq export', 'warning');
    return;
  }
  try {
    const doc = await getPage(book, pageRef);
    if (!doc) {
      log(`Could not read ${name}`, 'error');
      return;
    }

    const r = await exportPageDocToGraph(book, pageRef, doc);
    if (!r.success) {
      log(`Send to LogSeq failed for ${name}: ${r.error}`, 'error');
      return;
    }

    const dupNote = r.duplicates > 0 ? `, ${r.duplicates} already published` : '';
    log(
      `Sent ${name} to LogSeq: +${r.added} stroke(s)${dupNote}, ${r.total} total on the page`,
      r.added > 0 ? 'success' : 'info'
    );
  } catch (err) {
    log(`Send to LogSeq failed: ${err.message}`, 'error');
  }
}
