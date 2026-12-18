/**
 * How the Timeline names a project (v5.1.0): by its NUMBER (the default, what Josh reads by) or by its NAME
 * (`_tags.json` info `name`), never both. The choice lives in View ▾ (stores/project-label.js); TagChip asks
 * `projectChipText()` for the words and the tooltip. A project with no name shows its number either way, and
 * PRELIMINARY, people and topics never change.
 */

import { isProjectTag, infoOf } from './tags.js';

export const PROJECT_LABELS = Object.freeze([
  { id: 'number', label: 'Number', title: 'Show each project by its number' },
  { id: 'name', label: 'Name', title: 'Show each project by its name (its number when it has none)' }
]);

export const DEFAULT_PROJECT_LABEL = 'number';

/** A stored value read back: 'number' | 'name', anything else the default. */
export function parseProjectLabel(raw) {
  return raw === 'name' || raw === 'number' ? raw : DEFAULT_PROJECT_LABEL;
}

/** A project number's stored name, trimmed, or ''. */
export function projectName(tag, info) {
  if (!isProjectTag(tag)) return '';
  const name = infoOf(info, tag).name;
  return typeof name === 'string' ? name.trim() : '';
}

/**
 * What a project chip shows under `mode`, or null when the tag is no project number (the chip keeps its own label).
 * `named` says the chip holds a name rather than the number; `title` always carries both, so whichever is hidden
 * is one hover away: "2206-017 · Port Lavaca & Gonzales", or the bare number when there is no name.
 * @param {string} tag
 * @param {Record<string, object>} info
 * @param {'number'|'name'} mode
 * @returns {{ text: string, named: boolean, title: string } | null}
 */
export function projectChipText(tag, info, mode) {
  if (!isProjectTag(tag)) return null;
  const name = projectName(tag, info);
  const title = name ? `${tag} · ${name}` : tag;
  if (mode === 'name' && name) return { text: name, named: true, title };
  return { text: tag, named: false, title };
}
