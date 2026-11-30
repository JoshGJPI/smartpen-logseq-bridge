import { describe, it, expect } from 'vitest';
import { changeParts, saveSummarySentence, rowSummary, saveButtonLabel, unloadLossParts } from '../save-summary.js';

describe('saveSummarySentence', () => {
  it('lists only the non-zero kinds', () => {
    expect(saveSummarySentence({
      pages: 3, strokeAdditions: 42, strokeDeletions: 5, strokeEdits: 0, strokeModifications: 3,
      strokeNotTextOn: 3, strokeMoves: 0, strokeRetimes: 0, newTranscriptions: 1, changedTranscriptions: 0
    })).toBe('3 pages: 42 new strokes, 5 deleted, 3 marked Not text, 1 new transcript.');
  });
  it('one page, one stroke', () => {
    expect(saveSummarySentence({ pages: 1, strokeAdditions: 1 })).toBe('1 page: 1 new stroke.');
  });
  it('says when nothing is ticked', () => {
    expect(saveSummarySentence({ pages: 0 })).toBe('No pages ticked.');
    expect(saveSummarySentence(null)).toBe('No pages ticked.');
  });
  it('names every kind', () => {
    const parts = changeParts({
      strokeEdits: 2, strokeRetimes: 1, strokeMoves: 4, strokePressureOn: 1, strokePressureOff: 2,
      strokeNotTextOff: 1, changedTranscriptions: 2
    });
    expect(parts).toEqual([
      '2 strokes with points edited', '1 retimed', '4 moved to another volume', '1 Not text cleared',
      '1 marked Pressure ink', '2 Pressure ink cleared', '2 updated transcripts'
    ]);
  });
  it('falls back to the total when there are no per-flag counts', () => {
    expect(changeParts({ strokeModifications: 2 })).toEqual(['2 strokes with Pressure ink or Not text changed']);
  });
});

describe('rowSummary / saveButtonLabel', () => {
  it('uses the same words, transcripts without a count', () => {
    expect(rowSummary({ strokeAdditions: 42, strokeNotTextOn: 3, strokeModifications: 3, hasNewTranscription: true }))
      .toBe('42 new strokes · 3 marked Not text · new transcript');
    expect(rowSummary({ transcriptionChanged: true })).toBe('updated transcript');
  });
  it('labels the button by pages', () => {
    expect(saveButtonLabel(3)).toBe('Save 3 pages');
    expect(saveButtonLabel(1)).toBe('Save 1 page');
    expect(saveButtonLabel(0)).toBe('Tick pages to save');
  });
});

describe('unloadLossParts', () => {
  it('counts moves and retimes too', () => {
    expect(unloadLossParts({ additions: 2, moves: 3, retimes: 1, modifications: 1, pressure: 1, notText: 0, transcription: true }))
      .toEqual(['2 new strokes', '1 stroke with a new time', '3 strokes moved to another volume', '1 stroke with Pressure ink changed', 'a transcription not saved yet']);
    expect(unloadLossParts(null)).toEqual([]);
  });
});
