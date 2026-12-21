/**
 * The Timeline's project label (v5.1.0, lib/project-label.js): 'number' (the default) or 'name'. Set from View ▾,
 * remembered in localStorage. Read by the Timeline's chips (FeedPartMarks, FeedTasks' rows, the Points to column).
 */
import { writable } from 'svelte/store';
import { readString, write } from '$lib/safe-storage.js';
import { parseProjectLabel } from '$lib/project-label.js';

const KEY = 'smartpen-timeline-project-label';

export const timelineProjectLabel = writable(parseProjectLabel(readString(KEY)));

export function setTimelineProjectLabel(mode) {
  const next = parseProjectLabel(mode);
  write(KEY, next);
  timelineProjectLabel.update((now) => (now === next ? now : next));
}
