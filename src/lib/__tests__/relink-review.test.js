/**
 * The Relink review's v4.0.0 controls (V4-28): Link / Don't link on a matched row
 * (one decision path: decisions → reviewRows → buildRelinkSpec → the save), the
 * "Add to…" picker's list, the one Sketch label and the Save summary.
 */
import { describe, it, expect } from 'vitest';
import {
  classifyRelink, defaultDecisions, buildRelinkSpec, reviewRows, reviewCounts, linkedCount, decisionsChanged,
  setRowLink, rowOwnLinked, setLeftoverChoice, addToChoices, saveSummary, LEFTOVER_JOIN, LEFTOVER_SKETCH, LEFTOVER_ADD
} from '../relink.js';
import { planRelink, relinkInk } from '../relink-plan.js';
import { makeOldPage, makeRun, mm, rowY, ORIGIN } from './fixtures/relink-page.js';

const yb = (i) => ({ minY: mm(rowY(i)), maxY: mm(rowY(i) + 2) });

const lines = [
  { id: 'a', text: 'Want multiple solution repair options' },
  { id: 'b', text: 'Press replaced in 2016 - noticed shifting' },
  { id: 'c', text: 'Tm scope: LP has down days every 2 weeks (6hrs-12hrs down)' },
  { id: 'd', text: '(6) Cores through 24" slab and testing' },
  { id: 'e', text: 'GPR' }
];
const ms = [
  { text: 'Want multiple solution repair options', yBounds: yb(0) },
  { text: 'replaced', yBounds: yb(1) },
  { text: 'Press replacd in 2016 - noticed shifting', yBounds: yb(2) },
  { text: 'Tm scope: thought disi, differing weeks (cohrs-hrs down)', yBounds: yb(3) },
  { text: '(6) Cores', yBounds: yb(4) },
  { text: 'GPR', yBounds: yb(5) }
];
const model = classifyRelink(lines, ms);
const leftAt = (j) => model.rows.find((r) => r.type === 'leftover' && r.ms === j);

describe("Don't link on a matched row (V4-28)", () => {
  it('refusing a matched row drops its link from the spec and counts as not linked', () => {
    const base = defaultDecisions(model);
    expect(rowOwnLinked(model.rows.find((r) => r.lineId === 'a'), base)).toBe(true);
    const d = setRowLink(model, base, 'a', false);
    expect(d.link.a).toBe(false);
    expect(rowOwnLinked(model.rows.find((r) => r.lineId === 'a'), d)).toBe(false);
    expect(buildRelinkSpec({ lines: ms }, model, d).links.some((l) => l.lineId === 'a')).toBe(false);
    expect(linkedCount(model, d)).toBe(linkedCount(model) - 1);
    expect(reviewCounts(model, d)).toMatchObject({ matched: 3, refused: 1, dontLink: 0 });
    expect(decisionsChanged(model, d)).toBe(true);
  });

  it('Link again leaves the decisions as they started', () => {
    const base = defaultDecisions(model);
    const d = setRowLink(model, setRowLink(model, base, 'a', false), 'a', true);
    expect(d.link.a).toBeUndefined();
    expect(decisionsChanged(model, d)).toBe(false);
  });

  it('a refused row that was given leftover ink keeps only that ink; its taken fixes follow', () => {
    let d = setLeftoverChoice(model, defaultDecisions(model), 1, LEFTOVER_JOIN, 'b');
    const bRow = reviewRows(model, d).find((r) => r.lineId === 'b');
    const k = bRow.fixes.findIndex((f) => f.to === 'replacd');
    d = { ...d, fixes: { b: [k] } };
    d = setRowLink(model, d, 'b', false);
    const after = reviewRows(model, d).find((r) => r.lineId === 'b');
    expect(after.msAll).toEqual([1]);
    expect(buildRelinkSpec({ lines: ms }, model, d).links.find((l) => l.lineId === 'b').ms).toEqual([1]);
    // "replacd" was in its own reading, which it no longer takes: the fix is dropped.
    expect(d.fixes.b).toBeUndefined();
  });

  it('ignores a row that is not matched or confirm', () => {
    const d = defaultDecisions(model);
    expect(setRowLink(model, d, 'c', false)).toBe(d);   // no ink
    expect(setRowLink(model, d, 'nope', false)).toBe(d);
  });

  it('the save writes a refused matched line unlinked, and the ink preview is unchanged (one matching rule)', () => {
    const doc = makeOldPage();
    const run = makeRun(doc);
    const m = classifyRelink(doc.transcript.lines, run.lines);
    const row = m.rows.find((r) => r.type === 'matched');
    const d = setRowLink(m, defaultDecisions(m), row.lineId, false);
    const spec = buildRelinkSpec(run, m, d);
    const out = planRelink(doc.transcript.lines, spec, doc.strokes, ORIGIN);
    const inkOfRow = relinkInk(doc, run).byMs[row.ms];
    expect(inkOfRow.length).toBeGreaterThan(0);
    for (const id of inkOfRow) expect(out.lineIdAssignments.get(id)).toBe(null);
    expect(out.lines.find((l) => l.id === row.lineId).yBounds).toBe(null);
    expect(out.linked).toBe(m.counts.matched - 1);
  });
});

