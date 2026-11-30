/**
 * Export SVG file names (v4.0.0): lib/svg-export.js.
 */
import { describe, it, expect } from 'vitest';
import { svgFileName, exportFilesLabel } from '$lib/svg-export.js';

describe('svgFileName', () => {
  it('names by notebook when it has a name, else by key', () => {
    expect(svgFileName({ book: '3017', page: 42 }, { 3017: 'JPI Dotted' })).toBe('JPI Dotted_P42.svg');
    expect(svgFileName({ book: '388v2', page: 7 }, {})).toMatch(/_P7\.svg$/);
  });
  it('labels the button', () => {
    expect(exportFilesLabel(1)).toBe('Export 1 file');
    expect(exportFilesLabel(2)).toBe('Export 2 files');
  });
});
