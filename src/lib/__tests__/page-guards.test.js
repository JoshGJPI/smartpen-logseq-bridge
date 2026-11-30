import { describe, it, expect, vi, beforeEach } from 'vitest';
import { writable } from 'svelte/store';

vi.mock('$stores/viewer.js', () => ({ isViewerPageDirty: vi.fn(() => false), isTranscriptEditorOpen: vi.fn(() => false) }));
vi.mock('$stores/transcription.js', () => ({ pageTranscriptions: writable(new Map()) }));
vi.mock('$stores/transcript-reset.js', () => ({ isPageReset: vi.fn(() => false) }));
vi.mock('$stores/strokes.js', () => ({ strokes: writable([]) }));
vi.mock('$stores/book-aliases.js', () => ({ pageNameNow: vi.fn((b, p) => `Field notes · P${p}`) }));

import { pageGuardState } from '$stores/page-guards.js';
import { isViewerPageDirty } from '$stores/viewer.js';
import { editRefusal } from '$lib/mcp-edits.js';
import { relinkRefusal } from '$lib/relink.js';

describe('pageGuardState: label for the MCP, name for the UI (v4.0.0)', () => {
  beforeEach(() => vi.mocked(isViewerPageDirty).mockReturnValue(true));

  it('keeps the raw key as label and adds the display name', () => {
    const s = pageGuardState('388', '12');
    expect(s.label).toBe('B388/P12');
    expect(s.name).toBe('Field notes · P12');
    expect(s.draft).toBe(true);
  });

  it('the MCP text is unchanged; the UI refusal reads the name', () => {
    const s = pageGuardState('388', '12');
    expect(editRefusal({ ...s, appRoot: 'C:/d', requestRoot: 'C:/d', folderReady: true }))
      .toBe('B388/P12 has unsaved transcript edits in the Library. Ask Josh to save or cancel them first');
    expect(relinkRefusal(s, null)).toBe('Field notes · P12 has unsaved transcript edits in the Library; save or cancel them first');
  });
});
