/** Hiding strokes, the stores: entering and leaving, loops and clicks as steps, and nothing but the sheet touched. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

const docs = {};
const { savePage } = vi.hoisted(() => ({ savePage: vi.fn() }));
vi.mock('$lib/storage/local-store.js', async (orig) => ({ ...(await orig()), savePage, getPage: vi.fn(async (b, p) => docs[`${b}/${p}`] || null) }));

import { dataRoot, dataFolderReady } from '$stores/settings.js';
import { viewerMode, navigateTo, notePagesWritten } from '$stores/viewer.js';
import { unsavedChanges } from '$stores/storage.js';
import { toast, undoToast, dismissToast } from '$stores/toast.js';
import * as S from '$stores/sheets.js';
import * as A from '$stores/sheet-actions.js';
import * as H from '$stores/sheet-hide.js';
import { placedItems } from '$stores/sheet-ink.js';
import { setLocked } from '$lib/sheets/edits.js';
import { NCODE_INCH } from '$lib/print/print-layout.js';

let files;
const ok = (result) => ({ ok: true, result });
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const doc = () => ({ strokes: [
  { id: 'title', points: [[10, 10], [20, 10]] }, { id: 'man', points: [[10, 30], [30, 50]] }, { id: 'bag', points: [[40, 30], [50, 50]] }] });
const item = () => get(S.sheet).items[0];
/** Page units → where that is on the sheet now. */
const on = (x, y) => {
  const { item: i, geo, box } = get(placedItems)[0];
  return { x: box.x + (x - geo.x0) * NCODE_INCH * i.scale, y: box.y + (y - geo.y0) * NCODE_INCH * i.scale };
};
const loop = (x0, y0, x1, y1) => H.takeLoop([on(x0, y0), on(x1, y0), on(x1, y1), on(x0, y1)]);
const click = (x, y) => { const p = on(x, y); return H.takeClick(p.x, p.y, 0.05); };

beforeEach(async () => {
  files = {};
  docs['1211/17'] = doc();
  window.sheetsAPI = {
    list: async () => ok(Object.keys(files).map((id) => ({ id, state: 'ok', name: 'One' }))),
    read: async (_r, id) => ok(files[id] ?? null),
    save: async (_r, id, text) => { files[id] = text; return ok(true); }
  };
  dataRoot.set('/a');
  dataFolderReady.set(true);
  S.openSheetId.set(null);
  viewerMode.set('sheets');
  await A.createSheet({ name: 'One', w: 18, h: 24 });
  await settle();
  await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
  H.startHiding('i1');
});
afterEach(async () => { H.stopHiding(); await S.flushSheets(); });

const hiding = () => !!get(H.hidingPlaced);

