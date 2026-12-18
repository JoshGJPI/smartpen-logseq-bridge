/**
 * settings-sections.js: the Settings modal's sections and their one-line status (v4.0.0, V4-16, D5).
 *
 * Settings was a 400 px popover of folding sections; it is a modal with a section list on the left
 * (each with its status, so a section not on screen still says whether it is set) and the section on
 * the right. The section last shown is remembered per viewer.
 */
import { plural } from './plural.js';

export const SETTINGS_SECTION_KEY = 'smartpen-settings-section';

/** In list order. `title` (when given) heads the section's pane; else `label`. */
export const SETTINGS_SECTIONS = [
  { id: 'pen', label: 'Pen' },
  { id: 'notebooks', label: 'Notebooks' },
  { id: 'data', label: 'Data folder' },
  { id: 'handwriting', label: 'Handwriting', title: 'Handwriting recognition' },
  { id: 'logseq', label: 'LogSeq export' },
  { id: 'claude', label: 'Claude' },
  { id: 'display', label: 'Display' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'log', label: 'Activity log' }
];

const IDS = new Set(SETTINGS_SECTIONS.map((s) => s.id));

/** A stored or requested section id; anything unknown (or nothing) is the first section. */
export function parseSettingsSection(raw) {
  return IDS.has(raw) ? raw : SETTINGS_SECTIONS[0].id;
}

/** The last path segment: "C:\\x\\stroke-data" → "stroke-data". */
export function folderName(path) {
  return String(path || '').split(/[\\/]/).filter(Boolean).pop() || '';
}

/**
 * Each section's status line and whether it warns.
 * @param {object} s
 * @param {string} [s.penName]  the remembered pen's name, '' for none
 * @param {number} [s.notebooks]  notebooks known
 * @param {boolean} [s.dataReady]  @param {string} [s.dataRoot]
 * @param {boolean} [s.keysSet]  MyScript keys present
 * @param {boolean} [s.graphReady]  @param {string} [s.graphRoot]
 * @param {boolean} [s.claudeEdits]  "Allow Claude to edit transcripts"
 * @param {boolean} [s.claudeProjects]  "Allow Claude to fill in project details" (v4.11.0)
 * @param {string} [s.pressureInk]  the Pressure ink preset's name, '' when custom
 * @param {string} [s.theme]  the background color's name
 * @param {number} [s.duplicates]  duplicate strokes found
 * @param {number} [s.problems]  errors + warnings in the log
 * @param {number} [s.unread]  errors since the log was last opened
 * @returns {Record<string, { text: string, warn: boolean }>}
 */
function claudeStatus(s) {
  if (s.claudeEdits && s.claudeProjects) return 'on · transcripts + projects';
  if (s.claudeEdits) return 'on · edits allowed';
  if (s.claudeProjects) return 'on · project details';
  return 'off · read-only';
}

export function sectionStatuses(s = {}) {
  const n = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
  const notebooks = n(s.notebooks);
  const dup = n(s.duplicates);
  const problems = n(s.problems);
  const unread = n(s.unread);
  const graph = folderName(s.graphRoot);
  return {
    pen: { text: s.penName ? `remembers ${s.penName}` : 'no pen remembered', warn: false },
    notebooks: { text: notebooks ? `${notebooks} ${plural(notebooks, 'notebook')}` : 'none yet', warn: false },
    data: s.dataReady
      ? { text: folderName(s.dataRoot) || 'ready', warn: false }
      : { text: s.dataRoot ? 'not reachable' : 'not set', warn: true },
    handwriting: s.keysSet ? { text: '✓ keys set', warn: false } : { text: 'keys needed', warn: true },
    logseq: { text: s.graphReady && graph ? graph : 'not set', warn: false },
    claude: { text: claudeStatus(s), warn: false },
    display: { text: `${s.theme ? `${s.theme} · ` : ''}Pressure ink: ${s.pressureInk || 'custom'}`, warn: false },
    maintenance: dup ? { text: `${dup} duplicate ${plural(dup, 'stroke')}`, warn: true } : { text: '', warn: false },
    log: unread
      ? { text: `${unread} new ${plural(unread, 'error')}`, warn: true }
      : { text: problems ? `${problems} ${plural(problems, 'problem')}` : '', warn: false }
  };
}
