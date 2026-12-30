import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readSheet, newSheet, newSheetId, serializeSheet, captionOf } from '../sheets/normalize.js';
import * as E from '../sheets/edits.js';
import { emptySheetHistory, recordSheet, endMerge, stepSheet, SHEET_UNDO_MAX } from '../sheets/history.js';
import { createAutosave } from '../sheets/autosave.js';
import { sheetHtml } from '../sheets/html.js';
import { captionPlace } from '../sheets/frame.js';
import { prepareInk, profileForStyle } from '../sheets/ink.js';
import { inkGeo, itemBox, isInside } from '../sheets/layout.js';
import { drawArea } from '../sheets/sizes.js';
import { SHEET_ID_RE } from '../../../electron/sheet-store.cjs';

const strokes = [{ id: 's1', points: [[10, 10, 1, 100], [30, 40, 2, 300]], sketch: true, lineId: 'x' }, { id: 's2', points: [[5, 5], [6, 9]] }];
const ink = prepareInk(strokes);
const base = () => newSheet({ name: 'Print', w: 18, h: 24 });
const withPage = (n = 1) => { let s = base(); for (let i = 0; i < n; i++) s = E.addItem(s, { kind: 'page', book: '1211', page: '17' }, ink).sheet; return s; };

describe('readSheet', () => {
  it('fills defaults and keeps unknown fields at every level through a round trip', () => {
    const raw = { version: 1, w: 8, h: 10, later: { a: 1 }, fields: { scaleBar: true }, items: [{ id: 'i1', source: { kind: 'page', book: 1211, page: 17, extra: 1 }, wipe: 3, ink: { hue: 'x' } }] };
    const r = readSheet(JSON.stringify(raw));
    expect(r.ok).toBe(true);
    expect(r.sheet).toMatchObject({ later: { a: 1 }, fields: { scaleBar: true }, marginIn: 1, lineWidthMm: 0.5, frozen: null });
    expect(r.sheet.items[0]).toMatchObject({ source: { book: '1211', page: '17', extra: 1 }, wipe: 3, scale: 1, locked: false, ink: { hue: 'x', pressure: 'marked', grow: true } });
    expect(readSheet(serializeSheet(r.sheet)).sheet).toEqual(r.sheet);
  });
  it.each([['{', 'damaged'], ['[]', 'damaged'], ['{"version":99}', 'newer'], ['{"version":1,"w":18,"h":240}', 'newer'], ['{"version":1,"w":18,"h":24,"template\":"title"}', 'newer'],
    ['{"version":1,"w":18,"h":24,"items\":[{"id":"a","source":{"kind":"page","book":1,"page":1},"crop":"box"}]}', 'newer'], ['{"version":1,"w":18,"h":24,"items\":[{"id":"a"}]}', 'damaged'],
    ['{"version":1,"w":18,"h":24,"items\":{}}', 'damaged'], ['{"version":1,"w":18,"h":24,"frozen\":{}}', 'damaged']])('refuses %s', (t, reason) => {
    expect(readSheet(t)).toMatchObject({ ok: false, reason });
  });
  it('refuses two items with one id, keeps an unknown kind of source', () => {
    const it2 = { id: 'a', source: { kind: 'hologram', ref: 5 } };
    expect(readSheet({ version: 1, w: 18, h: 24, items: [it2, it2] }).ok).toBe(false);
    expect(readSheet({ version: 1, w: 18, h: 24, items: [it2] }).sheet.items[0].source).toEqual(it2.source);
  });
  it('makes ids main accepts', () => {
    expect(newSheetId()).toMatch(SHEET_ID_RE);
    expect(newSheetId(Date.now(), () => 0)).toMatch(SHEET_ID_RE);
  });
});

