/**
 * activity-log-view.js: what the Activity log dialog shows (v4.0.0, V4-14; split out of
 * ActivityLogDialog). The log's own rules (size, unread errors) are in activity-log.js.
 */

/** The level filters, in button order. */
export const LOG_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'error', label: 'Errors' },
  { id: 'warning', label: 'Warnings' },
  { id: 'success', label: 'Success' },
  { id: 'info', label: 'Info' }
];

/** Entries per level, plus `all`. */
export function levelCounts(entries) {
  const counts = { all: 0 };
  for (const e of entries || []) {
    if (!e) continue;
    counts.all += 1;
    counts[e.level] = (counts[e.level] || 0) + 1;
  }
  return counts;
}

/** The entries one filter shows (newest first, as stored). */
export function filterLog(entries, filter = 'all') {
  const list = entries || [];
  return filter === 'all' ? list : list.filter((e) => e && e.level === filter);
}

/** The text Copy puts on the clipboard: oldest first, so a pasted log reads forwards. */
export function logCopyText(entries) {
  return [...(entries || [])].reverse()
    .map((e) => `[${e.time}] ${String(e.level || '').toUpperCase()}: ${e.message}`)
    .join('\n');
}