describe('"Add to…" choices (V4-28)', () => {
  it('lists the suggestion first, then every line in page order', () => {
    const list = addToChoices(model, leftAt(1));
    expect(list[0]).toMatchObject({ id: 'b', n: 2, suggested: true });
    expect(list.slice(1).map((c) => c.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('filters by #n or words, any case; the suggestion leads only while it matches', () => {
    expect(addToChoices(model, leftAt(1), '#4').map((c) => c.id)).toEqual(['d']);
    expect(addToChoices(model, leftAt(1), '4').map((c) => c.id)).toEqual(['d']);
    expect(addToChoices(model, leftAt(1), 'press SHIFTING').map((c) => c.id)).toEqual(['b', 'b']);
    expect(addToChoices(model, leftAt(1), 'zzz')).toEqual([]);
    expect(addToChoices(null, null)).toEqual([]);
  });
});

describe('The one Sketch label (V4-28)', () => {
  it('goes into the spec only with a sketch and a label, and names the sketch line', () => {
    let d = setLeftoverChoice(model, defaultDecisions(model), 1, LEFTOVER_SKETCH);
    expect(buildRelinkSpec({ lines: ms }, model, d).sketchLabel).toBeUndefined();
    d = { ...d, sketchLabel: '  Floor plan ' };
    expect(buildRelinkSpec({ lines: ms }, model, d).sketchLabel).toBe('Floor plan');
    const noSketch = { ...defaultDecisions(model), sketchLabel: 'Floor plan' };
    expect(buildRelinkSpec({ lines: ms }, model, noSketch).sketchLabel).toBeUndefined();
    // An empty label leaves the review unchanged.
    expect(decisionsChanged(model, { ...defaultDecisions(model), sketchLabel: '' })).toBe(false);
  });

  it('the save labels the sketch line with it ("Sketch" when none)', () => {
    const doc = makeOldPage();
    const y = rowY(9) + 2.5;
    doc.strokes.push({ id: 's91', startTime: 91, endTime: 92, lineId: null, points: [[60, y + 0.2], [70, y + 0.4]] });
    const run = makeRun(doc, { extra: [{ text: 'garble', y: y + 0.2 }] });
    const m = classifyRelink(doc.transcript.lines, run.lines);
    const d = defaultDecisions(m);
    for (const r of m.rows.filter((x) => x.type === 'leftover')) d.leftover[r.ms] = LEFTOVER_SKETCH;
    const named = planRelink(doc.transcript.lines, buildRelinkSpec(run, m, { ...d, sketchLabel: 'Floor plan' }), doc.strokes, ORIGIN);
    expect(named.lines.find((l) => l.kind === 'sketch').text).toBe('Floor plan');
    const plain = planRelink(doc.transcript.lines, buildRelinkSpec(run, m, d), doc.strokes, ORIGIN);
    expect(plain.lines.find((l) => l.kind === 'sketch').text).toBe('Sketch');
  });
});

describe('saveSummary (V4-28)', () => {
  it('says what the save writes', () => {
    expect(saveSummary(model)).toBe('Writes 3 links');
    let d = setLeftoverChoice(model, defaultDecisions(model), 3, LEFTOVER_JOIN);
    expect(saveSummary(model, d)).toBe('Writes 4 links · 1 added to #3');
    d = setLeftoverChoice(model, d, 4, LEFTOVER_JOIN);
    expect(saveSummary(model, d)).toBe('Writes 5 links · 2 added to 2 lines');
    d = setLeftoverChoice(model, d, 1, LEFTOVER_SKETCH);
    d = setRowLink(model, { ...d, fixes: { c: [0] } }, 'a', false);
    expect(saveSummary(model, d)).toBe('Writes 4 links · 1 word fix · 2 added to 2 lines · 1 sketch · 1 not linked');
  });

  it("counts only the word fixes the save writes: none on a Don't-link row (review fix)", () => {
    let d = setLeftoverChoice(model, defaultDecisions(model), 1, LEFTOVER_JOIN, 'b');
    const bRow = reviewRows(model, d).find((r) => r.lineId === 'b');
    const k = bRow.fixes.findIndex((f) => f.to === 'replacd');
    d = { ...d, fixes: { b: [k] } };
    const writes = Object.keys(buildRelinkSpec({ lines: ms }, model, d).texts).length;
    expect(reviewCounts(model, d).fixes).toBe(writes);
    const plain = { ...defaultDecisions(model), fixes: { b: [0] } };
    const refused = setRowLink(model, plain, 'b', false);
    expect(Object.keys(buildRelinkSpec({ lines: ms }, model, refused).texts)).not.toContain('b');
    expect(reviewCounts(model, refused).fixes).toBe(0);
  });

  it('names new lines and Not text, and is empty when nothing would be linked', () => {
    const d = setLeftoverChoice(model, defaultDecisions(model), 1, LEFTOVER_ADD);
    expect(saveSummary(model, d)).toBe('Writes 3 links · 1 new line');
    const none = classifyRelink([{ id: 'a', text: 'alpha beta' }], [{ text: 'zzzz qqqq', yBounds: yb(0) }]);
    expect(saveSummary(none)).toBe('');
  });
});
