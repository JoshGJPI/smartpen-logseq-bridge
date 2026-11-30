/**
 * timeline-actions — the Timeline feed's loads into the Editor (moved out of TimelineFeed.svelte in
 * v4.0.0 so the feed stays its size). Three sizes: a sitting, a day, the whole range. Every load reads
 * the filtered index, and under a tag filter brings in only the tags' blocks live, the rest as grey
 * context (V4-08). The large-range question is the in-app confirm (confirmAction), not window.confirm.
 */
import { writable, get } from 'svelte/store';
import {
  importDateRangeFromFolder, importSessionFromFolder, LARGE_LOAD_STROKES
} from '$lib/storage/load-range.js';
import {
  timelineIndexFiltered, timelineTagFilter, timelineRange, timelineSummary, timelineLoadScope, setCanvasPageOrder
} from './timeline.js';
import { navigateTo } from './viewer.js';
import { setActiveTab } from './ui.js';
import { showToast } from './toast.js';
import { confirmAction } from './confirm.js';
import { tagInfo } from './tags.js';
import { tagLabel } from '$lib/tags.js';
import { plural } from '$lib/plural.js';

/** True while a Timeline load runs (one at a time). */
export const timelineLoadBusy = writable(false);

async function afterLoad(result, scoped) {
  // Under a tag filter, say what came in live and what is grey context (V4-08).
  if (scoped && result && result.success) {
    const info = get(tagInfo);
    const tags = [...get(timelineTagFilter)].sort().map((t) => tagLabel(t, info)).join(', ');
    const n = result.imported || 0;
    showToast({
      text: `Loaded ${n} ${plural(n, 'stroke')} in the ${tags} blocks; the rest of ${result.pages === 1 ? 'the page' : 'the pages'} is grey context.`,
      kind: n ? 'success' : 'info'
    });
  }
  if (result && result.success && (result.imported > 0 || result.duplicatesSkipped > 0)) {
    setCanvasPageOrder('date');
    // Land on Strokes, not the Timeline's Days / Transcripts carried over.
    if ((await navigateTo('editor')) !== 'cancelled') setActiveTab('strokes');
  }
}

async function run(task) {
  if (get(timelineLoadBusy)) return;
  timelineLoadBusy.set(true);
  try {
    const scope = timelineLoadScope();
    await afterLoad(await task(scope), !!scope);
  } finally {
    timelineLoadBusy.set(false);
  }
}

/** Load one sitting (a FeedCard's ⋯). */
export const loadTimelineSession = (s) => run((scope) => importSessionFromFolder({
  pages: s.parts.map((p) => ({ book: p.book, pageId: p.pageId })),
  startMs: s.startTime,
  // One past the last stroke's START: the window filters on startTime.
  endMs: s.lastStart + 1,
  scope
}));

/** Load one day (a FeedDay's ⋯). */
export const loadTimelineDay = (day) => run((scope) => importDateRangeFromFolder({
  from: day, to: day, index: get(timelineIndexFiltered), scope
}));

/** Load the whole range (the head's button); asks first above LARGE_LOAD_STROKES. */
export async function loadTimelineRange() {
  const summary = get(timelineSummary);
  if (summary.strokes > LARGE_LOAD_STROKES && !(await confirmAction({
    title: `Load ${summary.strokes.toLocaleString()} strokes into the Editor?`,
    message: 'That is a lot of ink for one canvas: expect slow panning and zooming.',
    confirmLabel: 'Load',
    destructive: false
  }))) return;
  const range = get(timelineRange);
  await run((scope) => importDateRangeFromFolder({ from: range.from, to: range.to, index: get(timelineIndexFiltered), scope }));
}
