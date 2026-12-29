/** Dragging, the stores: one step and one save however long it is, and nothing written while it goes on. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

const { savePage } = vi.hoisted(() => ({ savePage: vi.fn() }));
const doc = () => ({ strokes: [{ id: 's1', points: [[10, 10], [40, 50]] }] });
vi.mock('$lib/storage/local-store.js', async (orig) => ({ ...(await orig()), savePage, getPage: vi.fn(async (_b, p) => (p === '99' ? null : doc())) }));

import { dataRoot, dataFolderReady } from '$stores/settings.js';
import { viewerMode } from '$stores/viewer.js';
import { unsavedChanges } from '$stores/storage.js';
import { toast, undoToast } from '$stores/toast.js';
import * as S from '$stores/sheets.js';
import * as A from '$stores/sheet-actions.js';
import * as M from '$stores/sheet-move.js';
import { placedItems } from '$stores/sheet-ink.js';
import { setLocked } from '$lib/sheets/edits.js';

let files;
let writes;
const ok = (result) => ({ ok: true, result });
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const box = (n) => get(placedItems)[n].box;
const FREE = { reach: 0 };
const all = () => S.selectItems(get(S.sheet).items.map((i) => i.id));

beforeEach(async () => {
  files = {};
  writes = 0;
  window.sheetsAPI = {
    list: async () => ok([]), read: async (_r, id) => ok(files[id] ?? null),
    save: async (_r, id, text) => { writes++; files[id] = text; return ok(true); }
  };
  dataRoot.set('/a');
  dataFolderReady.set(true);
  S.openSheetId.set(null);
  viewerMode.set('sheets');
  await A.createSheet({ name: 'One', size: 'p1824', landscape: false });
  await settle();
  for (const p of ['1', '2', '3']) await A.addToSheet({ kind: 'page', book: '1211', page: p });
  await S.flushSheets();
  writes = 0;
});
afterEach(async () => { vi.useRealTimers(); M.cancelDrag(); M.endNudge(); await S.flushSheets(); });

describe('a drag', () => {
  it('changes nothing until it ends, then is one step and one save', async () => {
    const before = get(S.sheet);
    const was = [box(0), box(1)];
    expect(M.startMove(new Set(['i1', 'i2']))).toBe(true);
    for (let i = 1; i <= 50; i++) M.dragBy(i / 50, i / 25, FREE);
    expect(get(S.sheet)).toBe(before);
    expect(get(M.moving)).toMatchObject({ dx: 1, dy: 2 });
    expect(M.finishDrag()).toBe(true);
    expect(get(M.moving)).toBeNull();
    [0, 1].forEach((n) => { expect(box(n).x).toBeCloseTo(was[n].x + 1, 9); expect(box(n).y).toBeCloseTo(was[n].y + 2, 9); });
    await S.flushSheets();
    expect(writes).toBe(1);
    S.undoSheet();
    expect(get(S.sheet)).toBe(before);
    expect(savePage).not.toHaveBeenCalled();
    expect(get(unsavedChanges)).toBe(false);
  });
  it('cancelled, or back where it was: no step', () => {
    const before = get(S.sheet);
    M.startMove(new Set(['i1']));
    M.dragBy(3, 3, FREE);
    M.cancelDrag();
    expect(M.finishDrag()).toBe(false);
    M.startMove(new Set(['i1']));
    M.dragBy(3, 3, FREE);
    M.dragBy(0, 0, FREE);
    expect(M.finishDrag()).toBe(false);
    expect(get(S.sheet)).toBe(before);
  });
  it('locked items stay, others snap to them; a frozen sheet moves nothing', async () => {
    S.editSheet((s) => setLocked(s, 'i1', true));
    expect(M.startMove(new Set(['i1']))).toBe(false);
    expect(M.startMove(new Set(['i1', 'i2']))).toBe(true);
    M.dragBy(box(0).x - box(1).x + 0.05, 0, { reach: 0.1 });
    M.finishDrag();
    expect(box(1).x).toBeCloseTo(box(0).x, 9);
    await A.freezeOpenSheet();
    expect(M.startMove(new Set(['i2']))).toBe(false);
    S.selectItem('i2');
    expect(M.startResize({ x: 1, y: 1 })).toBe(false);
    expect(M.nudge(1, 0)).toBe(false);
  });
  it('Shift keeps it straight; Ctrl drops the snap', () => {
    const was = box(1);
    M.startMove(new Set(['i2']));
    M.dragBy(1.5, 0.4, { ...FREE, straight: true });
    expect(get(M.moving)).toMatchObject({ dx: 1.5, dy: 0 });
    const near = box(0).x - was.x + 0.05;
    M.dragBy(near, 0, { reach: 0.1, flip: true });
    expect(get(M.moving).dx).toBe(near);
    expect(get(M.moving).guides).toEqual([]);
  });
  it('a corner makes them larger in proportion, the opposite one staying', () => {
    all();
    const [a, b] = [box(0), box(1)];
    M.startResize({ x: 1, y: 1 });
    const u = { w: 0, h: 0, ...get(placedItems).reduce((m, p) => ({ x: Math.min(m.x, p.box.x), y: Math.min(m.y, p.box.y), r: Math.max(m.r, p.box.x + p.box.w), b: Math.max(m.b, p.box.y + p.box.h) }), { x: 99, y: 99, r: 0, b: 0 }) };
    M.dragBy(-(u.r - u.x) / 2, -(u.b - u.y) / 2, FREE);
    M.finishDrag();
    expect(box(0).w).toBeCloseTo(a.w / 2, 9);
    expect(box(1).x - u.x).toBeCloseTo((b.x - u.x) / 2, 9);
    S.undoSheet();
    expect(box(0).w).toBeCloseTo(a.w, 9);
  });
});

describe('arrow keys', () => {
  it('held: written once, when let go; presses close together are one step', () => {
    vi.useFakeTimers();
    S.selectItem('i1');
    const start = get(S.sheet);
    const x = box(0).x;
    for (let i = 0; i < 8; i++) M.nudge(1 / 8, 0);
    expect(get(S.sheet)).toBe(start);
    M.endNudge();
    expect(box(0).x).toBeCloseTo(x + 1, 9);
    vi.advanceTimersByTime(400);
    M.nudge(0, 1);
    M.endNudge();
    vi.advanceTimersByTime(3000);
    M.nudge(1, 0);
    M.endNudge();
    S.undoSheet();
    expect(box(0).x).toBeCloseTo(x + 1, 9);
    S.undoSheet();
    expect(get(S.sheet)).toBe(start);
  });
});

describe('several at once', () => {
  it('Remove is one step, with Undo', async () => {
    all();
    A.removeFromSheet(...get(S.selectedItems));
    expect(get(S.sheet).items).toEqual([]);
    expect(get(toast).text).toMatch(/3 items/);
    await undoToast();
    expect(get(S.sheet).items).toHaveLength(3);
  });
  it('align and Tidy up are one step each; Tidy up that cannot fit says so', () => {
    all();
    const start = get(S.sheet);
    A.alignSelected('left');
    expect(box(1).x).toBeCloseTo(box(0).x, 9);
    S.undoSheet();
    expect(get(S.sheet)).toBe(start);
    A.tidyUp(); // the first page fills the margins, so the other two have no room
    expect(get(S.sheet)).toBe(start);
    expect(get(toast).text).toMatch(/don’t fit/);
  });
});

describe('a page from Add', () => {
  it('lands where it is let go, as one step', async () => {
    const start = get(S.sheet);
    await M.startCarry({ source: { kind: 'page', book: '1211', page: '4' }, name: 'P4', x: 0, y: 0 });
    const { placed } = get(M.carried);
    const by = M.carriedAt(placed, 9.3, 5.7, FREE);
    await M.dropCarried((p) => { const b = M.carriedAt(p, 9.3, 5.7, FREE); return { x: p.box.x + b.dx, y: p.box.y + b.dy }; });
    expect(box(3).x + box(3).w / 2).toBeCloseTo(9.3, 9);
    expect(box(3).y).toBeCloseTo(placed.box.y + by.dy, 9);
    expect([...get(S.selectedItems)]).toEqual(['i4']);
    S.undoSheet();
    expect(get(S.sheet)).toBe(start);
  });
  it('dropped elsewhere, or its page gone: nothing', async () => {
    const start = get(S.sheet);
    await M.startCarry({ source: { kind: 'page', book: '1211', page: '4' }, name: 'P4', x: 0, y: 0 });
    M.cancelCarry();
    await M.dropCarried(() => ({ x: 0, y: 0 }));
    await M.startCarry({ source: { kind: 'page', book: '1211', page: '99' }, name: 'P99', x: 0, y: 0 });
    expect(get(M.carried).placed).toBeNull();
    await M.dropCarried(() => ({ x: 0, y: 0 }));
    expect(get(S.sheet)).toBe(start);
    expect(get(toast).text).toMatch(/not added/);
  });
});
