/**
 * lib/tag-merge.js (v4.7.0): the tag page's Merge into… picker and confirm.
 *
 * What matters: never the tag itself or PRELIMINARY (either way); groups by
 * type in a fixed order, labels any case; the confirm names labels, not keys,
 * and lists exactly the aliases the merge will add (read from renameTagInfo).
 */
import { describe, it, expect } from 'vitest';
import { mergeTargetGroups, mergeConfirmText, canMergeFrom } from '$lib/tag-merge.js';

const info = {
  tom: { type: 'person', label: 'Tom', aliases: ['TB'] },
  thomas: { type: 'person', label: 'Thomas Burnell', company: 'Burnell' },
  steel: { label: 'Steel', aliases: ['stl'] }
};
const all = ['tom', 'thomas', 'steel', 'beam', 'P2026-141', '2327-018', 'preliminary', 'tom'];

describe('mergeTargetGroups', () => {
  it('groups Projects, People, Topics; leaves out itself and PRELIMINARY', () => {
    const g = mergeTargetGroups('tom', all, info);
    expect(g.map((x) => x.name)).toEqual(['Projects', 'People', 'Topics']);
    expect(g[0].tags.map((t) => t.tag)).toEqual(['2327-018', 'P2026-141']);
    expect(g[1].tags).toEqual([{ tag: 'thomas', label: 'Thomas Burnell' }]);
    expect(g[2].tags.map((t) => t.label)).toEqual(['beam', 'Steel']);
  });

  it('empty groups are dropped; PRELIMINARY merges into nothing', () => {
    expect(mergeTargetGroups('beam', ['beam', 'steel'], info).map((x) => x.type)).toEqual(['topic']);
    expect(mergeTargetGroups('preliminary', all, info)).toEqual([]);
    expect(canMergeFrom('preliminary')).toBe(false);
    expect(canMergeFrom('tom')).toBe(true);
    expect(mergeTargetGroups('tom', [], info)).toEqual([]);
  });
});

describe('mergeTargetGroups: Became job', () => {
  it("a proposal's job comes first, out of Projects", () => {
    const i = { 'P2026-141': { job: '2327-018' } };
    const g = mergeTargetGroups('P2026-141', ['P2026-141', '2327-018', '2401-002', 'beam'], i);
    expect(g.map((x) => x.name)).toEqual(['Became job', 'Projects', 'Topics']);
    expect(g[0].tags).toEqual([{ tag: '2327-018', label: '2327-018' }]);
    expect(g[1].tags.map((t) => t.tag)).toEqual(['2401-002']);
  });

  it('a job that is no tag yet is not offered', () => {
    const g = mergeTargetGroups('P2026-141', ['P2026-141', 'beam'], { 'P2026-141': { job: '2327-018' } });
    expect(g.map((x) => x.name)).toEqual(['Topics']);
  });
});

describe('mergeConfirmText', () => {
  it('a person into a person: labels, the count and the names gained', () => {
    expect(mergeConfirmText('tom', 'thomas', info, 3)).toEqual({
      title: 'Merge “Tom” into “Thomas Burnell”?',
      message: '3 pages relabelled “Thomas Burnell”; “Tom” is removed. “Thomas Burnell” also answers to “Tom”, “TB”. Its own details are kept.'
    });
  });

  it('a plain topic gains nothing; one page is singular', () => {
    expect(mergeConfirmText('beam', 'steel', info, 1).message).toBe('1 page relabelled “Steel”; “beam” is removed.');
  });

  it('a detail-less project keeps its number as an alias', () => {
    expect(mergeConfirmText('P2026-141', '2327-018', {}, 2).message)
      .toBe('2 pages relabelled “2327-018”; “P2026-141” is removed. “2327-018” also answers to “P2026-141”.');
  });
});