describe('loops and clicks', () => {
  it('hides, brings back and keeps, one undo step each, the mode staying on', () => {
    const before = on(30, 50);
    expect(loop(5, 5, 25, 15)).toBe(true);
    expect(item().hidden).toEqual(['title']);
    expect(on(30, 50).x).toBeCloseTo(before.x, 9);
    expect(on(30, 50).y).toBeCloseTo(before.y, 9);
    H.setHideTool('show');
    expect(click(15, 10)).toBe(true);
    expect(item().hidden).toBeUndefined();
    H.setHideTool('only');
    expect(loop(5, 25, 35, 55)).toBe(true);
    expect(item().only).toEqual(['man']);
    S.undoSheet();
    expect(item().only).toBeUndefined();
    S.undoSheet();
    expect(item().hidden).toEqual(['title']);
    S.undoSheet();
    expect(item().hidden).toBeUndefined();
    expect(hiding()).toBe(true);
  });
  it('writes the sheet alone: no page, nothing unsaved', async () => {
    loop(5, 5, 25, 15);
    await S.flushSheets();
    expect(JSON.parse(files[get(S.openSheetId)]).items[0].hidden).toEqual(['title']);
    expect(savePage).not.toHaveBeenCalled();
    expect(get(unsavedChanges)).toBe(false);
    expect(docs['1211/17']).toEqual(doc());
  });
  it('says why nothing changed: an empty loop or box, the last ink', () => {
    expect(loop(60, 60, 65, 65)).toBe(false);
    expect(get(H.hideNote)).toBe('No strokes in that loop.');
    expect(H.takeLoop([on(60, 60), on(65, 60), on(65, 65), on(60, 65)], 'box')).toBe(false);
    expect(get(H.hideNote)).toBe('No strokes in that box.');
    H.setHideTool('show');
    expect(H.takeLoop([on(5, 5), on(25, 5), on(25, 15), on(5, 15)], 'box')).toBe(false);
    expect(get(H.hideNote)).toBe('No hidden strokes in that box.');
    H.setHideTool('hide');
    expect(loop(0, 0, 60, 60)).toBe(false);
    expect(get(H.hideNote)).toMatch(/Remove/);
    expect(item().hidden).toBeUndefined();
    H.setHideTool('only');
    expect(get(H.hideNote)).toBe('');
  });
  it('a click says whether it was on a stroke: beside the ink, and always with Keep only, it begins a box', () => {
    loop(60, 60, 65, 65);
    expect(click(60, 60)).toBe(false);
    expect(get(H.hideNote)).toBe('');
    H.setHideTool('only');
    expect(click(15, 10)).toBe(false);
    expect(item().only).toBeUndefined();
    H.setHideTool('hide');
    expect(click(15, 10)).toBe(true);
    expect(click(20, 40)).toBe(true);
    // The last one stays, but the click was on it, so no box.
    expect(click(45, 40)).toBe(true);
    expect(get(H.hideNote)).toMatch(/Remove/);
    expect(item().hidden).toEqual(['title', 'man']);
  });
  it('follows a page written while hiding', async () => {
    loop(5, 5, 25, 15);
    docs['1211/17'].strokes.push({ id: 'new', points: [[1, 1], [2, 60]] });
    notePagesWritten([{ book: '1211', pageId: '17' }]);
    await settle();
    expect(hiding()).toBe(true);
    expect(loop(0, 0, 3, 62)).toBe(true);
    expect(item().hidden).toEqual(['title', 'new']);
  });
  it('Show all brings everything back, with Undo in the message', async () => {
    loop(5, 5, 25, 15);
    H.showAllStrokes('i1');
    expect(item().hidden).toBeUndefined();
    expect(get(toast).text).toMatch(/1 stroke /);
    await undoToast();
    expect(item().hidden).toEqual(['title']);
  });
});

describe('leaving', () => {
  it.each([
    ['Done', () => H.stopHiding()],
    ['another sheet or the list', () => S.openSheetId.set(null)],
    ['another view', () => navigateTo('library')],
    ['another selection', () => S.selectItem(null)],
    ['a lock', () => S.editSheet((s) => setLocked(s, 'i1', true))],
    ['a freeze', () => A.freezeOpenSheet()],
    ['its removal', () => A.removeFromSheet('i1')],
    ['undoing its Add', () => S.undoSheet()]
  ])('%s ends it', async (_n, leave) => {
    expect(hiding()).toBe(true);
    await leave();
    await settle();
    expect(hiding()).toBe(false);
  });
  it('stays ended when Undo brings the item back', () => {
    A.removeFromSheet('i1');
    S.undoSheet();
    S.selectItem('i1');
    expect(hiding()).toBe(false);
  });
  it('does not start on a locked item or a frozen sheet, and says why', async () => {
    S.editSheet((s) => setLocked(s, 'i1', true));
    dismissToast();
    H.startHiding('i1');
    expect(hiding()).toBe(false);
    expect(get(toast).text).toMatch(/locked/);
    await A.freezeOpenSheet();
    H.startHiding('i1');
    expect(hiding()).toBe(false);
    expect(get(toast).text).toMatch(/frozen/);
  });
});
