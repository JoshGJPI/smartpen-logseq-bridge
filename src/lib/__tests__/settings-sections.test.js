/**
 * Tests for lib/settings-sections.js (the Settings modal's sections) and lib/settings-results.js
 * (the lines under Test keys and Use / Verify).
 */
import { describe, it, expect } from 'vitest';
import { SETTINGS_SECTIONS, parseSettingsSection, sectionStatuses, folderName } from '$lib/settings-sections.js';
import { keysResultLine, folderResultLine, secondsText } from '$lib/settings-results.js';

describe('SETTINGS_SECTIONS', () => {
  it('lists the nine sections in order', () => {
    expect(SETTINGS_SECTIONS.map((s) => s.label)).toEqual([
      'Pen', 'Notebooks', 'Data folder', 'Handwriting', 'LogSeq export', 'Claude', 'Display', 'Maintenance', 'Activity log'
    ]);
  });
});

describe('parseSettingsSection', () => {
  it('keeps a known id, else the first section', () => {
    expect(parseSettingsSection('claude')).toBe('claude');
    expect(parseSettingsSection('nope')).toBe('pen');
    expect(parseSettingsSection(null)).toBe('pen');
  });
});

describe('folderName', () => {
  it('is the last segment', () => {
    expect(folderName('C:\\Users\\x\\stroke-data\\')).toBe('stroke-data');
    expect(folderName('/a/b')).toBe('b');
    expect(folderName('')).toBe('');
  });
});

describe('sectionStatuses', () => {
  it('says what each section is set to', () => {
    const s = sectionStatuses({
      penName: 'Lamy', notebooks: 2, dataReady: true, dataRoot: 'C:\\d\\stroke-data', keysSet: true,
      graphReady: true, graphRoot: 'C:\\g\\graph', claudeEdits: false, pressureInk: 'Fine pen · 0.2–0.6 mm',
      duplicates: 0, problems: 0, unread: 0
    });
    expect(s.pen.text).toBe('remembers Lamy');
    expect(s.notebooks.text).toBe('2 notebooks');
    expect(s.data).toEqual({ text: 'stroke-data', warn: false });
    expect(s.handwriting.warn).toBe(false);
    expect(s.logseq.text).toBe('graph');
    expect(s.claude.text).toBe('off · read-only');
    expect(s.display.text).toBe('Pressure ink: Fine pen · 0.2–0.6 mm');
    expect(s.maintenance.text).toBe('');
    expect(s.log.text).toBe('');
  });
  it('warns where something is missing or wrong', () => {
    const s = sectionStatuses({ dataReady: false, dataRoot: '', keysSet: false, claudeEdits: true, duplicates: 1, problems: 4, unread: 2 });
    expect(s.data).toEqual({ text: 'not set', warn: true });
    expect(sectionStatuses({ dataReady: false, dataRoot: 'C:\\gone' }).data.text).toBe('not reachable');
    expect(s.handwriting).toEqual({ text: 'keys needed', warn: true });
    expect(s.claude.text).toBe('on · edits allowed');
    expect(sectionStatuses({ claudeProjects: true }).claude.text).toBe('on · project details');
    expect(sectionStatuses({ claudeEdits: true, claudeProjects: true }).claude.text).toBe('on · transcripts + projects');
    expect(s.maintenance).toEqual({ text: '1 duplicate stroke', warn: true });
    expect(s.log).toEqual({ text: '2 new errors', warn: true });
    expect(sectionStatuses({ problems: 1 }).log).toEqual({ text: '1 problem', warn: false });
  });
  it('copes with nothing', () => {
    const s = sectionStatuses();
    expect(s.pen.text).toBe('no pen remembered');
    expect(s.notebooks.text).toBe('none yet');
    expect(s.logseq.text).toBe('not set');
  });
});

describe('secondsText', () => {
  it('one decimal, never 0', () => {
    expect(secondsText(400)).toBe('0.4 s');
    expect(secondsText(10)).toBe('0.1 s');
    expect(secondsText(12400)).toBe('12 s');
  });
});

describe('keysResultLine', () => {
  it('says the keys work and how fast', () => {
    expect(keysResultLine({ success: true }, 400)).toEqual({ ok: true, text: '✓ Keys work (MyScript answered in 0.4 s)' });
  });
  it('names a rejection, an outage and a throw', () => {
    expect(keysResultLine({ success: false, status: 401 }, 1).text).toBe('✕ MyScript rejected the keys (401)');
    expect(keysResultLine({ success: false, status: 0 }, 1).text).toMatch(/^✕ Offline/);
    expect(keysResultLine({ success: false, status: 503 }, 1).text).toMatch(/server error \(503\)/);
    expect(keysResultLine({ error: 'boom' }, 1)).toEqual({ ok: false, text: "✕ Couldn't test the keys: boom" });
  });
});

describe('folderResultLine', () => {
  it('says the folder is used or answers', () => {
    expect(folderResultLine({ ok: true, apply: true, path: 'C:\\d\\stroke-data' }, 5).text).toBe('✓ Now using stroke-data');
    expect(folderResultLine({ ok: true, apply: false, path: 'C:\\d\\stroke-data' }, 250).text).toBe('✓ stroke-data answers (0.3 s)');
  });
  it('says why it failed', () => {
    expect(folderResultLine({ ok: false, reason: 'missing', path: 'C:\\x' }, 1)).toEqual({ ok: false, text: "✕ Can't reach C:\\x" });
    expect(folderResultLine({ ok: false, reason: 'error', error: 'EPERM', path: 'C:\\x' }, 1).text).toBe("✕ Couldn't check the folder: EPERM");
    expect(folderResultLine({ ok: false, reason: 'empty', path: '' }, 1).text).toBe('✕ Type a folder first');
    expect(folderResultLine(null, 1)).toBe(null);
  });
});
