import { describe, it, expect } from 'vitest';
import { sittingText, rowsShown, MIN_ROWS, ROW_PX } from '../viewer/feed-lines.js';

const line = (id, text, more = {}) => ({ id, text, indentLevel: 0, checked: null, ...more });
const stroke = (id, lineId = null, more = {}) => ({ id, lineId, ...more });

function page(lines, strokes) {
  return { transcript: { lines }, strokes };
}

describe('sittingText', () => {
  const s = [stroke('a', 'l1'), stroke('b', 'l2'), stroke('c', 'l3')];
  const doc = page([
    line('l1', 'Canopy call'), line('l2', 'Recheck plate', { checked: false }),
    line('typed', 'added by hand', { indentLevel: 1 }), line('l3', 'Later note')
  ], s);

  it('gives a trusted page only the lines of the sitting, a no-ink line with the line above', () => {
    const t = sittingText(doc, new Set([s[0], s[1]]), { trusted: true });
    expect(t.kind).toBe('lines');
    expect(t.lines.map((l) => l.text)).toEqual(['Canopy call', 'Recheck plate', 'added by hand']);
    expect(t.lines[1]).toMatchObject({ index: 1, task: 'todo', depth: 0 });
    expect(sittingText(doc, new Set([s[2]]), { trusted: true })).toMatchObject({ lines: [{ text: 'Later note' }] });
  });

  it('leaves no-ink lines out under a tag filter', () => {
    const t = sittingText(doc, new Set([s[0], s[1]]), { trusted: true, scoped: true });
    expect(t.lines.map((l) => l.id)).toEqual(['l1', 'l2']);
  });

  it('a no-ink line before any inked one goes with the first inked one', () => {
    const d = page([line('t', 'Typed'), line('l1', 'Inked')], [s[0]]);
    expect(sittingText(d, new Set([s[0]]), { trusted: true }).lines.map((l) => l.text)).toEqual(['Typed', 'Inked']);
  });

  it('gives an untrusted page all its text, and says so unless the sitting is the whole page', () => {
    expect(sittingText(doc, new Set([s[0]]), { trusted: false })).toMatchObject({ kind: 'page', lines: [{ text: 'Canopy call' }, {}, {}, {}] });
    expect(sittingText(doc, new Set(s), { trusted: false }).kind).toBe('lines');
  });

  it('says none on a page with no text, unread for ink its text leaves out, not-text when all of it is marked so', () => {
    const raw = stroke('x');
    const mark = stroke('y', null, { textless: true });
    const d = page(doc.transcript.lines, [...s, raw, mark]);
    expect(sittingText(d, new Set([raw]), { trusted: true }).kind).toBe('unread');
    expect(sittingText(d, new Set([raw, mark]), { trusted: true }).kind).toBe('unread');
    expect(sittingText(d, new Set([mark]), { trusted: true }).kind).toBe('not-text');
    expect(sittingText(page([], [raw]), new Set([raw]), { trusted: false }).kind).toBe('none');
    expect(sittingText(null, new Set(), { trusted: false }).kind).toBe('none');
    expect(sittingText(page([line('l1', ' ')], [s[0]]), new Set([s[0]]), { trusted: true }).kind).toBe('none');
  });

  it('keeps task state and marks a sketch', () => {
    const one = (l) => sittingText(page([l], [s[0]]), new Set([s[0]]), { trusted: true });
    expect(one(line('l1', 'Do it', { checked: true }))).toMatchObject({ lines: [{ task: 'done' }] });
    expect(one(line('l1', 'Plan', { kind: 'sketch' }))).toMatchObject({ lines: [{ sketch: true, task: null }] });
  });
});

describe('indents', () => {
  it('start at the margin and keep their steps', () => {
    const s = stroke('a', 'l1');
    const d = page([line('l1', 'Title'), line('l2', 'one', { indentLevel: 1 }), line('l3', 'two', { indentLevel: 3 })], [s]);
    expect(sittingText(d, new Set([s]), { trusted: true }).lines.map((l) => l.depth)).toEqual([0, 1, 3]);
    // A sitting that starts indented.
    const t = stroke('b', 'l2');
    const e = page(d.transcript.lines, [s, t]);
    expect(sittingText(e, new Set([t]), { trusted: true }).lines.map((l) => l.depth)).toEqual([0, 2]);
  });
});

describe('rowsShown', () => {
  it('fills the ink height, never under the minimum, never hides a single line', () => {
    expect(rowsShown(3, 0)).toBe(3);
    expect(rowsShown(20, 0)).toBe(MIN_ROWS);
    expect(rowsShown(MIN_ROWS + 1, 0)).toBe(MIN_ROWS + 1);
    expect(rowsShown(20, ROW_PX * 10)).toBe(10);
  });
});
