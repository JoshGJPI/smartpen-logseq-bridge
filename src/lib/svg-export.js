/**
 * svg-export.js: the Editor's Export SVG file names (v4.0.0, split out of ExportSvgDialog).
 * One file per page, named by the notebook's name when it has one: "JPI Dotted_P42.svg", else
 * "B388v2_P42.svg".
 */
import { formatBookName } from '../utils/formatting.js';

/**
 * @param {{ book: string|number, page: string|number }} group  one page's strokes
 * @param {Record<string, string>} aliases  bookAliases
 */
export function svgFileName(group, aliases = {}) {
  const bookName = formatBookName(group.book, aliases, 'alias-only') || `B${group.book}`;
  return `${bookName}_P${group.page}.svg`;
}

/** "Export 1 file" / "Export 3 files". */
export const exportFilesLabel = (n) => `Export ${n} ${n === 1 ? 'file' : 'files'}`;
