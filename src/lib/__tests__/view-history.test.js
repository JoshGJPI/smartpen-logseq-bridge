/**
 * Back / Forward (v3.13.0): lib/view-history.js rules and stores/view-history.js
 * over the real navigation stores.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { get } from 'svelte/store';
import {
  emptyHistory, recordView, viewKey, stepTarget, stepped, canStep, viewLabel, historyGesture, HISTORY_MAX
} from '$lib/view-history.js';
import {
  viewerMode, bookViewMode, libraryNotebook, libraryView, viewerSelection, readerSequence, readerOrder,
  destination, openLibraryView, openPageInLibrary, navigateTo, setViewerSelection, setReaderSequence,
  markViewerDirtyPage, clearAllViewerDirty, viewerDirty
} from '$stores/viewer.js';
import {
  viewHistory, startViewHistory, stopViewHistory, clearViewHistory, goBack, goForward, canGoBack, canGoForward,
  replaceNextView, currentView, pushCurrentView
} from '$stores/view-history.js';
import { openDateMarkDay } from '$stores/date-marks.js';
import {
  timelinePlace, timelineRange, timelinePickedRange, timelineFocus, setTimelineRange, openTimelineAt
} from '$stores/timeline.js';

const lib = (extra = {}) => ({ dest: 'library', notebook: null, view: null, selection: null, ...extra });
const page = (book, pageId, extra = {}) => lib({ selection: { book, pageId }, ...extra });
const tick = () => new Promise((r) => queueMicrotask(r));

describe('viewKey', () => {
  it('names each view', () => {
    expect(viewKey({ dest: 'editor', selection: { book: '1', pageId: '2' } })).toBe('editor');
    expect(viewKey({ dest: 'timeline' })).toBe('timeline');
    expect(viewKey(lib())).toBe('library');
    expect(viewKey(lib({ notebook: '388v2' }))).toBe('notebook:388v2');
    expect(viewKey(lib({ view: { kind: 'tag', tag: '2237-011' } }))).toBe('view:tag:2237-011');
    expect(viewKey(lib({ view: { kind: 'tasks' } }))).toBe('view:tasks');
    expect(viewKey(page('388', '151b', { view: { kind: 'tag', tag: 'x' } }))).toBe('page:388/151b');
    expect(viewKey(null)).toBe('');
  });
});

describe('recordView', () => {
  it('pushes, refreshes the same view, and drops forward on a new view', () => {
    let h = emptyHistory();
    h = recordView(h, { dest: 'timeline' });
    h = recordView(h, lib({ view: { kind: 'tasks' } }));
    h = recordView(h, lib({ view: { kind: 'tag', tag: 'A' } }));
    expect(h.entries.map(viewKey)).toEqual(['timeline', 'view:tasks', 'view:tag:A']);
    h = stepped(stepped(h, 'back'), 'back');
    expect(viewKey(h.entries[h.index])).toBe('timeline');
    const same = recordView(h, { dest: 'timeline', extra: 1 });
    expect(same.entries).toHaveLength(3);
    expect(same.entries[0].extra).toBe(1);
    h = recordView(h, { dest: 'editor' });
    expect(h.entries.map(viewKey)).toEqual(['timeline', 'editor']);
    expect(h.index).toBe(1);
  });

  it('push makes the same view a new entry (a jump inside the Timeline)', () => {
    let h = recordView(emptyHistory(), { dest: 'timeline', place: 1 });
    h = recordView(h, { dest: 'timeline', place: 2 }, { push: true });
    expect(h.entries.map((e) => e.place)).toEqual([1, 2]);
    expect(h.index).toBe(1);
  });

  it('replace swaps the current entry (a page turn)', () => {
    let h = recordView(recordView(emptyHistory(), lib({ view: { kind: 'tag', tag: 'A' } })), page('388', '1'));
    h = recordView(h, page('388', '2'), { replace: true });
    expect(h.entries.map(viewKey)).toEqual(['view:tag:A', 'page:388/2']);
    expect(recordView(emptyHistory(), page('1', '1'), { replace: true }).entries).toHaveLength(1);
  });

  it('keeps the last HISTORY_MAX entries', () => {
    let h = emptyHistory();
    for (let i = 0; i < HISTORY_MAX + 5; i++) h = recordView(h, page('1', String(i)));
    expect(h.entries).toHaveLength(HISTORY_MAX);
    expect(h.index).toBe(HISTORY_MAX - 1);
    expect(viewKey(h.entries[0])).toBe('page:1/5');
    expect(recordView(emptyHistory(), page('1', '1'), { max: 0 }).entries).toHaveLength(1);
  });

  it('ignores nothing', () => {
    const h = emptyHistory();
    expect(recordView(h, null)).toBe(h);
    expect(canStep(h, 'back')).toBe(false);
    expect(stepTarget(h, 'forward')).toBeNull();
    expect(stepped(h, 'back')).toBe(h);
  });
});

describe('viewLabel and historyGesture', () => {
  it('labels', () => {
    expect(viewLabel(page('388', '12'))).toBe('B388 · P12');
    expect(viewLabel(lib({ view: { kind: 'tag', tag: 'A' } }))).toBe('Tag: A');
    expect(viewLabel({ dest: 'editor' })).toBe('Editor');
    expect(viewLabel(lib({ notebook: '3' }), (b) => `Book ${b}`)).toBe('Book 3');
    expect(viewLabel(null)).toBe('');
  });

  it('gestures', () => {
    expect(historyGesture({ type: 'keydown', key: 'ArrowLeft', altKey: true })).toBe('back');
    expect(historyGesture({ type: 'keydown', key: 'ArrowRight', altKey: true })).toBe('forward');
    expect(historyGesture({ type: 'keydown', key: 'ArrowLeft' })).toBeNull();
    expect(historyGesture({ type: 'keydown', key: 'ArrowLeft', altKey: true, shiftKey: true })).toBeNull();
    expect(historyGesture({ type: 'mouseup', button: 3 })).toBe('back');
    expect(historyGesture({ type: 'mouseup', button: 4 })).toBe('forward');
    expect(historyGesture({ type: 'mouseup', button: 0 })).toBeNull();
    expect(historyGesture(null)).toBeNull();
  });
});

describe('the view history store', () => {
  beforeEach(async () => {
    stopViewHistory();
    clearAllViewerDirty();
    viewerMode.set('book');
    bookViewMode.set('timeline');
    libraryNotebook.set(null);
    libraryView.set(null);
    viewerSelection.set(null);
    setReaderSequence(null);
    clearViewHistory();
    startViewHistory();
    await tick();
  });
  afterEach(() => stopViewHistory());

  it('records one entry per route, however many stores it sets', async () => {
    expect(get(viewHistory).entries.map(viewKey)).toEqual(['timeline']);
    openLibraryView({ kind: 'tag', tag: '2237-011' });
    await tick();
    expect(get(viewHistory).entries.map(viewKey)).toEqual(['timeline', 'view:tag:2237-011']);
    expect(get(canGoBack)).toBe(true);
    expect(get(canGoForward)).toBe(false);
  });

  it('tag page → page → Editor, then Back twice returns to the tag page with its reading order', async () => {
    openLibraryView({ kind: 'tag', tag: '2237-011' });
    await tick();
    const seq = { origin: { kind: 'tag', tag: '2237-011' }, pages: [] };
    setReaderSequence(seq);
    setViewerSelection('388', '178');
    await tick();
    replaceNextView();
    setViewerSelection('388', '179'); // a page turn
    await tick();
    navigateTo('editor');
    await tick();
    expect(get(viewHistory).entries.map(viewKey)).toEqual(['timeline', 'view:tag:2237-011', 'page:388/179', 'editor']);

    expect(goBack()).toBe('moved');
    await tick();
    expect(get(destination)).toBe('library');
    expect(get(viewerSelection)).toEqual({ book: '388', pageId: '179' });
    expect(get(readerSequence)).toBe(seq);
    expect(get(readerOrder)).toBe('tag');

    expect(goBack()).toBe('moved');
    await tick();
    expect(get(viewerSelection)).toBeNull();
    expect(get(libraryView)).toEqual({ kind: 'tag', tag: '2237-011' });
    expect(get(viewHistory).index).toBe(1);
    expect(get(canGoForward)).toBe(true);

    expect(goForward()).toBe('moved');
    await tick();
    expect(get(viewerSelection)).toEqual({ book: '388', pageId: '179' });
    // Restoring records nothing new.
    expect(get(viewHistory).entries).toHaveLength(4);
  });

  it('asks before leaving a page with an unsaved draft, and stays put on No', async () => {
    openPageInLibrary('388', '1');
    await tick();
    markViewerDirtyPage('388:1');
    const no = vi.fn(() => false);
    expect(goBack({ confirm: no })).toBe('cancelled');
    expect(no).toHaveBeenCalledOnce();
    expect(get(viewHistory).index).toBe(1);
    expect(get(viewerSelection)).toEqual({ book: '388', pageId: '1' });
    expect(get(viewerDirty)).toBe(true);
    expect(goBack({ confirm: () => true })).toBe('moved');
    await tick();
    expect(get(viewerDirty)).toBe(false);
    expect(get(destination)).toBe('timeline');
  });

  it('a change not yet settled is recorded before stepping', async () => {
    openLibraryView({ kind: 'tasks' });
    await tick();
    openLibraryView({ kind: 'tag', tag: 'B' });
    expect(goBack()).toBe('moved'); // same tick as the change
    await tick();
    expect(get(libraryView)).toEqual({ kind: 'tasks' });
    expect(get(viewHistory).entries.map(viewKey)).toEqual(['timeline', 'view:tasks', 'view:tag:B']);
  });

  it('nothing to step to', () => {
    expect(goForward()).toBe('none');
    expect(currentView().dest).toBe('timeline');
  });

  it('Open page → Back returns the Timeline to its range, day and card (V4-25)', async () => {
    setTimelineRange('2026-11-03', '2026-11-03');
    setTimelineRange('2026-10-24', '2026-11-03', { grown: true });
    const place = {
      feedKey: 'k', range: { ...get(timelineRange) }, picked: { ...get(timelinePickedRange) },
      day: '2026-10-28', card: { startTime: 1000, book: '388', pageId: '42' }
    };
    timelinePlace.set(place);
    // The place is taken at once, before Open page moves on.
    expect(get(viewHistory).entries[0].place).toEqual(place);
    openPageInLibrary('388', '42');
    await tick();
    expect(get(viewHistory).entries.map(viewKey)).toEqual(['timeline', 'page:388/42']);

    // Elsewhere the range changes; Back puts the Timeline's back, with its card asked for.
    setTimelineRange('2026-09-01', '2026-09-01');
    timelinePlace.set(null);
    const n = get(timelineFocus).n;
    expect(goBack()).toBe('moved');
    await tick();
    expect(get(destination)).toBe('timeline');
    expect(get(timelineRange)).toEqual({ from: '2026-10-24', to: '2026-11-03' });
    expect(get(timelinePickedRange)).toEqual({ from: '2026-11-03', to: '2026-11-03' });
    expect(get(timelinePlace)).toEqual(place);
    expect(get(timelineFocus)).toMatchObject({ n: n + 1, day: '2026-10-28', startTime: 1000, book: '388', pageId: '42' });
  });

  it('a date mark opened on the Timeline is a new entry; Back returns to the day being read (v4.5.0)', async () => {
    setTimelineRange('2026-11-03', '2026-11-03');
    const place = { feedKey: 'k', range: { ...get(timelineRange) }, picked: { ...get(timelinePickedRange) }, day: '2026-11-03', card: null };
    timelinePlace.set(place);
    await openDateMarkDay('2026-11-20');
    await tick();
    expect(get(timelineRange)).toEqual({ from: '2026-11-20', to: '2026-11-20' });
    expect(get(viewHistory).entries.map(viewKey)).toEqual(['timeline', 'timeline']);
    expect(get(viewHistory).entries[0].place).toEqual(place);
    expect(goBack()).toBe('moved');
    await tick();
    expect(get(timelineRange)).toEqual({ from: '2026-11-03', to: '2026-11-03' });

    // The day already shown: no extra entry.
    await openDateMarkDay('2026-11-03');
    await tick();
    expect(get(viewHistory).entries).toHaveLength(2);
  });

  it('pushCurrentView copies the current entry', async () => {
    pushCurrentView();
    expect(get(viewHistory).entries.map(viewKey)).toEqual(['timeline', 'timeline']);
    expect(get(viewHistory).index).toBe(1);
  });

  it('openTimelineAt drops an old place so it never rides along with the new view', async () => {
    timelinePlace.set({ feedKey: 'old', range: { from: '2026-01-01', to: '2026-01-01' }, day: '2026-01-01' });
    openTimelineAt({ day: '2026-11-03', startTime: 5, book: '388', pageId: '1' });
    expect(get(timelinePlace)).toBeNull();
    expect(get(timelineRange)).toEqual({ from: '2026-11-03', to: '2026-11-03' });
    expect(get(timelineFocus)).toMatchObject({ day: '2026-11-03', startTime: 5, book: '388', pageId: '1' });
  });
});
