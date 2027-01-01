/** Tests for stores/planner-days.js: which days the Timeline's Planner column has ink for, and when a page is read. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get, writable } from 'svelte/store';

const h = vi.hoisted(() => ({ getPage: null }));
vi.mock('$lib/storage/local-store.js', () => ({ getPage: (...a) => h.getPage(...a), getPlanners: vi.fn(), setPlanner: vi.fn() }));
vi.mock('$stores/settings.js', () => ({ dataFolderReady: writable(true) }));
vi.mock('$stores/ui.js', () => ({ log: vi.fn() }));
// The filtered index derives from the raw one, as in the app; `left` = the keys the filters leave in (null = all).
vi.mock('$stores/timeline.js', async () => {
  const { writable: w, derived } = await import('svelte/store');
  const { dayTotals } = await import('$lib/timeline.js');
  const timelineIndex = w(null);
  const left = w(null);
  const timelineIndexFiltered = derived([timelineIndex, left], ([$i, $l]) => $i && {
    pages: Object.fromEntries(Object.entries($i.pages).filter(([k]) => !$l || $l.includes(k)))
  });
  const timelineDays = derived(timelineIndexFiltered, ($i) => dayTotals($i));
  return { timelineIndex, timelineIndexFiltered, timelineDays, timelineShowOnce: w(null), left,
    timelineExcludedBooks: w(new Set()), timelineTypeExcludedBooks: w(new Set()), timelineTagFilter: w(new Set()) };
});

import { planners } from '../../stores/planners.js';
import { timelineIndex, timelineShowOnce, timelineTagFilter, timelineExcludedBooks, left } from '../../stores/timeline.js';
import { plannerDays, plannerColumns, plannerShown, togglePlannerColumn, listIndex, plannerRoom, plannerOnlyDays, togglePlannerInList } from '../../stores/planner-days.js';
import { defaultPlanner } from '../planner.js';

const settle = () => new Promise((r) => setTimeout(r, 10));
const index = (pages) => ({ pages });
const entry = (mtimeMs) => ({ mtimeMs, size: 10, days: {} });

describe('plannerDays', () => {
  let stop;
  beforeEach(async () => {
    stop?.();
    h.getPage = vi.fn(async () => ({ strokes: [{ points: [[30, 35], [34, 36]] }] })); // the second column
    planners.set({ 3346: defaultPlanner(2027) });
    if (!get(plannerShown)) togglePlannerColumn();
    left.set(null);
    timelineIndex.set(index({ '3346/34': entry(Math.random()), '3346/8': entry(1), '3346/150': entry(1), '388/34': entry(1) }));
    stop = plannerDays.subscribe(() => {});
    await settle();
  });

  it('reads only the week pages of planners', () => {
    expect(h.getPage.mock.calls).toEqual([['3346', '34']]);
    expect([...get(plannerDays).keys()]).toEqual(['2026-12-29']);
    expect(get(plannerDays).get('2026-12-29')[0]).toMatchObject({ book: '3346', pageId: '34' });
  });

  it('a page is read again only after its file changed', async () => {
    timelineIndex.update((i) => ({ ...i }));
    await settle();
    expect(h.getPage).toHaveBeenCalledTimes(1);
    timelineIndex.set(index({ '3346/34': entry(-1) }));
    await settle();
    expect(h.getPage).toHaveBeenCalledTimes(2);
  });

  it('a day without planner ink gets its blank column, unless a filter is in the way', () => {
    const pages = (day) => get(plannerColumns)(day).map((c) => c.pageId);
    expect(pages('2026-12-29')).toEqual(['34']);   // ink
    expect(pages('2026-12-30')).toEqual(['34']);   // none that day
    expect(pages('2027-01-20')).toEqual(['40']);   // no page file yet
    expect(pages('2026-12-20')).toEqual([]);       // before the book
    timelineTagFilter.set(new Set(['x']));
    expect(pages('2027-01-20')).toEqual([]);
    timelineTagFilter.set(new Set());
    timelineExcludedBooks.set(new Set(['3346']));
    expect(pages('2027-01-20')).toEqual([]);
    timelineExcludedBooks.set(new Set());
    togglePlannerColumn();
    expect(pages('2026-12-29')).toEqual([]);
  });

  it('a planner the Timeline filters out shows nothing', async () => {
    left.set(['388/34']);
    await settle();
    expect(get(plannerDays).size).toBe(0);
  });

  it('new dates move the ink to other days', async () => {
    planners.set({ 3346: { ...defaultPlanner(2027), weekPage: 32 } });
    await settle();
    expect([...get(plannerDays).keys()]).toEqual(['2027-01-05']);
  });

  it('the list leaves out week pages only while their column shows', async () => {
    const listed = () => Object.keys(get(listIndex).pages);
    const all = ['3346/34', '3346/8', '3346/150', '388/34'];
    plannerRoom.set(false);
    expect(listed()).toEqual(all);
    plannerRoom.set(true);
    await settle();
    const un = listIndex.subscribe(() => {});
    await settle();
    expect(listed()).toEqual(all.slice(1));
    timelineShowOnce.set({ book: '3346', pageId: '34' });
    expect(listed()).toEqual(all);
    timelineShowOnce.set(null);
    togglePlannerInList();
    expect(listed()).toEqual(all);
    togglePlannerInList();
    h.getPage = vi.fn(async () => { throw new Error('gone'); });
    timelineIndex.set(index({ '3346/34': entry(-7) }));
    await settle();
    expect(listed()).toEqual(['3346/34']);
    un();
  });

  it('days written only on week pages are known', async () => {
    plannerRoom.set(true);
    const un = plannerOnlyDays.subscribe(() => {});
    timelineIndex.set(index({
      '3346/34': { ...entry(-9), days: { '2026-12-31': 3, '2027-01-01': 2 } }, '388/5': { ...entry(1), days: { '2027-01-01': 4 } }
    }));
    await settle();
    expect([...get(plannerOnlyDays)]).toEqual(['2026-12-31']);
    un();
  });

  it('off, or no planner: nothing, and a page that cannot be read is skipped', async () => {
    togglePlannerColumn();
    expect(get(plannerDays).size).toBe(0);
    togglePlannerColumn();
    planners.set({});
    expect(get(plannerShown)).toBe(false);
    h.getPage = vi.fn(async () => { throw new Error('gone'); });
    planners.set({ 3346: { ...defaultPlanner(2027), weekPage: 30 } });
    await settle();
    expect(get(plannerDays).size).toBe(0);
  });
});
