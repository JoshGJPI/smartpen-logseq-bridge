/**
 * v3.32.0 (V4-13, one vocabulary): notebook and page names through one formatter.
 * "JPI Dotted · P42", "Vol N" for volume 2+, "Vol 1" whenever the notebook has a Vol 2,
 * and `formatBookName()` (which the MCP uses) unchanged.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  notebookName, pageLabel, pageKeyLabel, volumeLabel, setKnownVolumes, formatBookName
} from '../../utils/formatting.js';

const aliases = { 388: 'Field notes', 3017: 'JPI Dotted' };

describe('notebookName / pageLabel', () => {
  beforeEach(() => setKnownVolumes([]));

  it('names a single-volume notebook by its name, or B<id> without one', () => {
    expect(notebookName('3017', aliases)).toBe('JPI Dotted');
    expect(notebookName('55', aliases)).toBe('B55');
    expect(pageLabel('3017', '42', aliases)).toBe('JPI Dotted · P42');
    expect(pageLabel('3017', '151b', aliases)).toBe('JPI Dotted · P151b');
  });

  it('says Vol N for volume 2+, inheriting the name, never "v2"', () => {
    expect(notebookName('388v2', aliases)).toBe('Field notes · Vol 2');
    expect(notebookName('55v3', {})).toBe('B55 · Vol 3');
    expect(pageLabel('388v2', '12', aliases)).toBe('Field notes · Vol 2 · P12');
  });

  it('labels Vol 1 once the notebook has a Vol 2', () => {
    expect(setKnownVolumes(['388', '388v2', '3017'])).toBe(true);
    expect(notebookName('388', aliases)).toBe('Field notes · Vol 1');
    expect(notebookName('3017', aliases)).toBe('JPI Dotted');
    expect(volumeLabel('388')).toBe('Vol 1');
    expect(volumeLabel('3017')).toBe('');
    expect(setKnownVolumes(['388v2', '388'])).toBe(false);
  });

  it('keeps a volume\'s own name as typed', () => {
    expect(notebookName('388v2', { ...aliases, '388v2': 'Site book 2' })).toBe('Site book 2');
  });

  it('leaves the volume off on request, for views that show it as a chip', () => {
    setKnownVolumes(['388v2']);
    expect(notebookName('388v2', aliases, { volume: false })).toBe('Field notes');
    expect(volumeLabel('388v2')).toBe('Vol 2');
  });

  it('keeps the raw key for tooltips', () => {
    expect(pageKeyLabel('388v2', '12b')).toBe('B388v2/P12b');
  });

  it('leaves formatBookName (the MCP\'s) as it was', () => {
    setKnownVolumes(['388v2']);
    expect(formatBookName('388', aliases, 'alias-only')).toBe('Field notes');
    expect(formatBookName('388v2', aliases, 'full')).toBe('Field notes · Vol 2 (B388 v2)');
  });
});
