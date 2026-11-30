/**
 * activity-log.js: the Activity log's pure rules (v4.0.0, V4-15).
 *
 * The log (stores/ui.js `logMessages`, newest first) keeps MAX_LOG_ENTRIES entries; each entry has a
 * rising `seq`. The ⚙ button shows a red dot while there are errors newer than the last time the log
 * was looked at (`seenSeq`: the newest seq on screen when the log was opened).
 */

/** How many entries the log keeps (was 50 until v4.0.0). */
export const MAX_LOG_ENTRIES = 300;

/**
 * The log with one entry added at the front, capped.
 * @param {Array<object>} entries  newest first
 * @param {object} entry
 * @param {number} [max]
 */
export function appendLogEntry(entries, entry, max = MAX_LOG_ENTRIES) {
  const next = [entry, ...(Array.isArray(entries) ? entries : [])];
  return next.length > max ? next.slice(0, Math.max(0, max)) : next;
}

/**
 * Errors logged after the log was last seen.
 * @param {Array<{ level: string, seq?: number }>} entries
 * @param {number} seenSeq  the newest seq when the log was last opened (0: never)
 */
export function unreadErrorCount(entries, seenSeq = 0) {
  let n = 0;
  for (const e of entries || []) {
    if (e && e.level === 'error' && Number(e.seq) > seenSeq) n++;
  }
  return n;
}

/** The newest seq in the log (0 when empty): what "seen" moves to when the log is opened. */
export function newestSeq(entries) {
  let max = 0;
  for (const e of entries || []) if (e && Number(e.seq) > max) max = Number(e.seq);
  return max;
}

/** Errors and warnings: what the log is usually opened for (the Settings section's status). */
export function problemCount(entries) {
  return (entries || []).filter((e) => e && (e.level === 'error' || e.level === 'warning')).length;
}
