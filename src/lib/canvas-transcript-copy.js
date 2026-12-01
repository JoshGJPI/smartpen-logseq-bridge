/**
 * The Editor's text view: copy page transcripts as LogSeq markdown.
 *
 * `resolveTranscriptLines` turns one transcription entry into transcript lines;
 * `buildTranscriptMarkdown` joins entries into the clipboard text. The clipboard
 * write, the busy flag and the "Copied" state stay in StrokeCanvas.svelte.
 */

import { debug } from './debug.js';
import { formatBookName, filterTranscriptionProperties } from '../utils/formatting.js';
import { pagesToLogseqMarkdown, textToTranscriptLines, reviewLinesForCopy } from './viewer/transcript-markdown.js';
import { getCachedPage } from './viewer/page-cache.js';

/**
 * Resolve a transcription entry to structured transcript lines for the
 * LogSeq-format copy. MyScript results already carry `lines`; saved pages are
 * metadata-only records, so read the PageDoc (cached, suffix-safe by pageId).
 * Falls back to parsing the rendered text if neither is available.
 */
export async function resolveTranscriptLines(entry) {
  // An unsaved run's task boxes are still in its text: read them as the save will.
  if (Array.isArray(entry.lines) && entry.lines.length > 0) return reviewLinesForCopy(entry.lines);

  try {
    const doc = await getCachedPage(entry.pageInfo.book, entry.pageId);
    const lines = doc && doc.transcript && doc.transcript.lines;
    if (Array.isArray(lines) && lines.length > 0) return lines;
  } catch (err) {
    debug('Could not read PageDoc transcript for copy:', err);
  }

  return textToTranscriptLines(filterTranscriptionProperties(entry.text));
}

/** The LogSeq outliner markdown for these entries ('' when every transcript is empty). */
export async function buildTranscriptMarkdown(entries, bookAliases) {
  const pageBlocks = [];
  for (const entry of entries) {
    const lines = await resolveTranscriptLines(entry);
    pageBlocks.push({
      label: `${formatBookName(entry.pageInfo.book, bookAliases)} · P${entry.pageId}`,
      lines
    });
  }
  return pagesToLogseqMarkdown(pageBlocks);
}
