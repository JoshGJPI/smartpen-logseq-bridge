/** The name of a Tasks view group, said the same way in its head and in the jump list. */
import { NO_PROJECT } from '$lib/tasks.js';
import { tagLabel } from '$lib/tags.js';
import { dayStart } from '$lib/timeline.js';
import { notebookName } from '$utils/formatting.js';

/**
 * @param {{ id: string, kind: string, label: string }} g  a groupTaskRows() group
 * @param {{ info?: object, aliases?: object, short?: boolean }} [ctx]  `short`: a day as "Wed, Dec 16"
 */
export function taskGroupLabel(g, { info = {}, aliases = {}, short = false } = {}) {
  if (g.kind === 'book') return notebookName(g.id, aliases);
  if ((g.kind === 'person' || g.kind === 'project') && g.id) return tagLabel(g.id, info);
  if (g.kind === 'date' && g.id) {
    const d = dayStart(g.id);
    if (!d) return g.id;
    const width = short ? 'short' : 'long';
    const year = short && d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' };
    return d.toLocaleDateString('en-US', { weekday: width, month: width, day: 'numeric', ...year });
  }
  return g.label === NO_PROJECT ? 'No project number' : g.label;
}
