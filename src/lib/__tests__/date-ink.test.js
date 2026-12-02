import { describe, it, expect } from 'vitest';
import {
  textWords, wordClusters, splitAtGaps, readingRows, phraseStrokes, markShapes, inReadingFrame,
  pageDateMarks, docDateRefs, markTone, markChipText, SPARSE_INK
} from '$lib/viewer/date-ink.js';
import { rotatePoint, NOMINAL_FRAME } from '$lib/page-orientation.js';

// Handwriting, roughly as the pen writes it (Ncode): letters 1.1 wide and 2 tall,
// 0.15 apart inside a word, 1.4 between words.
let seq = 0;
function letter(x, y, { w = 1.1, h = 2, id } = {}) {
  return { id: id || `s${++seq}`, points: [[x, y + h], [x + w / 2, y], [x + w, y + h]] };
}
/** Strokes of `text` written from (x0, y): one stroke per letter, a gap per space. */
function written(text, x0 = 5, y = 10, { wordGap = 1.4 } = {}) {
  const out = [];
  let x = x0;
  for (const ch of text) {
    if (ch === ' ') { x += wordGap - 0.15; continue; }
    out.push(letter(x, y, { id: `s${++seq}:${ch}` }));
    x += 1.1 + 0.15;
  }
  return out;
}
const idsOf = (list) => list.map((s) => s.id);
const span = (text, phrase) => [text.indexOf(phrase), text.indexOf(phrase) + phrase.length];

describe('textWords', () => {
  it('splits on spaces', () => {
    expect(textWords('Send IFR  set')).toEqual([{ start: 0, end: 4 }, { start: 5, end: 8 }, { start: 10, end: 13 }]);
    expect(textWords('')).toEqual([]);
    expect(textWords(null)).toEqual([]);
  });
  it('with dashes, a dash inside a word stands alone', () => {
    const t = 'schedule-just sent';
    expect(textWords(t, { dashes: true }).map((w) => t.slice(w.start, w.end))).toEqual(['schedule', '-', 'just', 'sent']);
    expect(textWords(t).length).toBe(2);
  });
});

describe('wordClusters / splitAtGaps', () => {
  it('cuts at word gaps, keeps an i-dot with its word', () => {
    const strokes = written('the big dog');
    // an i-dot above "big", inside its x range
    strokes.push({ id: 'dot', points: [[strokes[4].points[0][0] + 0.3, 8.6], [strokes[4].points[0][0] + 0.35, 8.65]] });
    const c = wordClusters(strokes);
    expect(c).toHaveLength(3);
    expect(c[1].ids).toContain('dot');
  });
  it('splits at the widest gaps and reports how clearly they stand out', () => {
    const s = splitAtGaps(written('one two three'), 3);
    expect(s.clusters).toHaveLength(3);
    expect(s.contrast).toBeGreaterThan(5);
    expect(splitAtGaps([letter(0, 0), letter(0.5, 0)], 3)).toBe(null); // overlapping: not enough gaps
    expect(splitAtGaps([], 1)).toBe(null);
  });
});

describe('readingRows', () => {
  it('one row; the next line\'s dashes below are stray', () => {
    const line = written('Jeff will add hours tomorrow');
    const dashes = [
      { id: 'd1', points: [[8, 15.2], [9, 15.2]] },
      { id: 'd2', points: [[30, 15.3], [31, 15.3]] }
    ];
    const r = readingRows([...line, ...dashes]);
    expect(r.rows).toHaveLength(1);
    expect(r.stray.sort()).toEqual(['d1', 'd2']);
  });
  it('a wrapped line reads as two rows, top first', () => {
    const r = readingRows([...written('anything while preparing', 7, 14), ...written('John Crew called Friday', 5, 10)]);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].every((b) => b.minY < 12.5)).toBe(true);
  });
  it('a speck far out at the row\'s end is stray', () => {
    const r = readingRows([...written('Wed meeting'), letter(60, 10, { id: 'tick' })]);
    expect(r.stray).toEqual(['tick']);
  });
  it('no ink: no rows', () => {
    expect(readingRows([])).toEqual({ rows: [], stray: [], height: 0 });
  });
});

