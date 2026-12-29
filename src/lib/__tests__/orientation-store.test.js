/**
 * Tests for the page-orientation store (stores/orientation.js): loading the
 * `_orientation.json` sidecar through the IPC facade, and setting a rotation.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';

vi.mock('$lib/storage/local-store.js', () => ({
  getOrientation: vi.fn(),
  setOrientation: vi.fn(),
  getPage: vi.fn(),
}));

import { getOrientation, setOrientation, getPage } from '$lib/storage/local-store.js';
import {
  pageOrientations, loadOrientations, setPageRotation, carryRotationsForMoves, clearRotationsChosen
} from '$stores/orientation.js';

beforeEach(() => {
  vi.mocked(getOrientation).mockReset();
  vi.mocked(setOrientation).mockReset();
  pageOrientations.set({});
  clearRotationsChosen();
  vi.mocked(getPage).mockReset();
});

describe('loadOrientations', () => {
  it('normalises what the sidecar holds', async () => {
    vi.mocked(getOrientation).mockResolvedValue({ version: 1, pages: { '388v2/151b': 90, '388/1': 33 } });
    await loadOrientations();
    expect(get(pageOrientations)).toEqual({ '388v2/151b': 90 });
  });

  it('a missing data folder or unreadable sidecar leaves every page portrait', async () => {
    pageOrientations.set({ '388/1': 90 });
    vi.mocked(getOrientation).mockRejectedValue(new Error('No data folder selected.'));
    expect(await loadOrientations()).toBe(false);
    expect(get(pageOrientations)).toEqual({});

    vi.mocked(getOrientation).mockResolvedValue('garbage');
    await loadOrientations();
    expect(get(pageOrientations)).toEqual({});
  });
});

describe('setPageRotation', () => {
  it('applies at once and persists by book key and page id', async () => {
    vi.mocked(setOrientation).mockImplementation(async (b, p, r) => ({ version: 1, pages: { [`${b}/${p}`]: r } }));
    const pending = setPageRotation('388v2', '151b', 270);
    expect(get(pageOrientations)).toEqual({ '388v2/151b': 270 });
    expect(await pending).toBe(true);
    expect(setOrientation).toHaveBeenCalledWith('388v2', '151b', 270);
  });

  it('portrait clears the entry', async () => {
    pageOrientations.set({ '388/4': 90 });
    vi.mocked(setOrientation).mockResolvedValue({ version: 1, pages: {} });
    await setPageRotation('388', 4, 0);
    expect(get(pageOrientations)).toEqual({});
  });

  it('rolls back when the write fails', async () => {
    pageOrientations.set({ '388/4': 90 });
    vi.mocked(setOrientation).mockRejectedValue(new Error('disk full'));
    expect(await setPageRotation('388', '4', 180)).toBe(false);
    expect(get(pageOrientations)).toEqual({ '388/4': 90 });
  });

  it('keeps both of two pages turned in quick succession', async () => {
    // The first write replies with a file that predates the second click.
    let release;
    vi.mocked(setOrientation)
      .mockImplementationOnce(() => new Promise((res) => { release = () => res({ version: 1, pages: { '390v2/2': 90 } }); }))
      .mockResolvedValueOnce({ version: 1, pages: { '390v2/2': 90, '390v2/3': 270 } });
    const a = setPageRotation('390v2', '2', 90);
    const b = setPageRotation('390v2', '3', 270);
    await b;
    release();
    await a;
    expect(get(pageOrientations)).toEqual({ '390v2/2': 90, '390v2/3': 270 });
  });

  it('a failed write undoes only its own page', async () => {
    pageOrientations.set({ '388/1': 90 });
    vi.mocked(setOrientation).mockRejectedValue(new Error('disk full'));
    await setPageRotation('388', '2', 180);
    expect(get(pageOrientations)).toEqual({ '388/1': 90 });
  });

  it('refuses keys that are not pages', async () => {
    expect(await setPageRotation('388v1', '4', 90)).toBe(false);
    expect(await setPageRotation('388', '../x', 90)).toBe(false);
    expect(setOrientation).not.toHaveBeenCalled();
  });
});

describe('carryRotationsForMoves', () => {
  const move = { fromBook: '388', fromPage: 4, toBook: '388v2', toPage: 4, ids: ['s1', 's2'] };
  const disk = (pages) => vi.mocked(getPage).mockImplementation(async (b, p) =>
    (pages[`${b}/${p}`] ? { strokes: pages[`${b}/${p}`].map((id) => ({ id })) } : null));

  it('a whole page moved keeps its rotation; the old key is cleared after the new one is written', async () => {
    pageOrientations.set({ '388/4': 90 });
    disk({ '388v2/4': ['s1', 's2'] });
    expect(await carryRotationsForMoves([move])).toBe(1);
    expect(get(pageOrientations)).toEqual({ '388v2/4': 90 });
    expect(vi.mocked(setOrientation).mock.calls).toEqual([['388v2', '4', 90], ['388', '4', 0]]);
  });

  it('part of a page moved to a new page: both are turned', async () => {
    pageOrientations.set({ '388/4': 90 });
    disk({ '388/4': ['s9'], '388v2/4': ['s1', 's2'] });
    await carryRotationsForMoves([move]);
    expect(get(pageOrientations)).toEqual({ '388/4': 90, '388v2/4': 90 });
  });

  it('a page that already had ink, or a rotation, keeps its own', async () => {
    pageOrientations.set({ '388/4': 90 });
    disk({ '388v2/4': ['s0', 's1', 's2'] });
    expect(await carryRotationsForMoves([move])).toBe(0);
    pageOrientations.set({ '388/4': 90, '388v2/4': 270 });
    disk({ '388v2/4': ['s1', 's2'] });
    expect(await carryRotationsForMoves([move])).toBe(0);
    expect(setOrientation).not.toHaveBeenCalled();
  });

  it('a page set to Portrait by hand after the move stays portrait', async () => {
    pageOrientations.set({ '388/4': 90 });
    disk({ '388v2/4': ['s1', 's2'] });
    await setPageRotation('388v2', 4, 0);
    expect(await carryRotationsForMoves([move])).toBe(0);
  });

  it('moved there and back, it is still turned', async () => {
    disk({ '388v2/4': ['s1', 's2'] });
    await setPageRotation('388', 4, 90);
    await carryRotationsForMoves([move]);
    disk({ '388/4': ['s1', 's2'] });
    await carryRotationsForMoves([{ ...move, fromBook: '388v2', toBook: '388' }]);
    expect(get(pageOrientations)).toEqual({ '388/4': 90 });
  });

  it('two volumes swapped swap their rotations', async () => {
    pageOrientations.set({ '388/4': 90 });
    disk({ '388v2/4': ['s1', 's2'], '388/4': ['s7'] });
    await carryRotationsForMoves([move, { fromBook: '388v2', fromPage: 4, toBook: '388', toPage: 4, ids: ['s7'] }]);
    expect(get(pageOrientations)).toEqual({ '388v2/4': 90 });
  });

  it('a failed write keeps the old entry, and an unreadable page never throws', async () => {
    pageOrientations.set({ '388/4': 90 });
    disk({ '388v2/4': ['s1', 's2'] });
    vi.mocked(setOrientation).mockRejectedValue(new Error('disk full'));
    expect(await carryRotationsForMoves([move])).toBe(0);
    expect(get(pageOrientations)).toEqual({ '388/4': 90 });
    vi.mocked(getPage).mockRejectedValue(new Error('gone'));
    expect(await carryRotationsForMoves([move])).toBe(0);
  });

  it('reads no page when nothing is turned', async () => {
    expect(await carryRotationsForMoves([move])).toBe(0);
    expect(getPage).not.toHaveBeenCalled();
  });
});
