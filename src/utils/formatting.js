/**
 * Formatting Utilities - Format book names, page identifiers, etc.
 *
 * `bookId` here is a **book key** — "388" for volume 1, "388v2" for volume 2 of
 * the same physical NCode book. Volume 1 formats exactly as a bare id always did,
 * so single-volume books read unchanged.
 */

import { volumeBadge, volumeSuffix, ncodeBookOf, parseBookKey } from '../lib/volumes.js';

// Book colors matching canvas renderer
const BOOK_COLORS = [
  'rgba(233, 69, 96, 0.8)',   // Red
  'rgba(75, 192, 192, 0.8)',  // Teal
  'rgba(255, 205, 86, 0.8)',  // Yellow
  'rgba(153, 102, 255, 0.8)', // Purple
  'rgba(255, 159, 64, 0.8)',  // Orange
  'rgba(54, 162, 235, 0.8)',  // Blue
  'rgba(255, 99, 132, 0.8)',  // Pink
  'rgba(76, 175, 80, 0.8)',   // Green
  'rgba(121, 85, 72, 0.8)',   // Brown
  'rgba(158, 158, 158, 0.8)', // Gray
];

/**
 * Get color index for a book ID (consistent across pages)
 * Uses same algorithm as canvas renderer
 * @param {number|string} bookId - Book ID
 * @returns {number} Color index
 */
function getBookColorIndex(bookId) {
  let hash = 0;
  // Hash the NCode book, not the full key, so every volume of one notebook
  // shares a colour and reads as a sibling rather than an unrelated book.
  const parsed = parseBookKey(bookId);
  const str = parsed ? String(parsed.ncodeBook) : String(bookId);
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % BOOK_COLORS.length;
}

/**
 * `"388v2"` → `"B388 v2"`. The id half of every label, volume included.
 * Volume 1 → `"B388"`, unchanged.
 */
function bookIdLabel(bookId) {
  const badge = volumeBadge(bookId);
  return badge ? `B${ncodeBookOf(bookId)} ${badge}` : `B${bookId}`;
}

/**
 * Get RGBA color string for a book ID
 * @param {number|string} bookId - Book ID
 * @param {number} alpha - Optional alpha value (0-1), defaults to 0.8
 * @returns {string} RGBA color string
 */
export function getBookColor(bookId, alpha = 0.8) {
  const colorIndex = getBookColorIndex(bookId);
  const baseColor = BOOK_COLORS[colorIndex];
  
  // Parse RGB from rgba string and apply custom alpha
  const match = baseColor.match(/rgba\(([^,]+),([^,]+),([^,]+),/);
  if (match) {
    const r = match[1].trim();
    const g = match[2].trim();
    const b = match[3].trim();
    return `rgba(${r},${g},${b},${alpha})`;
  }
  
  return baseColor;
}

/**
 * Format book name with alias if available
 * @param {number|string} bookId - Book ID
 * @param {Object} aliases - Map of book aliases
 * @param {string} format - 'full' | 'alias-only' | 'id-only'
 * @returns {string} Formatted book name
 */
export function formatBookName(bookId, aliases = {}, format = 'full') {
  // Aliases are keyed by book key, so each volume can carry its own name.
  // Fall back to the NCode book's alias with a volume suffix appended, so a
  // freshly-created volume 2 reads as "Field Notes · Vol 2" rather than "B388v2"
  // until the user names it.
  const alias = aliases[bookId] ?? aliases[String(bookId)];
  const inherited = alias
    ? null
    : (aliases[ncodeBookOf(bookId)] ?? aliases[String(ncodeBookOf(bookId))]);
  const name = alias || (inherited ? `${inherited}${volumeSuffix(bookId)}` : null);
  const idLabel = bookIdLabel(bookId);

  if (!name) {
    return idLabel;
  }

  switch (format) {
    case 'alias-only':
      return name;
    case 'id-only':
      return idLabel;
    case 'full':
    default:
      return `${name} (${idLabel})`;
  }
}

/**
 * Filter out property lines from transcription text
 * Removes property lines like "stroke-y-bounds::" and "canonical-transcript::"
 * @param {string} text - Transcription text that may contain properties
 * @returns {string} Filtered text without property lines
 */
export function filterTranscriptionProperties(text) {
  if (!text) return '';
  
  return text
    .split('\n')
    .filter(line => {
      const trimmed = line.trim();
      // Filter out property lines (format: "property-name:: value")
      return !trimmed.match(/^[a-z-]+::/i);
    })
    .join('\n');
}

// NCode books that have more than one volume in this session (v3.32.0). Set from the known
// book keys by `stores/book-aliases.js`; empty elsewhere (the MCP never sets it, and it never
// calls `notebookName()`), so volume 1 of a single-volume notebook reads as before.
let multiVolumeBooks = new Set();

/**
 * Record which NCode books have a volume 2 or later, from the book keys seen.
 * @param {Iterable<string|number>} bookKeys
 * @returns {boolean} whether the set changed
 */
export function setKnownVolumes(bookKeys) {
  const next = new Set();
  for (const key of bookKeys || []) {
    const parsed = parseBookKey(key);
    if (parsed && parsed.volume > 1) next.add(parsed.ncodeBook);
  }
  const same = next.size === multiVolumeBooks.size && [...next].every((b) => multiVolumeBooks.has(b));
  multiVolumeBooks = next;
  return !same;
}

/**
 * A notebook's display name (v3.32.0, one vocabulary): its name, else "B388", then " · Vol N"
 * for volume 2 and later, and " · Vol 1" for volume 1 whenever the notebook has a Vol 2. A
 * volume with a name of its own keeps it as typed. Never "Book", never "v2", never the raw key
 * (that goes in tooltips). `{ volume: false }` leaves the volume off, for a view that shows it as
 * a chip (`volumeLabel()`).
 * @param {string|number} book  book key
 */
export function notebookName(book, aliases = {}, { volume = true } = {}) {
  const parsed = parseBookKey(book);
  if (!parsed) return `B${book}`;
  const own = aliases[book] ?? aliases[String(book)];
  const parent = aliases[parsed.ncodeBook] ?? aliases[String(parsed.ncodeBook)];
  const base = own || parent || `B${parsed.ncodeBook}`;
  if (!volume) return base;
  if (own && parsed.volume > 1) return own;
  const vol = volumeLabel(book);
  return vol ? `${base} · ${vol}` : base;
}

/** "Vol 2" for volume 2+, "Vol 1" when the notebook has a Vol 2, else "". */
export function volumeLabel(book) {
  const parsed = parseBookKey(book);
  if (!parsed) return '';
  if (parsed.volume > 1 || multiVolumeBooks.has(parsed.ncodeBook)) return `Vol ${parsed.volume}`;
  return '';
}

/**
 * A page's display name (decision D2, v3.31.0): "JPI Dotted · P42", the notebook's name
 * (`notebookName()`, so "Vol 2" when needed) and the page id, suffix kept. The raw key belongs in
 * tooltips: `pageKeyLabel()`.
 * @param {string|number} book  book key
 * @param {string|number} pageId  page id, suffix kept ("151b")
 */
export function pageLabel(book, pageId, aliases = {}) {
  return `${notebookName(book, aliases)} · P${pageId}`;
}

/** The raw page key for tooltips: "B388v2/P12b". */
export function pageKeyLabel(book, pageId) {
  return `B${book}/P${pageId}`;
}