describe('phraseStrokes', () => {
  it('word for word when the gaps are clear', () => {
    const text = 'Send IFR set to city Friday';
    const strokes = written(text);
    const [a, b] = span(text, 'Friday');
    const got = phraseStrokes(strokes, text, a, b);
    expect(got.how).toBe('words');
    expect(got.ids).toEqual(idsOf(strokes.filter((s) => s.id.endsWith(':F') || /:[riday]$/.test(s.id)).slice(-6)));
    expect(got.boxes).toHaveLength(1);
    expect(got.boxes[0].minX).toBeCloseTo(strokes[strokes.length - 6].points[0][0]);
  });

  it('a phrase of two words takes both', () => {
    const text = 'install next week';
    const strokes = written(text);
    const [a, b] = span(text, 'next week');
    const got = phraseStrokes(strokes, text, a, b);
    expect(got.how).toBe('words');
    expect(got.ids).toEqual(idsOf(strokes.slice(7)));
  });

  it('a task line drops its box before counting', () => {
    const text = 'Pack ladder Monday';
    const box = { id: 'box', points: [[1, 10], [2.8, 10], [2.8, 12], [1, 12], [1, 10]] };
    const strokes = [box, ...written(text, 4.2)];
    const [a, b] = span(text, 'Monday');
    const got = phraseStrokes(strokes, text, a, b, { task: true });
    expect(got.ids).not.toContain('box');
    expect(got.ids).toEqual(idsOf(strokes.slice(-6)));
  });

  it('stray ink of the next line is never marked', () => {
    const text = 'hours tomorrow';
    const strokes = [...written(text), { id: 'dash', points: [[20, 15.4], [21.5, 15.4]] }];
    const got = phraseStrokes(strokes, text, ...span(text, 'tomorrow'));
    expect(got.ids).not.toContain('dash');
    expect(got.ids).toHaveLength(8);
  });

  it('a phrase on the second row of a wrapped line is underlined there', () => {
    const text = 'Bill will scan today and schedule the crane rails';
    const strokes = [...written('Bill will scan today and', 5, 10), ...written('schedule the crane rails', 7, 14)];
    const got = phraseStrokes(strokes, text, ...span(text, 'crane'));
    expect(got.how).toBe('words');
    expect(got.boxes).toHaveLength(1);
    expect(got.boxes[0].minY).toBeGreaterThan(13);
  });

  it('a dash written apart still splits word for word', () => {
    const text = 'schedule-just sent out Tuesday';
    const strokes = written('schedule - just sent out Tuesday');
    const got = phraseStrokes(strokes, text, ...span(text, 'Tuesday'));
    expect(got.how).toBe('words');
    expect(got.ids).toEqual(idsOf(strokes.slice(-7)));
  });

  it('no clear word gaps: in proportion (near), else the whole line', () => {
    // Written with word gaps no wider than letter gaps: no split stands out.
    const text = 'aaaa bbbb cccc dddd tomorrow';
    const strokes = written(text, 5, 10, { wordGap: 0.15 });
    const got = phraseStrokes(strokes, text, ...span(text, 'tomorrow'));
    expect(['near', 'line']).toContain(got.how);
    if (got.how === 'line') expect(got.ids).toHaveLength(strokes.length);
    else expect(got.ids.length).toBeLessThan(strokes.length);
  });

  it('one blob for several words: the whole line, said so', () => {
    const text = 'see you Friday';
    const blob = [{ id: 'b1', points: [[5, 10], [12, 12], [20, 10]] }, { id: 'b2', points: [[5, 11], [20, 11]] },
      { id: 'b3', points: [[6, 10], [19, 12]] }, { id: 'b4', points: [[7, 10], [18, 12]] }, { id: 'b5', points: [[8, 10], [17, 12]] },
      { id: 'b6', points: [[9, 10], [16, 12]] }];
    const got = phraseStrokes(blob, text, ...span(text, 'Friday'));
    expect(got.how).toBe('line');
    expect(got.ids.sort()).toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'b6']);
  });

  it('too little ink for the text: no mark', () => {
    const text = 'Roof Trusses come tomorrow - install next week';
    const few = written('Roof').slice(0, 3);
    expect(few.length).toBeLessThan(SPARSE_INK * text.replace(/\s/g, '').length);
    expect(phraseStrokes(few, text, ...span(text, 'tomorrow'))).toBe(null);
  });

  it('boundaries: no ink, a span outside the text, an empty span', () => {
    expect(phraseStrokes([], 'Friday', 0, 6)).toBe(null);
    expect(phraseStrokes(written('Friday'), 'Friday', 0, 9)).toBe(null);
    expect(phraseStrokes(written('Friday'), 'Friday', 3, 3)).toBe(null);
    expect(phraseStrokes(written('Friday'), 'Friday', -1, 6)).toBe(null);
  });

  it('a one-word line is all its ink', () => {
    const strokes = written('12/14');
    expect(phraseStrokes(strokes, '12/14', 0, 5)).toMatchObject({ how: 'words', ids: idsOf(strokes) });
  });
});

describe('markShapes / inReadingFrame', () => {
  const box = { minX: 10, maxX: 20, minY: 30, maxY: 32 };
  it('unturned: the underline sits just below the box', () => {
    const s = markShapes(box, 0, 0.5);
    expect(s.underline).toEqual([[10, 32.5], [20, 32.5]]);
    expect(s.corners).toEqual([[10, 30], [20, 30], [20, 32.5], [10, 32.5]]);
  });
  it.each([90, 180, 270])('turned %i°: turning the stored shape upright gives the reading-frame underline', (rot) => {
    const s = markShapes(box, rot, 0.5);
    const up = s.underline.map(([x, y]) => rotatePoint(x, y, rot, NOMINAL_FRAME).map((v) => +v.toFixed(6)));
    expect(up).toEqual([[10, 32.5], [20, 32.5]]);
  });
  it('reading frame: a copy only when turned', () => {
    const strokes = [{ id: 'a', lineId: 'L', points: [[1, 2, 99, 400]] }];
    expect(inReadingFrame(strokes, 0)).toBe(strokes);
    const turned = inReadingFrame(strokes, 90);
    expect(turned[0]).toEqual({ id: 'a', points: [rotatePoint(1, 2, 90, NOMINAL_FRAME).concat([99, 400])] });
    expect(strokes[0].points[0]).toEqual([1, 2, 99, 400]);
  });
});