describe('items', () => {
  it('fills the margins with the first page, sets later ones apart on top', () => {
    const s = withPage(3);
    const area = drawArea(s);
    const boxes = s.items.map((i) => itemBox(i, inkGeo(ink, i)));
    expect(isInside(boxes[0], area)).toBe(true);
    expect(boxes[1].h).toBeCloseTo(boxes[0].h / 2, 6);
    expect(boxes[2].x).not.toBeCloseTo(boxes[1].x, 3);
    expect(s.items.map((i) => i.id)).toEqual(['i1', 'i2', 'i3']);
    expect(new Set(E.addItem(E.removeItem(s, 'i2'), { kind: 'page', book: 1, page: 1 }, ink).sheet.items.map((i) => i.id)).size).toBe(3);
  });
  it('a locked item takes no edit but Unlock', () => {
    const s = E.setLocked(withPage(), 'i1', true);
    for (const next of [E.removeItem(s, 'i1'), E.setTitle(s, 'i1', 'x'), E.setCrop(s, 'i1', 'page'), E.setInk(s, 'i1', { weight: 2 }), E.editItem(s, 'i1', (i) => ({ ...i, x: 9 }))]) expect(next).toBe(s);
    expect(E.setLocked(s, 'i1', false).items[0].locked).toBe(false);
  });
  it('hands the same sheet back when nothing changes', () => {
    const s = withPage();
    expect(E.setCrop(s, 'i1', 'ink')).toBe(s);
    expect(E.setPaper(s, { w: 18, h: 24 })).toBe(s);
    expect(E.renameSheet(s, '  ')).toBe(s);
    expect(E.removeItem(s, 'nope')).toBe(s);
  });
  it('a style brings a copy of its profile; own is the app’s', () => {
    const own = { minWidth: 0.4, maxWidth: 2.2 };
    const s = E.setInk(withPage(), 'i1', { style: 'own' }, own);
    expect(s.items[0].ink.profile).toMatchObject(own);
    expect(E.setInk(s, 'i1', { weight: 99 }).items[0].ink.weight).toBe(E.MAX_WEIGHT);
  });
  it('new pages and sketches come in Fine at 100 %, in between; typed words thicken', () => {
    const s = E.addWords(E.addItem(withPage(), { kind: 'sketch', book: '1211', page: '17', line: 'a' }, ink).sheet, { text: 'A' }).sheet;
    for (const i of s.items.slice(0, 2)) expect(i.ink).toEqual({ pressure: 'marked', style: 'fine', profile: profileForStyle('fine'), weight: 1, grow: 'between' });
    expect(s.items[2].ink).toMatchObject({ weight: 1, grow: true });
    expect(s.items[0].ink.profile).not.toBe(s.items[1].ink.profile);
    // A file that says neither was drawn at 100 % and thickened.
    const old = JSON.parse(serializeSheet(s));
    expect(readSheet(old).sheet.items[0].ink.grow).toBe('between');
    delete old.items[0].ink.weight;
    delete old.items[0].ink.grow;
    expect(readSheet(old).sheet.items[0].ink).toMatchObject({ weight: 1, grow: true });
    for (const [grow, reason] of [['log', 'newer'], [2, 'damaged']]) {
      old.items[0].ink.grow = grow;
      expect(readSheet(old)).toMatchObject({ reason });
    }
  });
  it('changes the lines of several at once, all but locked ones and typed words', () => {
    const s = E.setLocked(E.addWords(withPage(3), { text: 'A' }).sheet, 'i2', true);
    const all = new Set(s.items.map((i) => i.id));
    const next = E.setInkAll(s, all, { weight: 0.1, style: 'brush' });
    expect(next.items.map((i) => i.ink.weight)).toEqual([0.25, 1, 0.25, 1]);
    expect(next.items.map((i) => i.ink.style)).toEqual(['brush', 'fine', 'brush', 'fine']);
    expect(next.items[2].ink.profile).toEqual(profileForStyle('brush'));
    expect(E.setInkAll(next, all, { weight: 0.25 })).toBe(next);
    expect(E.setInkAll(s, new Set(['i2', 'i4']), { weight: 2 })).toBe(s);
    const frozen = E.freezeSheet(s, {}, 'x');
    expect(E.setInkAll(frozen, all, { weight: 2 })).toBe(frozen);
  });
  it('takes any paper within the limits, items staying where they are', () => {
    const s = withPage();
    const wide = E.setPaper(s, { w: 30.5 });
    expect(wide).toMatchObject({ w: 30.5, h: 24, items: s.items });
    for (const bad of [{ w: 3 }, { h: 101 }, { w: NaN }, { h: '12' }]) expect(E.setPaper(s, bad)).toBe(s);
    expect(readSheet(serializeSheet(wide)).sheet).toEqual(wide);
    expect(readSheet({ ...wide, w: undefined })).toMatchObject({ ok: false, reason: 'damaged' });
    expect(readSheet({ ...wide, w: 250 })).toMatchObject({ ok: false, reason: 'newer' });
  });
  it('keeps the margin possible when the paper gets smaller', () => {
    const s = E.setPaper(base(), { marginIn: 6 });
    expect(s.marginIn).toBe(6);
    expect(E.setPaper(s, { w: 8, h: 10 }).marginIn).toBeLessThan(3);
  });
});

