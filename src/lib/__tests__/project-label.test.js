import { describe, it, expect } from 'vitest';
import { parseProjectLabel, projectName, projectChipText, PROJECT_LABELS, DEFAULT_PROJECT_LABEL } from '../project-label.js';

const info = {
  '1234-001': { name: 'North Yard Shed' },
  'P2030-010': { name: '  Bridge Deck Repair  ' },
  '1234-002': { name: '   ' },
  '1234-003': { client: 'Somebody' },
  preliminary: { aliases: ['PRELIM'] },
  tom: { type: 'person', label: 'Tom' }
};

describe('parseProjectLabel', () => {
  it('reads the two choices back', () => {
    expect(parseProjectLabel('number')).toBe('number');
    expect(parseProjectLabel('name')).toBe('name');
  });

  it('falls back to the number for anything else', () => {
    expect(DEFAULT_PROJECT_LABEL).toBe('number');
    for (const raw of [null, undefined, '', 'Name', 'both', '"name"', 1]) expect(parseProjectLabel(raw)).toBe('number');
  });

  it('offers Number first', () => {
    expect(PROJECT_LABELS.map((c) => c.id)).toEqual(['number', 'name']);
  });
});

describe('projectName', () => {
  it('is the trimmed stored name of a project number', () => {
    expect(projectName('1234-001', info)).toBe('North Yard Shed');
    expect(projectName('P2030-010', info)).toBe('Bridge Deck Repair');
  });

  it('is empty without a name, for a blank name, and for anything not a number', () => {
    expect(projectName('1234-002', info)).toBe('');
    expect(projectName('1234-003', info)).toBe('');
    expect(projectName('9999-999', info)).toBe('');
    expect(projectName('9999-999', null)).toBe('');
    expect(projectName('preliminary', { preliminary: { name: 'X' } })).toBe('');
    expect(projectName('tom', info)).toBe('');
  });
});

describe('projectChipText', () => {
  it('shows the number by default, the name in the tooltip', () => {
    expect(projectChipText('1234-001', info, 'number')).toEqual({ text: '1234-001', named: false, title: '1234-001 · North Yard Shed' });
  });

  it('shows the name under Name, the number in the tooltip', () => {
    expect(projectChipText('1234-001', info, 'name')).toEqual({ text: 'North Yard Shed', named: true, title: '1234-001 · North Yard Shed' });
    expect(projectChipText('P2030-010', info, 'name').text).toBe('Bridge Deck Repair');
  });

  it('falls back to the number when the project has no name', () => {
    expect(projectChipText('1234-003', info, 'name')).toEqual({ text: '1234-003', named: false, title: '1234-003' });
    expect(projectChipText('1234-002', info, 'name').text).toBe('1234-002');
    expect(projectChipText('5555-555', {}, 'name').text).toBe('5555-555');
  });

  it('leaves PRELIMINARY, people and topics to the chip', () => {
    expect(projectChipText('preliminary', info, 'name')).toBeNull();
    expect(projectChipText('tom', info, 'name')).toBeNull();
    expect(projectChipText('facilities', info, 'name')).toBeNull();
  });

  it('reads an unknown mode as Number', () => {
    expect(projectChipText('1234-001', info, undefined).text).toBe('1234-001');
  });
});