describe('docDateRefs / pageDateMarks', () => {
  const line = (id, text, indentLevel = 0, extra = {}) => ({ id, text, indentLevel, parentId: null, checked: null, yBounds: null, ...extra });
  function page() {
    const strokes = [
      ...written('Meeting notes', 5, 4).map((s) => ({ ...s, lineId: 'L1' })),
      ...written('Trusses come tomorrow', 9, 10).map((s) => ({ ...s, lineId: 'L2' })),
      { ...letter(40, 10), id: 'gone', lineId: 'L2', textless: true }
    ];
    return {
      transcript: { lines: [line('L1', 'Meeting notes'), line('L2', 'Trusses come tomorrow', 1)] },
      strokes
    };
  }
  const entry = { days: { '2026-11-04': 10 }, linked: true, lineDays: [0, 0] };

  it('refs come from the doc\'s own lines, anchored on the index entry', () => {
    const refs = docDateRefs(page(), entry);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({ lineIndex: 1, phrase: 'tomorrow', from: '2026-11-05', writtenDay: '2026-11-04' });
    expect(docDateRefs({ transcript: { lines: [] } }, entry)).toEqual([]);
    expect(docDateRefs(null, null)).toEqual([]);
  });

  it('trusted: the phrase\'s strokes, the indent taken off the offsets, textless ink left out', () => {
    const doc = page();
    const marks = pageDateMarks(doc, docDateRefs(doc, entry), { trusted: true });
    expect(marks).toHaveLength(1);
    expect(marks[0].lineId).toBe('L2');
    expect(marks[0].ink.how).toBe('words');
    expect(marks[0].ink.ids).toHaveLength(8);
    expect(marks[0].ink.ids).not.toContain('gone');
    expect(marks[0].ink.shapes).toHaveLength(1);
  });

  it('untrusted: listed, never on the ink', () => {
    const doc = page();
    const marks = pageDateMarks(doc, docDateRefs(doc, entry), { trusted: false });
    expect(marks[0].ink).toBe(null);
  });

  it('a line with no linked ink: no ink', () => {
    const doc = page();
    doc.strokes = doc.strokes.filter((s) => s.lineId !== 'L2');
    expect(pageDateMarks(doc, docDateRefs(doc, entry), { trusted: true })[0].ink).toBe(null);
  });

  it('reading order: line, then position', () => {
    const refs = [{ lineIndex: 1, start: 20, end: 24 }, { lineIndex: 0, start: 9, end: 12 }, { lineIndex: 1, start: 2, end: 5 }];
    expect(pageDateMarks({ transcript: { lines: [] } }, refs, { trusted: false }).map((m) => `${m.lineIndex}:${m.start}`))
      .toEqual(['0:9', '1:2', '1:20']);
  });
});

describe('markTone / markChipText', () => {
  it('tone by direction and firmness', () => {
    expect(markTone({ from: '2026-11-05', dir: 'ahead', firm: true })).toBe('ahead');
    expect(markTone({ from: '2026-11-04', dir: 'same', firm: true })).toBe('ahead');
    expect(markTone({ from: '2026-10-26', dir: 'back', firm: true })).toBe('back');
    expect(markTone({ from: '2026-10-30', dir: 'back', firm: false })).toBe('guess');
    expect(markTone({ from: null })).toBe('unknown');
    expect(markTone(null)).toBe('unknown');
  });
  it('chip: the day, when it was written, and "in this line" when unsure', () => {
    expect(markChipText({ from: '2026-11-05', unit: 'day', firm: true, writtenDay: '2026-11-04', ink: { how: 'words' } }))
      .toEqual({ day: 'Thu Nov 5', written: 'written Wed Nov 4', where: '' });
    expect(markChipText({ from: '2026-10-30', unit: 'day', firm: false, writtenDay: '2026-11-04', ink: { how: 'line' } }))
      .toEqual({ day: 'Fri Oct 30 ?', written: 'written Wed Nov 4', where: 'in this line' });
    expect(markChipText({ from: '2026-11-09', unit: 'week', firm: true, writtenDay: '2026-11-04', ink: null }).day).toBe('Wk of Nov 9');
    expect(markChipText({ phrase: 'Friday', from: null, ink: null })).toEqual({ day: 'Friday', written: 'day written unknown', where: '' });
  });
});
