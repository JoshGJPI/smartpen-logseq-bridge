/**
 * Contextual left panel (reading-first package C):
 *   lib/left-panel.js       CONTEXT_TABS, tabsFor, resolvePanelTab
 *   lib/library-contents.js buildContents (the Library's table of contents)
 *   stores/ui.js            panelTab following the destination
 *   stores/left-panel.js    contentsOpenBooks
 *
 * What matters: Transcripts is in every set (search opens there from any
 * view, and nothing may open into a hidden panel); the long-standing tab ids
 * still resolve; the Timeline and Tasks have no panel but for an open search
 * (frameFor); the contents are built from scan records alone.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { CONTEXT_TABS, tabsFor, resolvePanelTab, libraryNavKind, frameFor, isSearchTabKey } from '$lib/left-panel.js';
import { buildContents } from '$lib/library-contents.js';
import { activeTab, panelTab, setActiveTab, revealLeftPanel } from '../../stores/ui.js';
import { navigateTo, clearAllViewerDirty, setViewerMode, setBookViewMode } from '../../stores/viewer.js';
import { contentsOpenBooks, setContentsBookOpen, leftPanelCollapsed, collapseLeftPanel } from '../../stores/left-panel.js';

describe('tabsFor / resolvePanelTab', () => {
  it('each destination has its own set', () => {
    expect(tabsFor('library')).toEqual(['contents']);
    expect(tabsFor('timeline')).toEqual([]); // full width since the Field Book look
    expect(tabsFor('timeline', { search: true })).toEqual(['search']);
    expect(tabsFor('editor')).toEqual(['strokes', 'transcription', 'saved-pages']);
    expect(tabsFor('nonsense')).toBe(CONTEXT_TABS.editor);
  });

  it('Transcripts is the Editor only (v3.14.0)', () => {
    expect(resolvePanelTab('editor', 'transcription')).toBe('transcription');
    expect(resolvePanelTab('library', 'transcription')).toBe('contents');
    expect(resolvePanelTab('timeline', 'transcription')).toBeUndefined();
  });

  it('a tab outside the set shows the set\'s first tab', () => {
    expect(resolvePanelTab('library', 'dates')).toBe('contents');
    expect(resolvePanelTab('timeline', 'strokes', { search: true })).toBe('search');
    expect(resolvePanelTab('editor', 'contents')).toBe('strokes');
  });

  it('the old ids still resolve; "books" falls back (now in Settings)', () => {
    expect(resolvePanelTab('editor', 'saved-pages')).toBe('saved-pages');
    // Dates is the Timeline's only (v3.10.0): a load from there lands on Strokes.
    expect(resolvePanelTab('editor', 'dates')).toBe('strokes');
    expect(resolvePanelTab('editor', 'books')).toBe('strokes');
    expect(resolvePanelTab('library', 'books')).toBe('contents');
    expect(resolvePanelTab('timeline', undefined)).toBeUndefined();
  });
});

describe('libraryNavKind (v3.14.0)', () => {
  it('follows the Library view', () => {
    expect(libraryNavKind(null)).toBe('contents');
    expect(libraryNavKind({ kind: 'tasks' })).toBe('tasks');
    for (const kind of ['tag', 'untagged', 'tags', 'suggestions']) expect(libraryNavKind({ kind, tag: 'x' })).toBe('tags');
    expect(libraryNavKind({ kind: 'nonsense' })).toBe('contents');
  });

  it('an open page reads beside the contents, even from a tag', () => {
    expect(libraryNavKind({ kind: 'tag', tag: '2237-011' }, true)).toBe('contents');
    expect(libraryNavKind({ kind: 'tasks' }, true)).toBe('contents');
  });
});

describe('frameFor (Field Book: full-width Timeline and Tasks)', () => {
  const tasks = { kind: 'tasks' };

  it('no panel and no toolbar on the Timeline and on Tasks', () => {
    for (const s of [{ destination: 'timeline' }, { destination: 'library', view: tasks }]) {
      expect(frameFor({ ...s, activeTab: 'dates' })).toEqual({ fullWidth: true, panel: false, toolbar: false, tabs: [], tab: undefined });
    }
  });

  it('an open search brings the panel back with that one tab, whatever tab was last active', () => {
    for (const s of [{ destination: 'timeline' }, { destination: 'library', view: tasks }]) {
      expect(frameFor({ ...s, search: true, activeTab: 'contents' })).toEqual({ fullWidth: true, panel: true, toolbar: false, tabs: ['search'], tab: 'search' });
    }
  });

  it('a page opened from Tasks is the reader: panel and toolbar', () => {
    expect(frameFor({ destination: 'library', view: tasks, pageOpen: true })).toMatchObject({ fullWidth: false, panel: true, toolbar: true, tab: 'contents' });
  });

  it('the rest of the Library and the Editor are as before', () => {
    for (const view of [null, { kind: 'tag', tag: 'x' }, { kind: 'tags' }, { kind: 'untagged' }, { kind: 'suggestions' }]) {
      expect(frameFor({ destination: 'library', view })).toMatchObject({ panel: true, toolbar: true, tabs: ['contents'] });
    }
    // Tasks left as the Library's view does not follow into the Editor.
    expect(frameFor({ destination: 'editor', view: tasks, activeTab: 'saved-pages' }))
      .toEqual({ fullWidth: false, panel: true, toolbar: false, tabs: ['strokes', 'transcription', 'saved-pages'], tab: 'saved-pages' });
    expect(frameFor({ destination: 'library', search: true, activeTab: 'search' })).toMatchObject({ tabs: ['contents', 'search'], tab: 'search' });
  });
});

describe('isSearchTabKey', () => {
  const key = (o) => ({ key: 'F', ctrlKey: true, shiftKey: true, ...o });
  it('is Ctrl Shift F only', () => {
    expect(isSearchTabKey(key())).toBe(true);
    expect(isSearchTabKey(key({ ctrlKey: false, metaKey: true, key: 'f' }))).toBe(true);
    for (const o of [{ shiftKey: false }, { ctrlKey: false }, { altKey: true }, { key: 'g' }, { defaultPrevented: true }, { isComposing: true }]) {
      expect(isSearchTabKey(key(o))).toBe(false);
    }
    expect(isSearchTabKey(null)).toBe(false);
  });
});

describe('panelTab store', () => {
  beforeEach(() => {
    clearAllViewerDirty();
    setBookViewMode('timeline');
    setViewerMode('book');
    setActiveTab('dates');
  });

  it('follows the destination without rewriting activeTab', () => {
    expect(get(panelTab)).toBeUndefined();
    navigateTo('library');
    expect(get(panelTab)).toBe('contents');
    expect(get(activeTab)).toBe('dates');
    navigateTo('editor');
    expect(get(panelTab)).toBe('strokes');
    expect(get(activeTab)).toBe('dates');
  });

  it('search reveals Transcripts in the Editor with the panel collapsed', () => {
    navigateTo('editor');
    collapseLeftPanel();
    revealLeftPanel('transcription');
    expect(get(leftPanelCollapsed)).toBe(false);
    expect(get(panelTab)).toBe('transcription');
  });
});

describe('contentsOpenBooks', () => {
  it('opens, closes and toggles by book key', () => {
    setContentsBookOpen('388', true);
    setContentsBookOpen('388v2', true);
    expect(get(contentsOpenBooks).has('388')).toBe(true);
    setContentsBookOpen('388');
    expect(get(contentsOpenBooks).has('388')).toBe(false);
    expect(get(contentsOpenBooks).has('388v2')).toBe(true);
    setContentsBookOpen(388, false);
    setContentsBookOpen('388v2', false);
    expect(get(contentsOpenBooks).size).toBe(0);
  });
});

describe('buildContents', () => {
  const pagesByBook = {
    '388': [
      { book: '388', page: 1, pageId: '1', strokeCount: 10, transcribed: true },
      { book: '388', page: 2, pageId: '2', strokeCount: 0, transcribed: false },
      { book: '388', page: 2, pageId: '2b', transcribed: true }
    ],
    '388v2': [{ book: '388v2', page: 5, strokeCount: 3 }],
    '3017': []
  };

  it('groups pages under books in bookIds order with transcribed counts', () => {
    const out = buildContents(pagesByBook, ['388', '388v2', '3017'], (b) => `Book ${b}`);
    expect(out.map((b) => b.book)).toEqual(['388', '388v2']); // empty book dropped
    expect(out[0]).toEqual({
      book: '388',
      name: 'Book 388',
      transcribed: 2,
      unlinked: 0,
      pages: [
        { pageId: '1', transcribed: true, unlinked: false, strokeCount: 10 },
        { pageId: '2', transcribed: false, unlinked: false, strokeCount: 0 },
        { pageId: '2b', transcribed: true, unlinked: false, strokeCount: 0 }
      ]
    });
    expect(out[1].pages).toEqual([{ pageId: '5', transcribed: false, unlinked: false, strokeCount: 3 }]);
  });

  it('counts transcribed pages the capture-date index says are not linked to their ink', () => {
    const timeline = { pages: {
      '388/1': { linked: false },
      '388/2': { linked: false },   // not transcribed: never "to relink"
      '388/2b': { linked: true },
      '388v2/5': { linked: false }
    } };
    const out = buildContents(pagesByBook, ['388', '388v2'], undefined, timeline);
    expect(out[0].unlinked).toBe(1);
    expect(out[0].pages.map((p) => p.unlinked)).toEqual([true, false, false]);
    expect(out[1].unlinked).toBe(0);
    // A page the index has not seen yet (or no index) is not counted.
    expect(buildContents(pagesByBook, ['388'], undefined, { pages: {} })[0].unlinked).toBe(0);
    expect(buildContents(pagesByBook, ['388'])[0].unlinked).toBe(0);
  });

  it('defaults the name and tolerates missing input', () => {
    expect(buildContents(pagesByBook, ['388v2'])[0].name).toBe('B388v2');
    expect(buildContents(null, ['388'])).toEqual([]);
    expect(buildContents(pagesByBook, null)).toEqual([]);
    expect(buildContents(pagesByBook, ['999'])).toEqual([]);
  });
});
