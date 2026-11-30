import { describe, it, expect } from 'vitest';
import {
  parseTagPageGroups, tagPageGroupOpen, toggleTagPageGroup, TAG_PAGE_GROUPS
} from '../tag-page-groups.js';

describe('parseTagPageGroups', () => {
  it('reads nothing from missing or corrupt values', () => {
    expect(parseTagPageGroups(null)).toEqual({});
    expect(parseTagPageGroups(undefined)).toEqual({});
    expect(parseTagPageGroups('pages')).toEqual({});
    expect(parseTagPageGroups(['pages'])).toEqual({});
    expect(parseTagPageGroups(42)).toEqual({});
  });

  it('keeps known types and groups, in page order, without repeats', () => {
    expect(parseTagPageGroups({
      person: ['pages', 'sketches', 'pages', 'bogus'],
      project: 'pages',
      robot: ['pages'],
      topic: []
    })).toEqual({ person: ['sketches', 'pages'] });
  });
});

describe('tagPageGroupOpen', () => {
  it('is open by default and for the untagged view', () => {
    expect(tagPageGroupOpen({}, 'person', 'pages')).toBe(true);
    expect(tagPageGroupOpen(null, 'person', 'pages')).toBe(true);
    expect(tagPageGroupOpen({ person: ['pages'] }, null, 'pages')).toBe(true);
  });

  it('is per type', () => {
    const s = { person: ['pages'] };
    expect(tagPageGroupOpen(s, 'person', 'pages')).toBe(false);
    expect(tagPageGroupOpen(s, 'project', 'pages')).toBe(true);
    expect(tagPageGroupOpen(s, 'person', 'sketches')).toBe(true);
  });
});

describe('toggleTagPageGroup', () => {
  it('shuts and reopens one group of one type', () => {
    const shut = toggleTagPageGroup({}, 'topic', 'mentioned');
    expect(shut).toEqual({ topic: ['mentioned'] });
    expect(toggleTagPageGroup(shut, 'topic', 'mentioned')).toEqual({});
  });

  it('never mutates the state it was given', () => {
    const s = { person: ['pages'] };
    toggleTagPageGroup(s, 'person', 'sketches');
    expect(s).toEqual({ person: ['pages'] });
  });

  it('ignores unknown types and groups', () => {
    expect(toggleTagPageGroup({ person: ['pages'] }, 'robot', 'pages')).toEqual({ person: ['pages'] });
    expect(toggleTagPageGroup({}, 'person', 'tasks')).toEqual({});
  });

  it('round-trips through JSON', () => {
    let s = {};
    for (const g of TAG_PAGE_GROUPS) s = toggleTagPageGroup(s, 'project', g);
    expect(parseTagPageGroups(JSON.parse(JSON.stringify(s)))).toEqual({ project: TAG_PAGE_GROUPS });
  });
});
