/**
 * Tests for stores/mcp-tag-details.js (v4.11.0): Claude's set_tag_details in
 * the app. Refused with the switch off or another data folder; a dry run
 * writes nothing; an apply is one `_tags.json` patch with Undo; a failed write
 * is refused and rolled back. The sidecar is in memory here.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { get } from 'svelte/store';

const patches = [];
let failNext = false;
vi.mock('$lib/storage/local-store.js', () => ({
  getTags: vi.fn(async () => ({
    version: 1,
    pages: { '388/12': ['2327-018'] },
    info: { '2327-018': { name: 'Old name' } },
  })),
  patchTags: vi.fn(async (patch) => {
    if (failNext) { failNext = false; throw new Error('disk full'); }
    patches.push(patch);
    return {};
  }),
  getPage: vi.fn(async () => null),
}));

import { runTagDetails } from '$stores/mcp-tag-details.js';
import { loadTags, tagInfo, tagUndo, undoTagChange } from '$stores/tags.js';
import { dataRoot, dataFolderReady, allowClaudeProjectDetails } from '$stores/settings.js';

const ROOT = 'C:\\scratch\\data';
const req = (extra = {}) => ({ action: 'tag-details', tag: '2327-018', details: { name: 'Storm shelters', active: true }, dry_run: true, data_root: ROOT, ...extra });

beforeEach(async () => {
  patches.length = 0;
  failNext = false;
  dataRoot.set(ROOT);
  dataFolderReady.set(true);
  allowClaudeProjectDetails.set(true);
  await loadTags();
});

describe('runTagDetails', () => {
  it('is refused with the switch off', async () => {
    allowClaudeProjectDetails.set(false);
    const r = await runTagDetails(req({ dry_run: false }));
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Allow Claude to fill in project details/);
    expect(patches).toEqual([]);
  });

  it('is refused for another data folder', async () => {
    const r = await runTagDetails(req({ data_root: 'D:\\other' }));
    expect(r.error).toMatch(/point both at the same folder/);
  });

  it('a dry run shows the change and writes nothing', async () => {
    const r = await runTagDetails(req());
    expect(r).toMatchObject({ ok: true, dry_run: true });
    expect(r.text).toMatch(/Dry run for 2327-018 \(name, active\)/);
    expect(patches).toEqual([]);
    expect(get(tagInfo)['2327-018']).toEqual({ name: 'Old name' });
  });

  it('an apply is one patch of info only, undoable', async () => {
    const r = await runTagDetails(req({ dry_run: false }));
    expect(r.ok).toBe(true);
    expect(r.text).toMatch(/^Saved 2327-018's details/);
    expect(patches).toHaveLength(1);
    expect(patches[0].info).toEqual({ '2327-018': { name: 'Storm shelters', active: true } });
    expect(patches[0].pages).toEqual({});
    expect(get(tagUndo).label).toBe('Claude set 2327-018\'s details: name, active');
    await undoTagChange();
    expect(get(tagInfo)['2327-018']).toEqual({ name: 'Old name' });
  });

  it('refuses a person or a new number', async () => {
    expect((await runTagDetails(req({ tag: 'tom', dry_run: false }))).error).toMatch(/not a project number/);
    expect((await runTagDetails(req({ tag: '2400-001', dry_run: false }))).error).toMatch(/not a tag in the app/);
    expect(patches).toEqual([]);
  });

  it('a failed write is refused and rolled back', async () => {
    failNext = true;
    const r = await runTagDetails(req({ dry_run: false }));
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Could not save/);
    expect(get(tagInfo)['2327-018']).toEqual({ name: 'Old name' });
  });
});
