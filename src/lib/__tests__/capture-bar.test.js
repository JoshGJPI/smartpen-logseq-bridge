import { describe, it, expect } from 'vitest';
import { shouldShowCaptureBar, unsavedWork, unsavedLabel } from '../capture-bar.js';

describe('shouldShowCaptureBar', () => {
  it('is hidden while reading with nothing to do', () => {
    expect(shouldShowCaptureBar({ viewerMode: 'book' })).toBe(false);
  });

  it('shows in the Editor', () => {
    expect(shouldShowCaptureBar({ viewerMode: 'editor' })).toBe(true);
  });

  it('shows in Book View when a pen is connected', () => {
    expect(shouldShowCaptureBar({ viewerMode: 'book', penConnected: true })).toBe(true);
  });

  it('shows in Book View when strokes are unsaved', () => {
    expect(shouldShowCaptureBar({ viewerMode: 'book', unsavedChanges: true })).toBe(true);
  });

  it('stays hidden for a Library transcript draft alone (V4-03: its Save is in the pane)', () => {
    expect(shouldShowCaptureBar({ viewerMode: 'book', viewerDirty: true })).toBe(false);
  });

  it('stays up while a transcription or transfer is running', () => {
    expect(shouldShowCaptureBar({ viewerMode: 'book', busy: true })).toBe(true);
  });

  it('treats missing fields as false rather than throwing', () => {
    expect(shouldShowCaptureBar({ viewerMode: 'book', penConnected: undefined })).toBe(false);
  });
});

describe('unsavedWork (V4-03)', () => {
  it('is null with nothing unsaved', () => {
    expect(unsavedWork({})).toBe(null);
    expect(unsavedWork({ dirtyPages: new Set() })).toBe(null);
  });

  it('leads to the draft first, keeping volume keys and suffixed pages', () => {
    const w = unsavedWork({ dirtyPages: new Set(['388v2:151b']), unsavedChanges: true });
    expect(w.drafts).toEqual([{ book: '388v2', pageId: '151b' }]);
    expect(w.canvas).toBe(true);
    expect(w.target).toEqual({ kind: 'draft', book: '388v2', pageId: '151b' });
  });

  it('leads to the canvas when only canvas strokes are unsaved, outside the Editor', () => {
    expect(unsavedWork({ unsavedChanges: true }).target).toEqual({ kind: 'canvas' });
    // In the Editor the canvas Save carries its own dot.
    expect(unsavedWork({ unsavedChanges: true, inEditor: true })).toBe(null);
  });

  it('labels the work', () => {
    const name = (b, p) => `JPI Dotted · P${p}`;
    expect(unsavedLabel(unsavedWork({ dirtyPages: ['3017:42'] }), name)).toBe('Unsaved: JPI Dotted · P42 transcript');
    expect(unsavedLabel(unsavedWork({ dirtyPages: ['3017:42', '3017:43'], unsavedChanges: true }), name))
      .toBe('Unsaved: 2 transcripts + canvas');
    expect(unsavedLabel(unsavedWork({ unsavedChanges: true }), name)).toBe('Unsaved: canvas');
    expect(unsavedLabel(null)).toBe('');
  });
});
