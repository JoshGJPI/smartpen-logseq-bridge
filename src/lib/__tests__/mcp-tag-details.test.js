/**
 * Tests for lib/mcp-tag-details.js (v4.11.0): what set_tag_details may change.
 * Projects only, already a tag; a field given replaces, null clears, a field
 * left out is kept; nothing else is written.
 */
import { describe, it, expect } from 'vitest';
import { planTagDetails, describeTagDetails, formatTagDetails } from '$lib/mcp-tag-details.js';

const pages = { '388/12': ['2327-018', 'P2026-141', 'tom', 'preliminary'] };
const info = { '2327-018': { name: 'Old name', client: 'ACME', aliases: ['Shelters'] }, 'P2026-999': { note: 'info only' } };
const plan = (tag, details, extra = {}) => planTagDetails({ tag, details, pages, info, ...extra });

describe('planTagDetails', () => {
  it('merges: given replaces, null clears, left out is kept', () => {
    const p = plan('2327-018', { name: 'Storm shelters', client: null, active: true });
    expect(p.ok).toBe(true);
    expect(p.tag).toBe('2327-018');
    expect(p.before).toEqual(info['2327-018']);
    expect(p.after).toEqual({ name: 'Storm shelters', active: true, aliases: ['Shelters'] });
    expect(p.changed).toEqual(['name', 'client', 'active']);
    expect(p.clipped).toEqual([]);
  });

  it('reads a proposal however it is typed, and takes a job number', () => {
    const p = plan('p2026-141', { job: '2327-018' });
    expect(p.tag).toBe('P2026-141');
    expect(p.after).toEqual({ job: '2327-018' });
  });

  it('a tag with details but on no page is allowed', () => {
    expect(plan('P2026-999', { active: false }).ok).toBe(true);
  });

  it('refuses anything that is not an existing project number', () => {
    expect(plan('tom', { name: 'x' }).error).toMatch(/not a project number/);
    expect(plan('PRELIMINARY', { note: 'x' }).error).toMatch(/PRELIMINARY/);
    expect(plan('2400-001', { name: 'x' }).error).toMatch(/not a tag in the app/);
    expect(plan('', { name: 'x' }).error).toMatch(/tag is required/);
  });

  it('refuses bad details', () => {
    expect(plan('2327-018', {}).error).toMatch(/empty/);
    expect(plan('2327-018', null).error).toMatch(/must be an object/);
    expect(plan('2327-018', { type: 'person' }).error).toMatch(/Unknown field\(s\) type/);
    expect(plan('2327-018', { label: 'X' }).error).toMatch(/Unknown field/);
    expect(plan('2327-018', { name: 5 }).error).toMatch(/name must be a string/);
    expect(plan('2327-018', { active: 'yes' }).error).toMatch(/active must be true or false/);
    expect(plan('2327-018', { aliases: 'a, b' }).error).toMatch(/aliases must be a list/);
    expect(plan('2327-018', { job: '2327-019' }).error).toMatch(/only a proposal has a job/);
    expect(plan('P2026-141', { job: 'P2026-142' }).error).toMatch(/job must be a job number/);
  });

  it('nothing to change, and a cleared record is empty', () => {
    const same = plan('2327-018', { name: 'Old name' });
    expect(same.changed).toEqual([]);
    const gone = plan('2327-018', { name: null, client: null, aliases: null });
    expect(gone.after).toEqual({});
    expect(gone.changed).toEqual(['name', 'client', 'aliases']);
  });

  it('says what was shortened to fit', () => {
    const p = plan('2327-018', { name: 'x'.repeat(90), note: 'short' });
    expect(p.after.name).toHaveLength(80);
    expect(p.clipped).toEqual(['name']);
  });
});

describe('describeTagDetails', () => {
  it('dry run, applied, and nothing to do', () => {
    const p = plan('2327-018', { active: false });
    expect(describeTagDetails(p, { dryRun: true })).toMatch(/^Dry run for 2327-018 \(active\); nothing saved/);
    const done = describeTagDetails(p, { dryRun: false });
    expect(done).toMatch(/^Saved 2327-018's details \(active\)/);
    expect(done).toContain('After:  {"name":"Old name","client":"ACME","active":false,"aliases":["Shelters"]}');
    expect(describeTagDetails(plan('2327-018', { client: 'ACME' }), { dryRun: true })).toMatch(/nothing to change/);
    expect(formatTagDetails({})).toBe('(no details)');
  });
});
