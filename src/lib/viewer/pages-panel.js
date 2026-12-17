/**
 * pages-panel: the rows of the Library's pages panel (docs/style-refresh/FIELD-BOOK-SPEC.md, slice 4), one per page of
 * the open notebook. Pure, and from what a scan already holds: the metadata-only records, the capture-date index and
 * the tags. No page is read, so a notebook of several hundred pages costs one pass over its records.
 *
 * Tested in `src/lib/__tests__/pages-panel.test.js`.
 */
import { pageIdOf } from './page-reader.js';
import { isToRelink } from '../library-contents.js';
import { dayLabel } from '../timeline.js';
import { tagTypeOf, tagLabel, tagKey, infoOf, isPlaceholderProject } from '../tags.js';
import { taskStateOf } from '../tasks.js';
import { plural } from '../plural.js';

/** "[sketch] label" in transcriptionText (line-kinds.js lineScanText). */
const KIND_PREFIX_RE = /^\[[a-z][\w-]*\] /;

/**
 * A page's title: its first transcript line with words. A drawing's label only when there is no text line at all.
 * Reads no further into the text than it has to.
 * @param {string} text  a record's `transcriptionText`
 */
export function pageTitleFromText(text) {
  const s = typeof text === 'string' ? text : '';
  let label = '';
  for (let at = 0; at <= s.length; ) {
    const nl = s.indexOf('\n', at);
    const end = nl < 0 ? s.length : nl;
    const line = s.slice(at, end).trim();
    if (line && !KIND_PREFIX_RE.test(line)) return line;
    if (line && !label) label = line.replace(KIND_PREFIX_RE, '').trim();
    at = end + 1;
  }
  return label;
}

/** The same from a PageDoc's transcript lines (the open page, which may be newer than its record). */
export function pageTitleOf(lines) {
  let label = '';
  for (const l of lines || []) {
    const t = String((l && l.text) || '').trim();
    if (!t) continue;
    if (!l.kind) return t;
    if (!label) label = t;
  }
  return label;
}

/** A page's tags in reading order: `{ projects, people, topics }`, each `{ tag, label, name }` (name: a project's). */
export function tagsByType(tags, info) {
  const out = { projects: [], people: [], topics: [] };
  for (const tag of tags || []) {
    const type = tagTypeOf(tag, info);
    const item = { tag, label: tagLabel(tag, info), name: '' };
    if (type === 'project') out.projects.push({ ...item, name: (infoOf(info, tag) || {}).name || '' });
    else (type === 'person' ? out.people : out.topics).push(item);
  }
  // PRELIMINARY after the numbers, as everywhere.
  out.projects.sort((a, b) => Number(isPlaceholderProject(a.tag)) - Number(isPlaceholderProject(b.tag)));
  return out;
}

/** "3 TODO, 1 WAITING, 2 sketches", or ''. */
export function rowCounts(record) {
  let todo = 0;
  let waiting = 0;
  for (const t of (record && record.tasks) || []) {
    const s = taskStateOf(t);
    if (s === 'todo') todo++;
    else if (s === 'waiting') waiting++;
  }
  const sketches = ((record && record.sketches) || []).length;
  return [todo && `${todo} TODO`, waiting && `${waiting} WAITING`, sketches && `${sketches} ${plural(sketches, 'sketch', 'sketches')}`]
    .filter(Boolean).join(', ');
}

/**
 * One row per page, newest first: the notebook's page order reversed, so the two pages of a spread stay next to each
 * other.
 * @param {Array<object>} records  `pagesByBook[book]` (page order)
 * @param {string} book
 * @param {{ timeline?: object|null, dates?: Map<string, {last: string}>, pageTags?: Record<string, string[]>,
 *           info?: object, now?: number }} ctx
 * @returns {Array<{ pageId: string, title: string, transcribed: boolean, toRelink: boolean, day: string|null,
 *   written: string, projects: Array<{tag: string, label: string, name: string}>, counts: string, strokes: number }>}
 */
export function pagePanelRows(records, book, { timeline = null, dates = null, pageTags = {}, info = {}, now = Date.now() } = {}) {
  const rows = [];
  for (let i = (records || []).length - 1; i >= 0; i--) {
    const r = records[i];
    const pageId = pageIdOf(r);
    const key = tagKey(book, pageId);
    const d = dates && dates.get(key);
    const transcribed = !!r.transcribed;
    rows.push({
      pageId,
      title: transcribed ? pageTitleFromText(r.transcriptionText) : '',
      transcribed,
      toRelink: isToRelink(timeline, book, pageId, transcribed),
      day: d ? d.last : null,
      written: d ? dayLabel(d.last, { weekday: 'short', month: 'short', day: 'numeric' }, now) : '',
      projects: tagsByType((key && pageTags[key]) || [], info).projects,
      counts: rowCounts(r),
      strokes: r.strokeCount || 0
    });
  }
  return rows;
}