describe('freeze', () => {
  const src = { '1211/17': { strokes, rotation: 90, paper: null } };
  it('copies the ink, takes no edit, and reads back the same', () => {
    const s = withPage(2);
    const f = E.freezeSheet(s, src, '2026-12-29T00:00:00Z');
    expect(f.frozen.pages['1211/17'].strokes[0]).toEqual({ id: 's1', sketch: true, points: strokes[0].points });
    for (const next of [E.removeItem(f, 'i1'), E.setLocked(f, 'i1', true), E.setPaper(f, { w: 8, h: 10 }), E.renameSheet(f, 'x'), E.addItem(f, { kind: 'page', book: 1, page: 1 }, ink).sheet, E.freezeSheet(f, {}, 'x')]) expect(next).toBe(f);
    const text = serializeSheet(f);
    expect(text).toContain('{"id":"s2","points":[[5,5],[6,9]]}');
    expect(readSheet(text).sheet).toEqual(f);
    expect(E.unfreezeSheet(f)).toEqual(s);
  });
  it('keeps an empty place for a page that is gone', () => {
    const f = E.freezeSheet(withPage(), { '1211/17': null }, 'now');
    expect(readSheet(serializeSheet(f)).sheet.frozen.pages['1211/17']).toBeNull();
  });
});

describe('undo', () => {
  it('steps back and forward, merges a run, forgets redo on a new change', () => {
    let h = emptySheetHistory();
    h = recordSheet(h, 'a');
    h = recordSheet(h, 'b', 'w');
    h = recordSheet(h, 'c', 'w');
    expect(h.past).toEqual(['a', 'b']);
    h = recordSheet(endMerge(h), 'd', 'w');
    expect(h.past).toEqual(['a', 'b', 'd']);
    const u = stepSheet(h, 'e', 'undo');
    expect(u.sheet).toBe('d');
    expect(stepSheet(u.history, 'd', 'redo').sheet).toBe('e');
    expect(recordSheet(u.history, 'd').future).toEqual([]);
    expect(stepSheet(emptySheetHistory(), 'x', 'undo')).toBeNull();
  });
  it('is capped', () => {
    let h = emptySheetHistory();
    for (let i = 0; i < SHEET_UNDO_MAX + 20; i++) h = recordSheet(h, i);
    expect(h.past).toHaveLength(SHEET_UNDO_MAX);
    expect(h.past.at(-1)).toBe(SHEET_UNDO_MAX + 19);
  });
});

describe('autosave', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it('writes only the last state, once things are quiet', async () => {
    const write = vi.fn(async () => {});
    const states = [];
    const a = createAutosave({ write, delay: 100, onState: (s) => states.push(s.state) });
    a.schedule('k', 1); a.schedule('k', 2); a.schedule('j', 3);
    await vi.advanceTimersByTimeAsync(99);
    expect(write).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(write.mock.calls).toEqual([['k', 2], ['j', 3]]);
    expect(a.waiting()).toBe(0);
    expect(states.at(-1)).toBe('saved');
  });
  it('keeps a failed save and writes it on the next flush', async () => {
    const write = vi.fn().mockRejectedValueOnce(new Error('disk full')).mockResolvedValue();
    const onState = vi.fn();
    const a = createAutosave({ write, onState, delay: 100 });
    a.schedule('k', 1);
    expect(await a.flush()).toBe(false);
    expect(onState).toHaveBeenLastCalledWith({ state: 'failed', error: 'disk full' });
    expect(a.peek('k')).toBe(1);
    expect(await a.flush()).toBe(true);
    expect(a.waiting()).toBe(0);
  });
  it('an edit during a write is not lost', async () => {
    let done;
    const write = vi.fn(() => new Promise((r) => { done = r; }));
    const a = createAutosave({ write, delay: 100 });
    a.schedule('k', 1);
    const first = a.flush();
    await Promise.resolve(); await Promise.resolve();
    a.schedule('k', 2);
    done();
    await first;
    expect(a.peek('k')).toBe(2);
    const second = a.flush();
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    done();
    await second;
    expect(write.mock.calls.map((c) => c[1])).toEqual([1, 2]);
  });
  it('drop forgets a waiting save', async () => {
    const write = vi.fn(async () => {});
    const a = createAutosave({ write, delay: 100 });
    a.schedule('k', 1);
    await a.drop('k');
    await vi.advanceTimersByTimeAsync(500);
    expect(write).not.toHaveBeenCalled();
  });
});

describe('sheetHtml', () => {
  it('is the exact sheet, white and black, with the caption escaped', () => {
    const s = E.setPaper(withPage(), { w: 24, h: 18, fields: { caption: 'Tom & "Jo" <3' } });
    const html = sheetHtml(s, () => ink);
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('@page{size:24in 18in;margin:0}');
    expect(html).toContain('viewBox="0 0 24000 18000"');
    expect(html).toContain('Tom &amp;');
    expect(html).not.toContain('<3');
    expect(html).not.toMatch(/var\(--/);
  });
  it('leaves out what can’t be read, and the caption when there is none', () => {
    const html = sheetHtml(withPage(), () => null);
    expect(html).not.toContain('<path');
    expect(html).not.toContain('<text');
    expect(captionPlace(base())).toBeNull();
    expect(captionOf({ template: 'margin', fields: { caption: 'x' } })).toBe('');
  });
});
