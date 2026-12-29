/** Measure and marking a known length, the store: what a click takes, what ends it, and one undo step. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

const docs = {};
const { savePage } = vi.hoisted(() => ({ savePage: vi.fn() }));
vi.mock('$lib/storage/local-store.js', async (orig) => ({ ...(await orig()), savePage, getPage: vi.fn(async (b, p) => docs[`${b}/${p}`] || null) }));

import { dataRoot, dataFolderReady } from '$stores/settings.js';
import { viewerMode } from '$stores/viewer.js';
import { unsavedChanges } from '$stores/storage.js';
import * as S from '$stores/sheets.js';
import * as A from '$stores/sheet-actions.js';
import * as H from '$stores/sheet-hide.js';
import * as M from '$stores/sheet-measure.js';
import { placedItems } from '$stores/sheet-ink.js';
import { onSheet } from '$lib/sheets/layout.js';
import { setLocked, setPaper, setUnder } from '$lib/sheets/edits.js';

let files;
const ok = (result) => ({ ok: true, result });
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const item = () => get(S.sheet).items[0];
const on = (x, y) => { const { item: i, geo } = get(placedItems)[0]; return onSheet(i, geo, { x, y }); };
const o = { reach: 0.1 };
const mark = () => { M.startKnownLength('i1'); M.takePoint(on(10, 10), o); M.takePoint(on(40, 10), o); };

beforeEach(async () => {
  files = {};
  docs['1211/17'] = { strokes: [{ id: 'dim', points: [[10, 10], [40, 10]] }, { id: 'wall', points: [[10, 20], [10, 60]] }] };
  window.sheetsAPI = {
    list: async () => ok([]), read: async (_r, id) => ok(files[id] ?? null), save: async (_r, id, text) => { files[id] = text; return ok(true); }
  };
  dataRoot.set('/a');
  dataFolderReady.set(true);
  S.openSheetId.set(null);
  viewerMode.set('sheets');
  await A.createSheet({ name: 'One', size: 'archD', landscape: true });
  await settle();
  await A.addToSheet({ kind: 'page', book: '1211', page: '17' });
});
afterEach(async () => { M.stopMeasuring(); await S.flushSheets(); expect(savePage).not.toHaveBeenCalled(); expect(get(unsavedChanges)).toBeFalsy(); });

describe('Measure', () => {
  it('two points on the ink, then a new measurement; the sheet is never changed', () => {
    const before = get(S.sheet);
    M.startMeasuring();
    const p = on(10, 10);
    M.takePoint({ x: p.x + 0.05, y: p.y }, o);
    expect(get(M.points).a).toMatchObject({ ink: true, x: expect.closeTo(p.x, 9) });
    M.takePoint({ x: p.x + 0.05, y: p.y }, o); // a double-click is one point
    expect(get(M.points).b).toBeNull();
    M.takePoint({ x: p.x + 5, y: p.y + 0.3 }, { ...o, straight: true, flip: true });
    expect(get(M.points).b).toMatchObject({ y: get(M.points).a.y, ink: false });
    M.takePoint(on(40, 10), o);
    expect(get(M.points)).toMatchObject({ b: null });
    expect(M.dropPoints()).toBe(true);
    expect(M.dropPoints()).toBe(false);
    expect(get(S.sheet)).toBe(before);
  });
  it('works on a frozen sheet, drops its points when the sheet changes, and ends with the view or by hiding', () => {
    M.startMeasuring();
    M.takePoint(on(10, 10), o);
    S.editSheet((s) => setPaper(s, { template: 'strip' }));
    expect(get(M.points).a).toBeNull();
    H.startHiding('i1');
    expect(get(M.measuring)).toBeNull();
    M.startMeasuring();
    expect(get(H.hidingPlaced)).toBeNull();
    viewerMode.set('canvas');
    expect(get(M.measuring)).toBeNull();
    viewerMode.set('sheets');
    expect(get(M.measuring)).toBeNull();
  });
});

describe('a known length', () => {
  it('is one undo step, and the size stays', () => {
    const { scale, x, y } = item();
    mark();
    expect(M.setKnownLength('nope')).toMatch(/feet and inches/);
    expect(get(M.measuring)).not.toBeNull();
    expect(M.setKnownLength('12\'-6"')).toBe('');
    expect(get(M.measuring)).toBeNull();
    expect(item()).toMatchObject({ scale, x, y, known: { a: { x: 10, y: 10 }, b: { x: 40, y: 10 }, feet: 12.5 } });
    S.undoSheet();
    expect(item().known).toBeUndefined();
  });
  it('is refused with one point, and ends when its item is locked, let go or gone', () => {
    M.startKnownLength('i1');
    M.takePoint(on(10, 10), o);
    expect(M.setKnownLength('5')).toMatch(/both ends/);
    S.editSheet((s) => setLocked(s, 'i1', true));
    expect(get(M.measuring)).toBeNull();
    M.startKnownLength('i1');
    expect(get(M.measuring)).toBeNull();
    S.undoSheet();
    M.startKnownLength('i1');
    S.selectItem(null);
    expect(get(M.measuring)).toBeNull();
  });
  it('the title’s height is on the item’s box', () => {
    S.editSheet((s) => setUnder(s, 'i1', {}));
    expect(get(placedItems)[0].box.under).toBe(0.55);
  });
});
