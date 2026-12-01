/**
 * timeline-actions — the Timeline feed's loads into the Editor (moved out of TimelineFeed.svelte in
 * v4.0.0 so the feed stays its size). Three sizes: a sitting, a day, the whole range. Every load reads
 * the filtered index, and under a tag filter brings in only the tags' blocks live, the rest as grey
 * context (V4-08). The large-range question is the in-app confirm (confirmAction), not window.confirm.
 * Every load ends with one toast saying what came in beside what was already there (TL-08,
 * lib/timeline-load.js), with Show only these pages when the canvas held other pages.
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
import { pagesGrown, timelineLoadText } from '$lib/timeline-load.js';
import { strokes, pages } from './strokes.js';
import { showAllPages, setPagesShown } from './canvas-pages.js';

/** True while a Timeline load runs (one at a time). */
export const timelineLoadBusy = writable(false);

function pageCounts() {
  const out = new Map();
  for (const [key, list] of get(pages)) out.set(key, list.length);
  return out;
}

async function afterLoad(result, scoped, before) {
  if (!result || !result.success) return;
  const info = get(tagInfo);
  const tags = scoped ? [...get(timelineTagFilter)].sort().map((t) => tagLabel(t, info)).join(', ') : null;
  const imported = result.imported || 0;
  // Loads merge, never replace (TL-08): say what came in beside what was there, and offer to show
  // only the pages this load touched (On canvas ticks, nothing removed).
  const grown = pagesGrown(before.counts, pageCounts());
  const onlyThese = before.strokes > 0 && grown.length > 0 && grown.length < get(pages).size;
  showToast({
    text: timelineLoadText({ imported, before: before.strokes, pages: result.pages, tags }),
    kind: imported ? 'success' : 'info',
    actions: onlyThese
      ? [{ label: 'Show only these pages', run: () => { showAllPages(false, [...get(pages).keys()]); setPagesShown(grown, true); } }]
      : []
  });
  if (imported > 0 || result.duplicatesSkipped > 0) {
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
    const before = { strokes: get(strokes).length, counts: pageCounts() };
    await afterLoad(await task(scope), !!scope, before);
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
