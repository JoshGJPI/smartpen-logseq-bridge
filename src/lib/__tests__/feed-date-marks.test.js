import { describe, it, expect } from 'vitest';
import { feedPageMarks, marksInSitting, marksByView } from '$lib/viewer/feed-date-marks.js';

// Letters 1.1 wide and 2 tall, 0.15 apart in a word, 1.4 between words (as date-ink.test.js).
let seq = 0;
function written(text, lineId, x0 = 5, y = 10) {
  const out = [];
  let x = x0;
  for (const ch of text) {
    if (ch === ' ') { x += 1.25; continue; }
    out.push({ id: `s${++seq}`, lineId, points: [[x, y + 2], [x + 0.55, y], [x + 1.1, y + 2]] });
    x += 1.25;
  }
  return out;
}
const line = (id, text) => ({ id, text, indentLevel: 0, parentId: null, checked: null, yBounds: null });
function page() {
  return {
    transcript: { lines: [line('L1', 'Meeting notes'), line('L2', 'Trusses come tomorrow')] },
    strokes: [...written('Meeting notes', 'L1', 5, 4), ...written('Trusses come tomorrow', 'L2', 5, 10)]
  };
}
const entry = { days: { '2026-11-04': 10 }, linked: true, lineDays: [0, 0] };

describe('feedPageMarks', () => {
  it('a trusted page: its marks with ink, from the raw entry', () => {
    const marks = feedPageMarks(page(), entry, { trusted: true });
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ phrase: 'tomorrow', from: '2026-11-05', lineId: 'L2' });
    expect(marks[0].ink.ids).toHaveLength(8);
  });

  it('an untrusted page draws none (trust read from the doc by default)', () => {
    expect(feedPageMarks(page(), entry, { trusted: false })).toEqual([]);
    expect(feedPageMarks(page(), entry)).toEqual([]); // no lastTranscribed: not trustworthy
  });

  it('marks that cannot be put on the ink are left out', () => {
    const doc = page();
    doc.strokes = doc.strokes.filter((s) => s.lineId !== 'L2');
    expect(feedPageMarks(doc, entry, { trusted: true })).toEqual([]);
  });

  it('no doc, no lines, no date phrase: nothing', () => {
    expect(feedPageMarks(null, entry, { trusted: true })).toEqual([]);
    expect(feedPageMarks({ transcript: { lines: [] }, strokes: [] }, entry, { trusted: true })).toEqual([]);
    const doc = page();
    doc.transcript.lines[1].text = 'Trusses come soon';
    expect(feedPageMarks(doc, entry, { trusted: true })).toEqual([]);
  });
});

describe('marksInSitting', () => {
  const mark = (ids) => ({ phrase: 'x', ink: { ids, shapes: [{}] } });

  it('keeps a mark whose ink is in the sitting', () => {
    const a = mark(['s1', 's2']);
    const b = mark(['s3', 's4']);
    expect(marksInSitting([a, b], new Set([{ id: 's1' }, { id: 's2' }]))).toEqual([a]);
  });

  it('half the ink is enough; less is not', () => {
    const m = mark(['s1', 's2', 's3', 's4']);
    expect(marksInSitting([m], ['s1', 's2'])).toEqual([m]);
    expect(marksInSitting([m], ['s1'])).toEqual([]);
  });

  it('empty inputs', () => {
    expect(marksInSitting([], ['s1'])).toEqual([]);
    expect(marksInSitting(null, ['s1'])).toEqual([]);
    expect(marksInSitting([mark(['s1'])], null)).toEqual([]);
    expect(marksInSitting([mark(['s1'])], new Set())).toEqual([]);
    expect(marksInSitting([mark([])], ['s1'])).toEqual([]);
    expect(marksInSitting([{ ink: null }], ['s1'])).toEqual([]);
  });
});

describe('marksByView', () => {
  const mark = (ids) => ({ phrase: 'x', ink: { ids, shapes: [{}] } });

  it('each mark goes to the first view that draws its ink', () => {
    const a = mark(['s1']);
    const b = mark(['s5', 's6']);
    const c = mark(['s9']);
    const views = [[{ id: 's1' }, { id: 's7' }], [{ id: 's5' }, { id: 's6' }], ['s1', 's5']];
    expect(marksByView([a, b, c], views)).toEqual([[a], [b], []]);
  });

  it('one view (the whole page) takes every mark it draws', () => {
    const a = mark(['s1']);
    const b = mark(['s2']);
    expect(marksByView([a, b], [['s1', 's2']])).toEqual([[a, b]]);
  });

  it('empty inputs', () => {
    expect(marksByView([], [['s1']])).toEqual([[]]);
    expect(marksByView([mark(['s1'])], [])).toEqual([]);
    expect(marksByView(null, null)).toEqual([]);
  });
});
